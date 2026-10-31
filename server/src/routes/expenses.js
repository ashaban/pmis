import { Router } from 'express'
import { one, query } from '../db.js'
import { insertSql, notFound, pick, required, toId, updateSql } from '../http.js'
import { PROJECT_TREE_CTE } from '../lib/tree.js'

const r = Router()
const FIELDS = ['project_id', 'item_name', 'description', 'quantity', 'unit_price', 'spent_on']

// Filters: project_id (with its sub-projects unless sub=0), from, to, q (item/description).
r.get('/', async (req, res) => {
  const where = []
  const params = []
  const add = (sql, v) => { params.push(v); where.push(sql.replaceAll('?', `$${params.length}`)) }
  if (req.query.project_id) {
    if (req.query.sub === '0') add('e.project_id = ?', toId(req.query.project_id))
    else add('? = any(t.ids)', toId(req.query.project_id))
  }
  if (req.query.from) add('e.spent_on >= ?', req.query.from)
  if (req.query.to) add('e.spent_on <= ?', req.query.to)
  if (req.query.q) add('(e.item_name ilike ? or e.description ilike ?)', `%${req.query.q}%`)
  if (req.query.category) add('p.category = ?', req.query.category)
  const { rows } = await query(`
    with recursive ${PROJECT_TREE_CTE}
    select e.*, t.path as project_path, p.name as project_name, p.category,
           (select count(*)::int from attachments a where a.entity = 'expense' and a.entity_id = e.id) as attachments
      from expenses e join project_tree t on t.id = e.project_id join projects p on p.id = e.project_id
     ${where.length ? `where ${where.join(' and ')}` : ''}
     order by e.spent_on desc, e.id desc`, params)
  res.json(rows)
})

// Item names used before, most frequent first, with the latest unit price paid.
r.get('/items', async (req, res) => {
  const q = req.query.q ? `%${req.query.q}%` : '%'
  const { rows } = await query(`
    select distinct on (lower(item_name)) item_name, unit_price as last_price, spent_on as last_date,
           count(*) over (partition by lower(item_name))::int as times
      from expenses where item_name ilike $1
     order by lower(item_name), spent_on desc, id desc`, [q])
  rows.sort((a, b) => b.times - a.times || a.item_name.localeCompare(b.item_name))
  res.json(rows.slice(0, Number(req.query.limit) || 30))
})

// Every purchase of the given items (case-insensitive), for price-over-time charts.
r.get('/prices', async (req, res) => {
  const items = String(req.query.items || '').split('|').map((s) => s.trim().toLowerCase()).filter(Boolean)
  if (!items.length) return res.json([])
  const { rows } = await query(`
    with recursive ${PROJECT_TREE_CTE}
    select e.id, e.item_name, e.spent_on, e.quantity, e.unit_price, e.description, e.project_id, t.path as project_path
      from expenses e join project_tree t on t.id = e.project_id
     where lower(e.item_name) = any($1) and e.unit_price > 0
     order by e.spent_on, e.id`, [items])
  res.json(rows)
})

r.post('/', async (req, res) => {
  const data = pick(req.body, FIELDS)
  required(data, ['project_id', 'item_name', 'unit_price', 'spent_on'])
  const { text, values } = insertSql('expenses', { quantity: 1, ...data, created_by: req.user.id })
  res.status(201).json(await one(text, values))
})

r.patch('/:id', async (req, res) => {
  const { text, values } = updateSql('expenses', toId(req.params.id), pick(req.body, FIELDS))
  const row = await one(text, values)
  if (!row) throw notFound('Expense')
  res.json(row)
})

r.delete('/:id', async (req, res) => {
  await query('delete from expenses where id = $1', [toId(req.params.id)])
  res.json({ ok: true })
})

export default r
