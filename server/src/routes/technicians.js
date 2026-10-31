import { Router } from 'express'
import { one, query, tx } from '../db.js'
import { notFound, pick, required, toId } from '../http.js'

const r = Router()

r.get('/categories', async (req, res) => {
  const { rows } = await query(`select c.*, count(m.technician_id)::int as technicians
    from technician_categories c left join technician_category_members m on m.category_id = c.id
    group by c.id order by c.name`)
  res.json(rows)
})

r.post('/categories', async (req, res) => {
  required(req.body, ['name'])
  res.status(201).json(await one('insert into technician_categories (name) values ($1) returning *', [req.body.name.trim()]))
})

r.patch('/categories/:id', async (req, res) => {
  required(req.body, ['name'])
  const row = await one('update technician_categories set name = $1 where id = $2 returning *', [req.body.name.trim(), toId(req.params.id)])
  if (!row) throw notFound('Category')
  res.json(row)
})

r.delete('/categories/:id', async (req, res) => {
  await query('delete from technician_categories where id = $1', [toId(req.params.id)])
  res.json({ ok: true })
})

const LIST = `
  select t.*,
         coalesce(array_agg(c.id order by c.name) filter (where c.id is not null), '{}') as category_ids,
         coalesce(array_agg(c.name order by c.name) filter (where c.id is not null), '{}') as categories,
         (select count(*)::int from projects p where p.technician_id = t.id) as projects,
         (select coalesce(sum(technician_fee), 0) from projects p where p.technician_id = t.id) as fees
    from technicians t
    left join technician_category_members m on m.technician_id = t.id
    left join technician_categories c on c.id = m.category_id`

r.get('/', async (req, res) => {
  const { rows } = await query(`${LIST} group by t.id order by t.full_name`)
  res.json(rows)
})

async function save(client, id, body) {
  const data = pick(body, ['full_name', 'phone', 'notes'])
  let row
  if (id) {
    row = (await client.query(`update technicians set full_name = coalesce($1, full_name), phone = $2, notes = $3, updated_at = now()
      where id = $4 returning *`, [data.full_name ?? null, data.phone ?? null, data.notes ?? null, id])).rows[0]
    if (!row) throw notFound('Technician')
  } else {
    required(data, ['full_name'])
    row = (await client.query('insert into technicians (full_name, phone, notes) values ($1, $2, $3) returning *',
      [data.full_name, data.phone ?? null, data.notes ?? null])).rows[0]
  }
  if (Array.isArray(body.category_ids)) {
    await client.query('delete from technician_category_members where technician_id = $1', [row.id])
    for (const cid of body.category_ids) {
      await client.query('insert into technician_category_members values ($1, $2) on conflict do nothing', [row.id, toId(cid)])
    }
  }
  return row
}

r.post('/', async (req, res) => res.status(201).json(await tx((c) => save(c, null, req.body))))
r.patch('/:id', async (req, res) => res.json(await tx((c) => save(c, toId(req.params.id), req.body))))

r.delete('/:id', async (req, res) => {
  await query('delete from technicians where id = $1', [toId(req.params.id)])
  res.json({ ok: true })
})

export default r
