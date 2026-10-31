import { Router } from 'express'
import { one, query } from '../db.js'
import { bad, insertSql, notFound, pick, required, toId, updateSql } from '../http.js'
import { leaseRows } from '../lib/leases.js'
import { nextPeriod } from '../lib/rent.js'

const r = Router()
const FIELDS = ['unit_id', 'tenant_id', 'start_date', 'end_date', 'monthly_rent', 'deposit', 'notes']

// ?active=1 for current tenancies only; ?status=overdue|due|paid filters on the computed position.
r.get('/', async (req, res) => {
  let rows = await leaseRows(req.query.active === '1' ? 'l.end_date is null' : 'true')
  if (req.query.status) rows = rows.filter((l) => l.status === req.query.status)
  res.json(rows)
})

r.get('/:id', async (req, res) => {
  const [lease] = await leaseRows('l.id = $1', [toId(req.params.id)])
  if (!lease) throw notFound('Lease')
  res.json(lease)
})

// Suggests the period and amount for the next payment of `months` months.
r.get('/:id/next-payment', async (req, res) => {
  const [lease] = await leaseRows('l.id = $1', [toId(req.params.id)])
  if (!lease) throw notFound('Lease')
  const months = Number(req.query.months) || 1
  res.json({ ...nextPeriod(lease, months), months, amount: months * lease.monthly_rent })
})

r.post('/', async (req, res) => {
  const data = pick(req.body, FIELDS)
  required(data, ['unit_id', 'tenant_id', 'start_date', 'monthly_rent'])
  const busy = await one('select id from leases where unit_id = $1 and end_date is null', [data.unit_id])
  if (busy && !data.end_date) throw bad('This unit already has a current tenant. End that lease first.')
  const { text, values } = insertSql('leases', data)
  res.status(201).json(await one(text, values))
})

r.patch('/:id', async (req, res) => {
  const { text, values } = updateSql('leases', toId(req.params.id), pick(req.body, FIELDS))
  const row = await one(text, values)
  if (!row) throw notFound('Lease')
  res.json(row)
})

r.delete('/:id', async (req, res) => {
  const id = toId(req.params.id)
  const { n } = await one('select count(*)::int as n from payments where lease_id = $1', [id])
  if (n) throw bad('This lease has payments. End it instead of deleting it.')
  await query('delete from leases where id = $1', [id])
  res.json({ ok: true })
})

export default r
