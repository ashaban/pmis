import { Router } from 'express'
import { one, query } from '../db.js'
import { bad, insertSql, notFound, pick, required, toId, updateSql } from '../http.js'

const r = Router()
const FIELDS = ['property_id', 'unit_id', 'category', 'description', 'amount', 'spent_on']

r.get('/', async (req, res) => {
  const where = []
  const params = []
  const add = (sql, v) => { params.push(v); where.push(sql.replaceAll('?', `$${params.length}`)) }
  if (req.query.property_id) add('rc.property_id = ?', toId(req.query.property_id))
  if (req.query.unit_id) add('rc.unit_id = ?', toId(req.query.unit_id))
  if (req.query.category) add('rc.category = ?', req.query.category)
  if (req.query.from) add('rc.spent_on >= ?', req.query.from)
  if (req.query.to) add('rc.spent_on <= ?', req.query.to)
  const { rows } = await query(`
    select rc.*, pr.name as property_name, pr.color as property_color, u.name as unit_name,
           (select count(*)::int from attachments a where a.entity = 'running_cost' and a.entity_id = rc.id) as attachments
      from running_costs rc join properties pr on pr.id = rc.property_id left join units u on u.id = rc.unit_id
     ${where.length ? `where ${where.join(' and ')}` : ''}
     order by rc.spent_on desc, rc.id desc`, params)
  res.json(rows)
})

// Categories used so far, most common first, for the picker.
r.get('/categories', async (req, res) => {
  const { rows } = await query('select category, count(*)::int as n from running_costs group by 1 order by 2 desc, 1')
  res.json(rows.map((x) => x.category))
})

async function checkUnit(data, id) {
  if (!data.unit_id) return
  const current = id ? await one('select property_id from running_costs where id = $1', [id]) : null
  const propertyId = data.property_id || current?.property_id
  const unit = await one('select property_id from units where id = $1', [data.unit_id])
  if (!unit || unit.property_id !== Number(propertyId)) throw bad('That unit is not part of this property')
}

r.post('/', async (req, res) => {
  const data = pick(req.body, FIELDS)
  required(data, ['property_id', 'category', 'amount', 'spent_on'])
  await checkUnit(data)
  const { text, values } = insertSql('running_costs', { ...data, created_by: req.user.id })
  res.status(201).json(await one(text, values))
})

r.patch('/:id', async (req, res) => {
  const data = pick(req.body, FIELDS)
  await checkUnit(data, toId(req.params.id))
  const { text, values } = updateSql('running_costs', toId(req.params.id), data)
  const row = await one(text, values)
  if (!row) throw notFound('Running cost')
  res.json(row)
})

r.delete('/:id', async (req, res) => {
  await query('delete from running_costs where id = $1', [toId(req.params.id)])
  res.json({ ok: true })
})

export default r
