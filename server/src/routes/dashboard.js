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

  const allLeases = await leaseRows()
  const leases = allLeases.filter((l) => !l.end_date).sort((a, b) => a.paid_until.localeCompare(b.paid_until))
  const formerOwing = allLeases.filter((l) => l.end_date && l.arrears > 0)
  const financials = await propertyFinancials()
  const { rows: properties } = await query('select id, name, color, layout, floors, location from properties order by name')
  const { rows: [counts] } = await query(`select
      (select count(*) from units where is_active) as units,
      (select coalesce(sum(amount), 0) from payments where paid_on >= $1) as collected_year,
      (select coalesce(sum(amount), 0) from payments) as collected_all,
      (select coalesce(sum(amount), 0) from expenses) as spent_all,
      (select coalesce(sum(amount), 0) from expenses where spent_on >= $1) as spent_year,
      (select coalesce(sum(amount), 0) from running_costs where spent_on >= $2) as running_12m`, [yearStart, addMonths(now, -12)])
  const { rows: byCategory } = await query(`
    select p.category, sum(e.amount) as total from expenses e join projects p on p.id = e.project_id group by 1`)
  // Projects still in progress (root or not) that have a budget, to compare against spending.
  const { rows: budgets } = await query(`
    with recursive sub as (
      select p.id as root, p.id from projects p where p.budget is not null and p.status in ('active', 'planned', 'on_hold')
      union all select sub.root, c.id from projects c join sub on c.parent_id = sub.id
    )
    select p.id, p.name, p.budget, p.status, coalesce(sum(e.amount), 0) as spent
      from projects p join sub on sub.root = p.id left join expenses e on e.project_id = sub.id
     group by p.id order by p.name`)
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
  const netLinked = financials.reduce((s, f) => s + f.net, 0)
  res.json({
    today: now,
    kpi: {
      ...counts,
      occupied: leases.length,
      rent_roll: leases.reduce((s, l) => s + Number(l.monthly_rent), 0),
      arrears: leases.reduce((s, l) => s + l.arrears, 0),
      former_owed: formerOwing.reduce((s, l) => s + l.arrears, 0),
      deposits_held: allLeases.reduce((s, l) => s + Number(l.deposit_held), 0),
      prepaid: leases.reduce((s, l) => s + l.credit, 0),
      spent_by_category: Object.fromEntries(byCategory.map((c) => [c.category, c.total])),
      overdue: leases.filter((l) => l.status === 'overdue').length,
      due: leases.filter((l) => l.status === 'due').length,
      invested,
      collected_linked: collectedLinked,
      running_linked: collectedLinked - netLinked,
      balance: netLinked - invested,
    },
    leases,
    former_owing: formerOwing,
    budgets,
    properties: properties.map((p) => ({ ...p, ...financials.find((f) => f.property_id === p.id) })),
    series: { since, rent: rentByMonth, property_cost: costByMonth, all_spend: spendByMonth },
    recent_payments: recentPayments,
    recent_expenses: recentExpenses,
  })
})

export default r
