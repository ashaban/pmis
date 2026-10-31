// One-off migration of the old PHP PMIS (MySQL) into Postgres.
//   npm run import:pmis            -- refuses if projects already exist
//   npm run import:pmis -- --replace  -- wipes projects/expenses/technicians first
//                                        (property links to projects are lost)
// Ids are preserved so anything referencing old project ids still lines up.
import mysql from 'mysql2/promise'
import { pool, tx } from '../src/db.js'

const replace = process.argv.includes('--replace')
const my = await mysql.createConnection({ uri: process.env.MYSQL_URL || 'mysql://pmis:pmis@localhost/pmis', dateStrings: true })

const text = (v) => {
  if (v === null || v === undefined) return null
  const s = String(v).replace(/\r\n?/g, '\n').trim()
  return s === '' ? null : s
}
const date = (v) => (!v || String(v).startsWith('0000') ? null : String(v).slice(0, 10))
const today = new Date().toISOString().slice(0, 10)

const [categories] = await my.query('select * from technician_category order by id')
const [technicians] = await my.query('select * from technicians order by id')
const [projects] = await my.query('select * from project order by id')
const [expenses] = await my.query('select * from project_implementation order by id')
const [users] = await my.query('select * from users order by id')
await my.end()

const projectIds = new Set(projects.map((p) => p.id))
const techIds = new Set(technicians.map((t) => t.id))
const warnings = []

await tx(async (c) => {
  const { rows: [{ n }] } = await c.query('select count(*)::int as n from projects')
  if (n && !replace) throw new Error(`Postgres already has ${n} projects. Re-run with --replace to overwrite them.`)
  if (replace) {
    await c.query('truncate expenses, property_projects, projects, technician_category_members, technicians, technician_categories restart identity cascade')
  }

  for (const cat of categories) {
    await c.query('insert into technician_categories (id, name) values ($1, $2)', [cat.id, text(cat.name)])
  }
  for (const t of technicians) {
    // Phone numbers were stored as int, which dropped the leading zero.
    const digits = t.contacts ? String(t.contacts) : null
    const phone = digits && digits !== '0' ? (digits.length === 9 ? `0${digits}` : digits) : null
    await c.query('insert into technicians (id, full_name, phone) values ($1, $2, $3)', [t.id, text(t.full_name), phone])
    // Categories were a comma list with empty slots, e.g. ',,,4,5'.
    for (const cid of String(t.technician_category || '').split(',').map(Number).filter((x) => x > 0)) {
      await c.query('insert into technician_category_members values ($1, $2) on conflict do nothing', [t.id, cid])
    }
  }

  // Insert flat first, then wire parents, so ordering by id never trips the FK.
  for (const p of projects) {
    const end = date(p.end_date)
    await c.query(`insert into projects (id, name, description, start_date, end_date, status, technician_id, technician_fee)
                   values ($1, $2, $3, $4, $5, $6, $7, $8)`, [
      p.id, text(p.name), text(p.description), date(p.start_date), end,
      end && end < today ? 'completed' : 'active',
      techIds.has(p.technician_id) ? p.technician_id : null,
      p.technician_fee > 0 ? p.technician_fee : null,
    ])
  }
  for (const p of projects) {
    if (!p.parent) continue
    if (!projectIds.has(p.parent)) {
      warnings.push(`project ${p.id} "${p.name}": parent ${p.parent} missing, made top-level`)
      continue
    }
    await c.query('update projects set parent_id = $1 where id = $2', [p.parent, p.id])
  }

  const startOf = new Map(projects.map((p) => [p.id, date(p.start_date)]))
  for (const e of expenses) {
    let spent = date(e.date_implemented)
    if (!spent) {
      spent = startOf.get(e.project_id) || today
      warnings.push(`expense ${e.id}: no date, used ${spent}`)
    }
    await c.query(`insert into expenses (id, project_id, item_name, description, quantity, unit_price, spent_on, created_at)
                   values ($1, $2, $3, $4, $5, $6, $7, $8)`, [
      e.id, e.project_id, text(e.item_name) || '(no name)', text(e.description),
      // MySQL FLOAT: 2.5 is exact but 0.3 comes back as 0.30000001.
      Math.round(Number(e.quantity) * 1000) / 1000, e.price, spent, e.last_modofied || spent,
    ])
  }

  for (const u of users) {
    const exists = await c.query('select 1 from users where lower(username) = lower($1)', [u.uname])
    if (exists.rowCount) continue
    const name = [u.fname, u.mname, u.lname].map(text).filter(Boolean).join(' ') || u.uname
    await c.query(`insert into users (full_name, username, password_hash, password_algo) values ($1, $2, $3, 'md5')`,
      [name, u.uname, u.passwd])
  }

  for (const t of ['technician_categories', 'technicians', 'projects', 'expenses']) {
    await c.query(`select setval(pg_get_serial_sequence('${t}', 'id'), coalesce((select max(id) from ${t}), 0) + 1, false)`)
  }
})

const { rows: [s] } = await pool.query(`select (select count(*) from projects) as projects, (select count(*) from expenses) as expenses,
  (select sum(amount) from expenses) as total, (select count(*) from technicians) as technicians, (select count(*) from users) as users`)
console.log(`Imported ${s.projects} projects, ${s.expenses} expenses (total ${s.total.toLocaleString()}), ${s.technicians} technicians; ${s.users} users in Postgres.`)
for (const w of warnings) console.log(`  warning: ${w}`)
await pool.end()
