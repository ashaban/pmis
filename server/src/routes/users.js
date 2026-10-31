import { Router } from 'express'
import { hashPassword } from '../auth.js'
import { one, query } from '../db.js'
import { bad, notFound, pick, required, toId } from '../http.js'

const r = Router()
const COLS = 'id, full_name, username, role, is_active, created_at'
const ROLES = ['admin', 'editor', 'viewer']

r.get('/', async (req, res) => {
  const { rows } = await query(`select ${COLS} from users order by full_name`)
  res.json(rows)
})

r.post('/', async (req, res) => {
  const data = pick(req.body, ['full_name', 'username', 'password', 'role'])
  required(data, ['full_name', 'username', 'password'])
  if (String(data.password).length < 6) throw bad('Password must be at least 6 characters')
  if (data.role && !ROLES.includes(data.role)) throw bad('Unknown role')
  const row = await one(
    `insert into users (full_name, username, password_hash, role) values ($1, $2, $3, $4) returning ${COLS}`,
    [data.full_name, String(data.username).trim(), await hashPassword(String(data.password)), data.role || 'editor'])
  res.status(201).json(row)
})

r.patch('/:id', async (req, res) => {
  const id = toId(req.params.id)
  const data = pick(req.body, ['full_name', 'is_active', 'password', 'role'])
  if (data.is_active === false && id === req.user.id) throw bad('You cannot deactivate yourself')
  if (data.role && !ROLES.includes(data.role)) throw bad('Unknown role')
  if (data.role && data.role !== 'admin' && id === req.user.id) throw bad('You cannot remove your own admin rights')
  if (data.role) await query('update users set role = $1 where id = $2', [data.role, id])
  if (data.password) {
    if (String(data.password).length < 6) throw bad('Password must be at least 6 characters')
    await query(`update users set password_hash = $1, password_algo = 'bcrypt' where id = $2`, [await hashPassword(String(data.password)), id])
  }
  const row = await one(
    `update users set full_name = coalesce($1, full_name), is_active = coalesce($2, is_active), updated_at = now()
      where id = $3 returning ${COLS}`, [data.full_name ?? null, data.is_active ?? null, id])
  if (!row) throw notFound('User')
  res.json(row)
})

export default r
