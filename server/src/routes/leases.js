import { Router } from 'express'
import { one, query, tx } from '../db.js'
import { bad, notFound, pick, required, toId } from '../http.js'
import { leaseRows } from '../lib/leases.js'
import { nextPayment, statement } from '../lib/rent.js'

const r = Router()
const FIELDS = ['unit_id', 'tenant_id', 'start_date', 'end_date', 'monthly_rent', 'deposit', 'notes']

async function getLease(id) {
  const [lease] = await leaseRows('l.id = $1', [toId(id)])
  if (!lease) throw notFound('Lease')
  return lease
}

// ?active=1 for current tenancies only; ?status=overdue|due|paid|ended filters on the computed position.
r.get('/', async (req, res) => {
  let rows = await leaseRows(req.query.active === '1' ? 'l.end_date is null' : 'true')
  if (req.query.status) rows = rows.filter((l) => l.status === req.query.status)
  res.json(rows)
})

r.get('/:id', async (req, res) => res.json(await getLease(req.params.id)))

// Suggests the period and amount for the next payment of `months` whole months.
r.get('/:id/next-payment', async (req, res) => {
  const lease = await getLease(req.params.id)
  res.json(nextPayment(lease, Math.max(1, Math.round(Number(req.query.months) || 1))))
})

// Full account: rent due month by month, payments, adjustments, running balance, deposits.
r.get('/:id/statement', async (req, res) => {
  const lease = await getLease(req.params.id)
  const [{ rows: payments }, { rows: adjustments }, { rows: deposits }] = await Promise.all([
    query('select * from payments where lease_id = $1 order by paid_on, id', [lease.id]),
    query('select * from lease_adjustments where lease_id = $1 order by adjusted_on, id', [lease.id]),
    query('select * from deposit_transactions where lease_id = $1 order by happened_on, id', [lease.id]),
  ])
  res.json({ lease, adjustments, deposit_transactions: deposits, ...statement(lease, payments, adjustments, deposits) })
})

r.post('/', async (req, res) => {
  const data = pick(req.body, FIELDS)
  required(data, ['unit_id', 'tenant_id', 'start_date', 'monthly_rent'])
  const busy = await one('select id from leases where unit_id = $1 and end_date is null', [data.unit_id])
  if (busy && !data.end_date) throw bad('This unit already has a current tenant. End that lease first.')
  const row = await tx(async (c) => {
    const cols = Object.keys(data)
    const lease = (await c.query(`insert into leases (${cols.join(', ')}) values (${cols.map((_, i) => `$${i + 1}`).join(', ')}) returning *`,
      Object.values(data))).rows[0]
    await c.query('insert into rent_changes (lease_id, effective_from, monthly_rent) values ($1, $2, $3)',
      [lease.id, lease.start_date, lease.monthly_rent])
    if (req.body.deposit_received && Number(lease.deposit) > 0) {
      await c.query(`insert into deposit_transactions (lease_id, happened_on, kind, amount, created_by) values ($1, $2, 'received', $3, $4)`,
        [lease.id, lease.start_date, lease.deposit, req.user.id])
    }
    return lease
  })
  res.status(201).json(row)
})

// Editing a lease keeps its rent schedule consistent: moving the start moves the first rate,
// and the rent itself can only be edited here while there has been a single rate.
r.patch('/:id', async (req, res) => {
  const id = toId(req.params.id)
  const data = pick(req.body, FIELDS)
  delete data.unit_id
  delete data.tenant_id
  const row = await tx(async (c) => {
    const { rows: schedule } = await c.query('select * from rent_changes where lease_id = $1 order by effective_from', [id])
    const current = (await c.query('select * from leases where id = $1', [id])).rows[0]
    if (!current) throw notFound('Lease')
    if (data.monthly_rent !== undefined && Number(data.monthly_rent) !== Number(current.monthly_rent)) {
      if (schedule.length > 1) throw bad('This lease has had rent changes. Use "Change rent" instead.')
      await c.query('update rent_changes set monthly_rent = $1 where lease_id = $2', [data.monthly_rent, id])
    }
    if (data.start_date && data.start_date !== current.start_date && schedule.length) {
      if (schedule[1] && data.start_date >= schedule[1].effective_from) throw bad('Move-in cannot be after the first rent change')
      await c.query('update rent_changes set effective_from = $1 where id = $2', [data.start_date, schedule[0].id])
    }
    const cols = Object.keys(data)
    if (!cols.length) return current
    return (await c.query(`update leases set ${cols.map((k, i) => `${k} = $${i + 1}`).join(', ')}, updated_at = now()
      where id = $${cols.length + 1} returning *`, [...Object.values(data), id])).rows[0]
  })
  res.json(row)
})

