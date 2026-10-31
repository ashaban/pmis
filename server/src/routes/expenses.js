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
  const { rows } = await query(`
    with recursive ${PROJECT_TREE_CTE}
    select e.*, t.path as project_path, p.name as project_name
      from expenses e join project_tree t on t.id = e.project_id join projects p on p.id = e.project_id
     ${where.length ? `where ${where.join(' and ')}` : ''}
     order by e.spent_on desc, e.id desc`, params)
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
