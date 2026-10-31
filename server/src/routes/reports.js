import { Router } from 'express'
import { query } from '../db.js'
import { bad } from '../http.js'
import { today } from '../lib/dates.js'
import { leaseRows } from '../lib/leases.js'
import { chargedBetween, ledger } from '../lib/rent.js'
import { PROJECT_TREE_CTE, PROPERTY_COST_PROJECTS_CTE } from '../lib/tree.js'
import { overlapDays, vacancies } from '../lib/vacancy.js'

const r = Router()

// Year-end statement per property and unit: rent due vs collected, running costs, net income,
// construction spend, vacancy and what tenants owed at year end.
r.get('/annual', async (req, res) => {
  const year = Number(req.query.year) || Number(today().slice(0, 4))
  if (year < 2000 || year > 2100) throw bad('Invalid year')
  const from = `${year}-01-01`
  const to = `${year + 1}-01-01`
  const now = today()
  const dayBefore = (d) => {
    const x = new Date(`${d}T00:00:00Z`)
    x.setUTCDate(x.getUTCDate() - 1)
    return x.toISOString().slice(0, 10)
  }
  // Balances as at 31 December, or today while the year is still running.
  const balanceDate = to <= now ? dayBefore(to) : now

  const { rows: properties } = await query('select id, name, layout, location, color from properties order by name')
  const { rows: units } = await query('select id, property_id, name, bedrooms, default_rent from units order by name')
  const leases = await leaseRows()
  const { rows: payments } = await query(`
    select l.unit_id, p.lease_id, p.amount, p.paid_on from payments p join leases l on l.id = p.lease_id
     where p.paid_on >= $1 and p.paid_on < $2`, [from, to])
  const { rows: running } = await query(`
    select property_id, unit_id, category, sum(amount) as total from running_costs
     where spent_on >= $1 and spent_on < $2 group by 1, 2, 3`, [from, to])
  const { rows: construction } = await query(`
    with recursive ${PROJECT_TREE_CTE}, ${PROPERTY_COST_PROJECTS_CTE}
    select pcp.property_id, sum(e.amount) as total from property_cost_projects pcp join expenses e on e.project_id = pcp.project_id
     where e.spent_on >= $1 and e.spent_on < $2 group by 1`, [from, to])
  const { rows: projectSpend } = await query(`
    select p.category, sum(e.amount) as total, count(*)::int as items from expenses e join projects p on p.id = e.project_id
     where e.spent_on >= $1 and e.spent_on < $2 group by 1 order by 2 desc`, [from, to])
  const { rows: monthly } = await query(`
    select to_char(paid_on, 'YYYY-MM') as month, sum(amount) as total from payments
     where paid_on >= $1 and paid_on < $2 group by 1 order by 1`, [from, to])

  const vac = new Map(vacancies(units, leases, now).map((v) => [v.unit_id, v]))
  const sum = (xs, f) => xs.reduce((s, x) => s + (Number(f(x)) || 0), 0)

  const unitRows = units.map((u) => {
    const mine = leases.filter((l) => l.unit_id === u.id)
    const spells = vac.get(u.id).spells
    const vacantDays = sum(spells, (s) => overlapDays(s, from, to))
    return {
      id: u.id,
      property_id: u.property_id,
      name: u.name,
      bedrooms: u.bedrooms,
      tenants: [...new Set(mine.filter((l) => l.start_date < to && (!l.end_date || l.end_date > from)).map((l) => l.tenant_name))],
      rent_due: sum(mine, (l) => chargedBetween(l, from, to, now)),
      collected: sum(payments.filter((p) => p.unit_id === u.id), (p) => p.amount),
      running: sum(running.filter((x) => x.unit_id === u.id), (x) => x.total),
      owed_at_year_end: sum(mine, (l) => ledger(l, balanceDate).arrears),
      vacant_days: vacantDays,
      lost_rent: sum(spells, (s) => (s.days ? (s.lost_rent * overlapDays(s, from, to)) / s.days : 0)),
    }
  })

  const propertyRows = properties.map((p) => {
    const us = unitRows.filter((u) => u.property_id === p.id)
    const runningByCategory = running.filter((x) => x.property_id === p.id)
      .reduce((m, x) => ({ ...m, [x.category]: (m[x.category] || 0) + Number(x.total) }), {})
    const collected = sum(us, (u) => u.collected)
    const runningTotal = sum(Object.values(runningByCategory), (v) => v)
    return {
      ...p,
      units: us,
      rent_due: sum(us, (u) => u.rent_due),
      collected,
      running: runningTotal,
      running_by_category: runningByCategory,
      net: collected - runningTotal,
      construction: Number(construction.find((c) => c.property_id === p.id)?.total) || 0,
      owed_at_year_end: sum(us, (u) => u.owed_at_year_end),
      vacant_days: sum(us, (u) => u.vacant_days),
      lost_rent: sum(us, (u) => u.lost_rent),
    }
  })

  res.json({
    year,
    as_of: balanceDate,
    partial_year: to > now,
    properties: propertyRows,
    totals: {
      rent_due: sum(propertyRows, (p) => p.rent_due),
      collected: sum(propertyRows, (p) => p.collected),
      running: sum(propertyRows, (p) => p.running),
      net: sum(propertyRows, (p) => p.net),
      construction: sum(propertyRows, (p) => p.construction),
      owed_at_year_end: sum(propertyRows, (p) => p.owed_at_year_end),
      lost_rent: sum(propertyRows, (p) => p.lost_rent),
    },
    project_spend: projectSpend,
    monthly_rent: monthly,
    years: (await query(`select distinct extract(year from d)::int as y from (
      select paid_on as d from payments union select spent_on from expenses union select spent_on from running_costs) x order by 1 desc`)).rows.map((x) => x.y),
  })
})

export default r
