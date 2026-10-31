import { Router } from 'express'
import { one, query, tx } from '../db.js'
import { bad, insertSql, notFound, pick, required, toId, updateSql } from '../http.js'
import { PROJECT_TREE_CTE, PROPERTY_LINKS_SQL, rollup } from '../lib/tree.js'

const r = Router()
const FIELDS = ['parent_id', 'name', 'description', 'start_date', 'end_date', 'status', 'budget', 'technician_id', 'technician_fee', 'category']

// A project's category is its root's: sub-projects take it from their parent, and changing it
// on a project carries it down the whole sub-tree.
async function syncCategory(c, id) {
  const row = (await c.query(`select p.category, parent.category as parent_category from projects p
    left join projects parent on parent.id = p.parent_id where p.id = $1`, [id])).rows[0]
  const category = row.parent_category || row.category
  await c.query(`with recursive sub as (select id from projects where id = $1
      union all select p.id from projects p join sub on p.parent_id = sub.id)
    update projects set category = $2 where id in (select id from sub) and category <> $2`, [id, category])
}

// Every project with its own and rolled-up expense totals; the client builds the tree.
async function allProjects() {
  const { rows } = await query(`
    select p.*, tech.full_name as technician_name,
           coalesce(e.total, 0) as direct_total, coalesce(e.n, 0) as direct_count,
           e.first_spent, e.last_spent,
           coalesce((select array_agg(distinct l.property_id) from (${PROPERTY_LINKS_SQL}) l where l.project_id = p.id), '{}') as property_ids,
           coalesce((select array_agg(u.name order by u.name) from unit_projects up join units u on u.id = up.unit_id where up.project_id = p.id), '{}') as unit_names
      from projects p
      left join technicians tech on tech.id = p.technician_id
      left join (select project_id, sum(amount) as total, count(*) as n, min(spent_on) as first_spent, max(spent_on) as last_spent
                   from expenses group by project_id) e on e.project_id = p.id
     order by p.start_date nulls last, p.id`)
  return rollup(rows)
}

r.get('/', async (req, res) => res.json(await allProjects()))

r.get('/:id', async (req, res) => {
  const id = toId(req.params.id)
  const all = await allProjects()
  const project = all.find((p) => p.id === id)
  if (!project) throw notFound('Project')
  const byId = new Map(all.map((p) => [p.id, p]))
  const ancestors = []
  for (let p = byId.get(project.parent_id); p && ancestors.length < 50; p = byId.get(p.parent_id)) ancestors.unshift(p)
  const { rows: properties } = await query(`
    with recursive ${PROJECT_TREE_CTE}
    select distinct pr.id, pr.name, pr.color from (${PROPERTY_LINKS_SQL}) pp
      join properties pr on pr.id = pp.property_id
      join project_tree t on t.id = $1 and pp.project_id = any(t.ids)`, [id])
  const { rows: byMonth } = await query(`
    with recursive ${PROJECT_TREE_CTE}
    select to_char(date_trunc('month', e.spent_on), 'YYYY-MM') as month, sum(e.amount) as total
      from expenses e join project_tree t on t.id = e.project_id
     where $1 = any(t.ids) group by 1 order by 1`, [id])
  res.json({ project, ancestors, children: all.filter((p) => p.parent_id === id), properties, by_month: byMonth })
})

async function validParent(id, parentId) {
  if (!parentId) return
  if (id && Number(parentId) === id) throw bad('A project cannot be its own parent')
  if (id) {
    const loop = await one(`with recursive ${PROJECT_TREE_CTE} select 1 from project_tree where id = $1 and $2 = any(ids)`, [parentId, id])
    if (loop) throw bad('A project cannot be moved under one of its own sub-projects')
  }
}

r.post('/', async (req, res) => {
  const data = pick(req.body, FIELDS)
  required(data, ['name'])
  await validParent(null, data.parent_id)
  const { text, values } = insertSql('projects', data)
  res.status(201).json(await tx(async (c) => {
    const row = (await c.query(text, values)).rows[0]
    await syncCategory(c, row.id)
    return (await c.query('select * from projects where id = $1', [row.id])).rows[0]
  }))
})

r.patch('/:id', async (req, res) => {
  const id = toId(req.params.id)
  const data = pick(req.body, FIELDS)
  await validParent(id, data.parent_id)
  const { text, values } = updateSql('projects', id, data)
  res.json(await tx(async (c) => {
    const row = (await c.query(text, values)).rows[0]
    if (!row) throw notFound('Project')
    await syncCategory(c, id)
    return (await c.query('select * from projects where id = $1', [id])).rows[0]
  }))
})

r.delete('/:id', async (req, res) => {
  const id = toId(req.params.id)
  const used = await one(`select (select count(*) from projects where parent_id = $1) as children,
                                 (select count(*) from expenses where project_id = $1) as expenses`, [id])
  if (used.children || used.expenses) throw bad('Move or delete its sub-projects and expenses first')
  await query('delete from projects where id = $1', [id])
  res.json({ ok: true })
})

export default r
