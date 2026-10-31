import { Router } from 'express'
import { query } from '../db.js'
import { propertyFinancials } from '../lib/finance.js'
import { leaseRows } from '../lib/leases.js'
import { addMonths, today } from '../lib/dates.js'
import { PROJECT_TREE_CTE, PROPERTY_COST_PROJECTS_CTE } from '../lib/tree.js'

const r = Router()

r.get('/', async (req, res) => {
  const now = today()
  const yearStart = `${now.slice(0, 4)}-01-01`
  const since = `${addMonths(now, -11).slice(0, 7)}-01`

  const leases = await leaseRows('l.end_date is null', [], 'pay.paid_until nulls first')
  const financials = await propertyFinancials()
  const { rows: properties } = await query('select id, name, color, layout, floors, location from properties order by name')
  const { rows: [counts] } = await query(`select
      (select count(*) from units where is_active) as units,
      (select coalesce(sum(amount), 0) from payments where paid_on >= $1) as collected_year,
      (select coalesce(sum(amount), 0) from payments) as collected_all,
      (select coalesce(sum(amount), 0) from expenses) as spent_all,
      (select coalesce(sum(amount), 0) from expenses where spent_on >= $1) as spent_year`, [yearStart])
  const { rows: rentByMonth } = await query(`
    select to_char(date_trunc('month', paid_on), 'YYYY-MM') as month, sum(amount) as total
      from payments where paid_on >= $1 group by 1 order by 1`, [since])
  const { rows: costByMonth } = await query(`
    with recursive ${PROJECT_TREE_CTE}, ${PROPERTY_COST_PROJECTS_CTE}
    select to_char(date_trunc('month', e.spent_on), 'YYYY-MM') as month, sum(e.amount) as total
      from expenses e where e.spent_on >= $1
       and e.project_id in (select project_id from property_cost_projects) group by 1 order by 1`, [since])
  const { rows: spendByMonth } = await query(`
    select to_char(date_trunc('month', spent_on), 'YYYY-MM') as month, sum(amount) as total
      from expenses where spent_on >= $1 group by 1 order by 1`, [since])
  const { rows: recentPayments } = await query(`
    select p.id, p.paid_on, p.amount, p.period_start, p.period_end, t.full_name as tenant_name,
           u.name as unit_name, pr.name as property_name, pr.color as property_color
      from payments p join leases l on l.id = p.lease_id join units u on u.id = l.unit_id
      join properties pr on pr.id = u.property_id join tenants t on t.id = l.tenant_id
     order by p.paid_on desc, p.id desc limit 6`)
  const { rows: recentExpenses } = await query(`
    with recursive ${PROJECT_TREE_CTE}
    select e.id, e.item_name, e.amount, e.spent_on, e.project_id, t.path as project_path
      from expenses e join project_tree t on t.id = e.project_id order by e.spent_on desc, e.id desc limit 6`)

  const invested = financials.reduce((s, f) => s + f.cost, 0)
  const collectedLinked = financials.reduce((s, f) => s + f.collected, 0)
  res.json({
    today: now,
    kpi: {
      ...counts,
      occupied: leases.length,
      rent_roll: leases.reduce((s, l) => s + Number(l.monthly_rent), 0),
      arrears: leases.reduce((s, l) => s + l.arrears, 0),
      overdue: leases.filter((l) => l.status === 'overdue').length,
      due: leases.filter((l) => l.status === 'due').length,
      invested,
      collected_linked: collectedLinked,
      balance: collectedLinked - invested,
    },
    leases,
    properties: properties.map((p) => ({ ...p, ...financials.find((f) => f.property_id === p.id) })),
    series: { since, rent: rentByMonth, property_cost: costByMonth, all_spend: spendByMonth },
    recent_payments: recentPayments,
    recent_expenses: recentExpenses,
  })
})

export default r
