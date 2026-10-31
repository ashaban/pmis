import { query } from '../db.js'
import { rentStatus } from './rent.js'

const LEASE_SELECT = `
  select l.*, u.name as unit_name, u.property_id, pr.name as property_name, pr.color as property_color,
         t.full_name as tenant_name, t.phone as tenant_phone,
         pay.paid_until, coalesce(pay.total_paid, 0) as total_paid, pay.last_paid_on, coalesce(pay.payment_count, 0) as payment_count
    from leases l
    join units u on u.id = l.unit_id
    join properties pr on pr.id = u.property_id
    join tenants t on t.id = l.tenant_id
    left join lateral (
      select max(period_end) as paid_until, sum(amount) as total_paid,
             max(paid_on) as last_paid_on, count(*) as payment_count
        from payments p where p.lease_id = l.id
    ) pay on true`

// Leases with their computed rent position. `where` is a SQL fragment over aliases l/u/pr/t.
export async function leaseRows(where = 'true', params = [], order = 'pr.name, u.name, l.start_date desc') {
  const { rows } = await query(`${LEASE_SELECT} where ${where} order by ${order}`, params)
  return rows.map((r) => ({ ...r, ...rentStatus(r) }))
}
