import { Router } from 'express'
import { one, query } from '../db.js'
import { bad, insertSql, notFound, pick, required, toId, updateSql } from '../http.js'

const r = Router()
const FIELDS = ['lease_id', 'paid_on', 'amount', 'months', 'period_start', 'period_end', 'method', 'reference', 'notes']

r.get('/', async (req, res) => {
  const where = []
  const params = []
  const add = (sql, v) => { params.push(v); where.push(sql.replace('?', `$${params.length}`)) }
  if (req.query.property_id) add('u.property_id = ?', toId(req.query.property_id))
  if (req.query.tenant_id) add('l.tenant_id = ?', toId(req.query.tenant_id))
  if (req.query.lease_id) add('p.lease_id = ?', toId(req.query.lease_id))
  if (req.query.from) add('p.paid_on >= ?', req.query.from)
  if (req.query.to) add('p.paid_on <= ?', req.query.to)
  const { rows } = await query(`
    select p.*, t.id as tenant_id, t.full_name as tenant_name, u.name as unit_name,
           pr.id as property_id, pr.name as property_name, pr.color as property_color
      from payments p join leases l on l.id = p.lease_id join units u on u.id = l.unit_id
      join properties pr on pr.id = u.property_id join tenants t on t.id = l.tenant_id
     ${where.length ? `where ${where.join(' and ')}` : ''}
     order by p.paid_on desc, p.id desc`, params)
  res.json(rows)
})

r.get('/:id', async (req, res) => {
  const row = await one(`
    select p.*, t.full_name as tenant_name, t.phone as tenant_phone, u.name as unit_name,
           pr.name as property_name, pr.location as property_location, l.monthly_rent, us.full_name as received_by
      from payments p join leases l on l.id = p.lease_id join units u on u.id = l.unit_id
      join properties pr on pr.id = u.property_id join tenants t on t.id = l.tenant_id
      left join users us on us.id = p.created_by
     where p.id = $1`, [toId(req.params.id)])
  if (!row) throw notFound('Payment')
  res.json(row)
})

r.post('/', async (req, res) => {
  const data = pick(req.body, FIELDS)
  required(data, ['lease_id', 'paid_on', 'amount', 'period_start', 'period_end'])
  if (data.period_end <= data.period_start) throw bad('The period must end after it starts')
  const { text, values } = insertSql('payments', { ...data, created_by: req.user.id })
  res.status(201).json(await one(text, values))
})

r.patch('/:id', async (req, res) => {
  const { text, values } = updateSql('payments', toId(req.params.id), pick(req.body, FIELDS))
  const row = await one(text, values)
  if (!row) throw notFound('Payment')
  res.json(row)
})

r.delete('/:id', async (req, res) => {
  await query('delete from payments where id = $1', [toId(req.params.id)])
  res.json({ ok: true })
})

export default r
