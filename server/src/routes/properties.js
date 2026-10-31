import { Router } from 'express'
import { one, query, tx } from '../db.js'
import { insertSql, notFound, pick, required, toId, updateSql } from '../http.js'
import { propertyFinancials, unitFinancials } from '../lib/finance.js'
import { leaseRows } from '../lib/leases.js'
import { vacancies } from '../lib/vacancy.js'
import { PROJECT_TREE_CTE, PROPERTY_COST_PROJECTS_CTE } from '../lib/tree.js'

const r = Router()
const FIELDS = ['name', 'layout', 'floors', 'location', 'description', 'color']
const UNIT_FIELDS = ['name', 'floor', 'bedrooms', 'master_bedrooms', 'has_living_room', 'has_dining', 'living_dining_combined',
  'has_kitchen', 'default_rent', 'notes', 'is_active']

r.get('/', async (req, res) => {
  const { rows } = await query('select * from properties order by name')
  const fin = new Map((await propertyFinancials()).map((f) => [f.property_id, f]))
  const leases = await leaseRows('l.end_date is null')
  res.json(rows.map((p) => {
    const mine = leases.filter((l) => l.property_id === p.id)
    return {
      ...p,
      ...fin.get(p.id),
      overdue: mine.filter((l) => l.status === 'overdue').length,
      due: mine.filter((l) => l.status === 'due').length,
      arrears: mine.reduce((s, l) => s + l.arrears, 0),
    }
  }))
})

// Every unit with its property and current tenant, for pickers.
r.get('/units/all', async (req, res) => {
  const { rows } = await query(`
    select u.*, pr.name as property_name, l.id as lease_id, t.full_name as occupant
      from units u join properties pr on pr.id = u.property_id
      left join leases l on l.unit_id = u.id and l.end_date is null
      left join tenants t on t.id = l.tenant_id
     order by pr.name, u.name`)
  res.json(rows)
})

r.get('/:id', async (req, res) => {
  const id = toId(req.params.id)
  const property = await one('select * from properties where id = $1', [id])
  if (!property) throw notFound('Property')
  const [financials] = await propertyFinancials(id)
  const { rows: units } = await query(`
    with recursive ${PROJECT_TREE_CTE}
    select u.*, coalesce(json_agg(json_build_object('id', t.id, 'path', t.path) order by t.path) filter (where t.id is not null), '[]') as projects
      from units u left join unit_projects up on up.unit_id = u.id left join project_tree t on t.id = up.project_id
     where u.property_id = $1 group by u.id order by u.floor nulls first, u.name`, [id])
  const unitFin = new Map((await unitFinancials(id)).map((f) => [f.unit_id, f]))
  const leases = await leaseRows('u.property_id = $1', [id])
  const { rows: projects } = await query(`
    with recursive ${PROJECT_TREE_CTE}
    select t.id, t.path, p.status, p.start_date, p.end_date,
           (select coalesce(sum(e.amount), 0) from project_tree s join expenses e on e.project_id = s.id where t.id = any(s.ids)) as total
      from property_projects pp join project_tree t on t.id = pp.project_id join projects p on p.id = t.id
     where pp.property_id = $1 order by t.path`, [id])
  const { rows: payments } = await query(`
    select p.*, t.full_name as tenant_name, u.name as unit_name
      from payments p join leases l on l.id = p.lease_id join units u on u.id = l.unit_id join tenants t on t.id = l.tenant_id
     where u.property_id = $1 order by p.paid_on desc, p.id desc`, [id])
  const { rows: costByMonth } = await query(`
    with recursive ${PROJECT_TREE_CTE}, ${PROPERTY_COST_PROJECTS_CTE}
    select to_char(date_trunc('month', e.spent_on), 'YYYY-MM') as month, sum(e.amount) as total
      from property_cost_projects pcp join expenses e on e.project_id = pcp.project_id
     where pcp.property_id = $1 group by 1 order by 1`, [id])
  const vacancy = new Map(vacancies(units, leases).map((v) => [v.unit_id, v]))
  const { rows: running } = await query(`
    select rc.*, u.name as unit_name from running_costs rc left join units u on u.id = rc.unit_id
     where rc.property_id = $1 order by rc.spent_on desc, rc.id desc`, [id])
  res.json({
    property,
    financials,
    running_costs: running,
    units: units.map((u) => ({
      ...u,
      finance: unitFin.get(u.id),
      vacancy: vacancy.get(u.id),
      lease: leases.find((l) => l.unit_id === u.id && !l.end_date) || null,
    })),
    leases,
    projects,
    payments,
    cost_by_month: costByMonth,
  })
})

r.post('/', async (req, res) => {
  const data = pick(req.body, FIELDS)
  required(data, ['name'])
  const { text, values } = insertSql('properties', data)
  res.status(201).json(await one(text, values))
})

r.patch('/:id', async (req, res) => {
  const { text, values } = updateSql('properties', toId(req.params.id), pick(req.body, FIELDS))
  const row = await one(text, values)
  if (!row) throw notFound('Property')
  res.json(row)
})

r.delete('/:id', async (req, res) => {
  // Units cascade, but leases restrict, so a property with history cannot be removed.
  await query('delete from properties where id = $1', [toId(req.params.id)])
  res.json({ ok: true })
})

// Replace the set of projects whose cost this property must recover.
r.put('/:id/projects', async (req, res) => {
  const id = toId(req.params.id)
  const ids = (req.body.project_ids || []).map(toId)
  await tx(async (c) => {
    await c.query('delete from property_projects where property_id = $1', [id])
    for (const pid of ids) await c.query('insert into property_projects values ($1, $2)', [id, pid])
  })
  res.json({ ok: true })
})

// project_ids, when given, replaces the projects that built this unit specifically.
async function saveUnitProjects(c, unitId, projectIds) {
  if (!Array.isArray(projectIds)) return
  await c.query('delete from unit_projects where unit_id = $1', [unitId])
  for (const pid of projectIds) await c.query('insert into unit_projects values ($1, $2)', [unitId, toId(pid)])
}

r.post('/:id/units', async (req, res) => {
  const data = pick(req.body, UNIT_FIELDS)
  required(data, ['name'])
  const { text, values } = insertSql('units', { ...data, property_id: toId(req.params.id) })
  res.status(201).json(await tx(async (c) => {
    const row = (await c.query(text, values)).rows[0]
    await saveUnitProjects(c, row.id, req.body.project_ids)
    return row
  }))
})

r.patch('/units/:unitId', async (req, res) => {
  const id = toId(req.params.unitId)
  const { text, values } = updateSql('units', id, pick(req.body, UNIT_FIELDS))
  res.json(await tx(async (c) => {
    const row = (await c.query(text, values)).rows[0]
    if (!row) throw notFound('Unit')
    await saveUnitProjects(c, id, req.body.project_ids)
    return row
  }))
})

r.delete('/units/:unitId', async (req, res) => {
  await query('delete from units where id = $1', [toId(req.params.unitId)])
  res.json({ ok: true })
})

export default r
