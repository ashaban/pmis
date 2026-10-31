import { query } from '../db.js'
import { ledger } from './rent.js'

const LEASE_SELECT = `
  select l.*, u.name as unit_name, u.property_id, pr.name as property_name, pr.color as property_color,
         t.full_name as tenant_name, t.phone as tenant_phone,
         coalesce(pay.total_paid, 0) as total_paid, pay.last_paid_on, coalesce(pay.payment_count, 0) as payment_count,
         coalesce(adj.total, 0) as total_adjustments,
         coalesce(dep.held, 0) as deposit_held,
         sched.schedule
    from leases l
    join units u on u.id = l.unit_id
    join properties pr on pr.id = u.property_id
    join tenants t on t.id = l.tenant_id
    left join lateral (
      select sum(amount) as total_paid, max(paid_on) as last_paid_on, count(*) as payment_count
        from payments p where p.lease_id = l.id
    ) pay on true
    left join lateral (select sum(amount) as total from lease_adjustments a where a.lease_id = l.id) adj on true
    left join lateral (
      select sum(case kind when 'received' then amount else -amount end) as held
        from deposit_transactions d where d.lease_id = l.id
    ) dep on true
    left join lateral (
      select coalesce(json_agg(json_build_object('effective_from', rc.effective_from, 'monthly_rent', rc.monthly_rent)
                               order by rc.effective_from), '[]') as schedule
        from rent_changes rc where rc.lease_id = l.id
    ) sched on true`

// Leases with their computed rent position. `where` is a SQL fragment over aliases l/u/pr/t.
export async function leaseRows(where = 'true', params = [], order = 'pr.name, u.name, l.start_date desc') {
  const { rows } = await query(`${LEASE_SELECT} where ${where} order by ${order}`, params)
  return rows.map((r) => {
    // A lease always has a schedule; fall back to its rent if rows predate the ledger.
    const schedule = r.schedule.length ? r.schedule : [{ effective_from: r.start_date, monthly_rent: r.monthly_rent }]
    return { ...r, schedule, ...ledger({ ...r, schedule }) }
  })
}
