import { Router } from 'express'
import { one, query } from '../db.js'
import { bad, notFound, toId } from '../http.js'

// Personal notes. Every query is scoped to the signed-in user, so notes stay private,
// and any role (viewers included) can keep their own.
const r = Router()
const COLORS = ['yellow', 'green', 'blue', 'purple', 'pink', 'orange', 'grey']
const CONTENT = ['title', 'body', 'tags', 'color', 'note_date']

function clean(body, partial) {
  const out = {}
  for (const k of ['title', 'body']) if (body[k] !== undefined) out[k] = String(body[k] ?? '').trim()
  if (body.color !== undefined) {
    if (body.color && !COLORS.includes(body.color)) throw bad('Unknown colour')
    out.color = body.color || null
  }
  if (body.tags !== undefined) {
    if (!Array.isArray(body.tags)) throw bad('tags must be a list')
    out.tags = [...new Set(body.tags.map((t) => String(t).trim().toLowerCase()).filter(Boolean))].slice(0, 20)
  }
  if (body.note_date !== undefined) {
    if (body.note_date && !/^\d{4}-\d{2}-\d{2}$/.test(body.note_date)) throw bad('Date must be YYYY-MM-DD')
    out.note_date = body.note_date || null
  }
  for (const k of ['pinned', 'archived']) if (body[k] !== undefined) out[k] = Boolean(body[k])
  if (!partial && !out.title && !out.body) throw bad('Write a title or some text')
  return out
}

r.get('/', async (req, res) => {
  const params = [req.user.id, req.query.archived === '1']
  const where = ['user_id = $1', 'archived = $2']
  if (req.query.q) {
    params.push(`%${req.query.q}%`)
    const p = `$${params.length}`
    where.push(`(title ilike ${p} or body ilike ${p} or array_to_string(tags, ' ') ilike ${p})`)
  }
  if (req.query.tag) {
    params.push(req.query.tag)
    where.push(`$${params.length} = any(tags)`)
  }
  // view=dated: only notes with a date, soonest first (what is coming up, then what has passed).
  let order = 'pinned desc, updated_at desc'
  if (req.query.view === 'dated') {
    where.push('note_date is not null')
    order = 'note_date < current_date, case when note_date >= current_date then note_date end, note_date desc'
  }
  const { rows } = await query(`select * from notes where ${where.join(' and ')} order by ${order}`, params)
  res.json(rows)
})

r.get('/tags', async (req, res) => {
  const { rows } = await query(`select t as tag, count(*)::int as n from notes, unnest(tags) t
                                 where user_id = $1 and not archived group by t order by n desc, t`, [req.user.id])
  res.json(rows)
})

r.post('/', async (req, res) => {
  const d = clean(req.body, false)
  const cols = ['user_id', ...Object.keys(d)]
  const note = await one(`insert into notes (${cols.join(', ')}) values (${cols.map((_, i) => `$${i + 1}`).join(', ')}) returning *`,
    [req.user.id, ...Object.values(d)])
  res.status(201).json(note)
})

r.put('/:id', async (req, res) => {
  const d = clean(req.body, true)
  const cols = Object.keys(d)
  if (!cols.length) throw bad('Nothing to update')
  // Pinning or archiving alone should not move a note to the top of "recently edited".
  const touched = cols.some((c) => CONTENT.includes(c))
  const sets = cols.map((c, i) => `${c} = $${i + 1}`).join(', ') + (touched ? ', updated_at = now()' : '')
  const note = await one(`update notes set ${sets} where id = $${cols.length + 1} and user_id = $${cols.length + 2} returning *`,
    [...Object.values(d), toId(req.params.id), req.user.id])
  if (!note) throw notFound('Note')
  res.json(note)
})

r.delete('/:id', async (req, res) => {
  const { rowCount } = await query('delete from notes where id = $1 and user_id = $2', [toId(req.params.id), req.user.id])
  if (!rowCount) throw notFound('Note')
  res.status(204).end()
})

export default r