r.delete('/:id', async (req, res) => {
  const id = toId(req.params.id)
  const { n } = await one('select count(*)::int as n from payments where lease_id = $1', [id])
  if (n) throw bad('This lease has payments. End it instead of deleting it.')
  await query('delete from leases where id = $1', [id])
  res.json({ ok: true })
})

// New rent from a date. The lease's monthly_rent always mirrors the latest rate.
r.post('/:id/rent', async (req, res) => {
  const id = toId(req.params.id)
  required(req.body, ['effective_from', 'monthly_rent'])
  if (!(Number(req.body.monthly_rent) > 0)) throw bad('Rent must be more than 0')
  const lease = await getLease(id)
  if (req.body.effective_from < lease.start_date) throw bad('A rent change cannot be before move-in')
  await tx(async (c) => {
    await c.query(`insert into rent_changes (lease_id, effective_from, monthly_rent, notes) values ($1, $2, $3, $4)
      on conflict (lease_id, effective_from) do update set monthly_rent = excluded.monthly_rent, notes = excluded.notes`,
    [id, req.body.effective_from, req.body.monthly_rent, req.body.notes || null])
    await c.query(`update leases set monthly_rent = (select monthly_rent from rent_changes where lease_id = $1
      order by effective_from desc limit 1), updated_at = now() where id = $1`, [id])
  })
  res.status(201).json(await getLease(id))
})

r.delete('/:id/rent/:effectiveFrom', async (req, res) => {
  const id = toId(req.params.id)
  const lease = await getLease(id)
  if (req.params.effectiveFrom === lease.start_date) throw bad('The move-in rent cannot be removed')
  await tx(async (c) => {
    await c.query('delete from rent_changes where lease_id = $1 and effective_from = $2', [id, req.params.effectiveFrom])
    await c.query(`update leases set monthly_rent = (select monthly_rent from rent_changes where lease_id = $1
      order by effective_from desc limit 1), updated_at = now() where id = $1`, [id])
  })
  res.json({ ok: true })
})

r.post('/:id/adjustments', async (req, res) => {
  required(req.body, ['adjusted_on', 'amount', 'reason'])
  if (!Number(req.body.amount)) throw bad('Amount cannot be 0')
  const row = await one(`insert into lease_adjustments (lease_id, adjusted_on, amount, reason, created_by)
    values ($1, $2, $3, $4, $5) returning *`, [toId(req.params.id), req.body.adjusted_on, req.body.amount, req.body.reason, req.user.id])
  res.status(201).json(row)
})

r.delete('/adjustments/:adjId', async (req, res) => {
  await query('delete from lease_adjustments where id = $1', [toId(req.params.adjId)])
  res.json({ ok: true })
})

r.post('/:id/deposits', async (req, res) => {
  required(req.body, ['happened_on', 'kind', 'amount'])
  const lease = await getLease(req.params.id)
  if (req.body.kind !== 'received' && Number(req.body.amount) > lease.deposit_held + 0.5) {
    throw bad(`Only ${lease.deposit_held.toLocaleString()} of deposit is held`)
  }
  const row = await one(`insert into deposit_transactions (lease_id, happened_on, kind, amount, notes, created_by)
    values ($1, $2, $3, $4, $5, $6) returning *`,
  [lease.id, req.body.happened_on, req.body.kind, req.body.amount, req.body.notes || null, req.user.id])
  res.status(201).json(row)
})

r.delete('/deposits/:depId', async (req, res) => {
  await query('delete from deposit_transactions where id = $1', [toId(req.params.depId)])
  res.json({ ok: true })
})

export default r
