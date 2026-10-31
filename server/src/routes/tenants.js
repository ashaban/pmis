import { Router } from 'express'
import { one, query } from '../db.js'
import { insertSql, notFound, pick, required, toId, updateSql } from '../http.js'
import { leaseRows } from '../lib/leases.js'

const r = Router()
const FIELDS = ['full_name', 'phone', 'email', 'id_number', 'emergency_contact', 'notes']

r.get('/', async (req, res) => {
  const { rows } = await query('select * from tenants order by full_name')
  const leases = await leaseRows()
  res.json(rows.map((t) => {
    const mine = leases.filter((l) => l.tenant_id === t.id)
    return {
      ...t,
      current: mine.find((l) => !l.end_date) || null,
      lease_count: mine.length,
      total_paid: mine.reduce((s, l) => s + l.total_paid, 0),
      since: mine.reduce((m, l) => (!m || l.start_date < m ? l.start_date : m), null),
    }
  }))
})

r.get('/:id', async (req, res) => {
  const id = toId(req.params.id)
  const tenant = await one('select * from tenants where id = $1', [id])
  if (!tenant) throw notFound('Tenant')
  const leases = await leaseRows('l.tenant_id = $1', [id], 'l.start_date desc')
  const { rows: payments } = await query(`
    select p.*, u.name as unit_name, pr.name as property_name
      from payments p join leases l on l.id = p.lease_id join units u on u.id = l.unit_id join properties pr on pr.id = u.property_id
     where l.tenant_id = $1 order by p.paid_on desc, p.id desc`, [id])
  res.json({ tenant, leases, payments })
})

r.post('/', async (req, res) => {
  const data = pick(req.body, FIELDS)
  required(data, ['full_name'])
  const { text, values } = insertSql('tenants', data)
  res.status(201).json(await one(text, values))
})

r.patch('/:id', async (req, res) => {
  const { text, values } = updateSql('tenants', toId(req.params.id), pick(req.body, FIELDS))
  const row = await one(text, values)
  if (!row) throw notFound('Tenant')
  res.json(row)
})

r.delete('/:id', async (req, res) => {
  await query('delete from tenants where id = $1', [toId(req.params.id)])
  res.json({ ok: true })
})

export default r
