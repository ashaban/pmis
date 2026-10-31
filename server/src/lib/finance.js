import { query } from '../db.js'
import { addMonths, today } from './dates.js'
import { PROJECT_TREE_CTE, PROPERTY_COST_PROJECTS_CTE } from './tree.js'

// Cost (linked project sub-trees) against rent collected, per property.
export async function propertyFinancials(propertyId = null) {
  const { rows } = await query(`
    with recursive ${PROJECT_TREE_CTE}, ${PROPERTY_COST_PROJECTS_CTE},
    cost as (
      select pcp.property_id, sum(e.amount) as cost, min(e.spent_on) as first_spent, max(e.spent_on) as last_spent
        from property_cost_projects pcp join expenses e on e.project_id = pcp.project_id
       group by pcp.property_id
    ),
    rent as (
      select u.property_id, sum(p.amount) as collected, min(p.paid_on) as first_paid
        from payments p join leases l on l.id = p.lease_id join units u on u.id = l.unit_id
       group by u.property_id
    ),
    roll as (
      select u.property_id, sum(l.monthly_rent) as rent_roll, count(*) as occupied
        from leases l join units u on u.id = l.unit_id where l.end_date is null group by u.property_id
    ),
    unit_count as (select property_id, count(*) as units from units where is_active group by property_id),
    running as (
      select property_id, sum(amount) as running, sum(amount) filter (where spent_on >= $2) as running_12m
        from running_costs group by property_id
    )
    select pr.id as property_id, coalesce(c.cost, 0) as cost, c.first_spent, c.last_spent,
           coalesce(rn.collected, 0) as collected, rn.first_paid,
           coalesce(ro.rent_roll, 0) as rent_roll, coalesce(ro.occupied, 0) as occupied, coalesce(uc.units, 0) as units,
           coalesce(rc.running, 0) as running, coalesce(rc.running_12m, 0) as running_12m
      from properties pr
      left join cost c on c.property_id = pr.id
      left join rent rn on rn.property_id = pr.id
      left join roll ro on ro.property_id = pr.id
      left join unit_count uc on uc.property_id = pr.id
      left join running rc on rc.property_id = pr.id
     where $1::int is null or pr.id = $1`, [propertyId, addMonths(today(), -12)])
  return rows.map(withRecovery)
}

// Splits costs across a site's units. An amount tied to specific units goes to those units
// ("own"); anything else (fence, gate, plot-level work) is common and goes to all units
// ("shared"). Either way it is shared in proportion to bedrooms (1 when unknown), so a 3BR
// carries three times what a 1BR does.
//   units: [{ id, bedrooms }]
//   items: [{ amount, unitIds: [] }]   unitIds empty = common to the site
export function splitCosts(units, items) {
  const weight = (u) => (u.bedrooms > 0 ? u.bedrooms : 1)
  const out = new Map(units.map((u) => [u.id, { own: 0, shared: 0 }]))
  for (const item of items) {
    const claimants = units.filter((u) => item.unitIds.includes(u.id))
    const pool = claimants.length ? claimants : units
    const total = pool.reduce((s, u) => s + weight(u), 0)
    for (const u of pool) out.get(u.id)[claimants.length ? 'own' : 'shared'] += (item.amount * weight(u)) / total
  }
  return out
}

// Per-unit construction cost, running costs, rent and payback for one property.
export async function unitFinancials(propertyId) {
  const since = `${addMonths(today(), -12)}`
  const { rows: units } = await query('select id, bedrooms from units where property_id = $1', [propertyId])
  const { rows: links } = await query(
    'select up.unit_id, up.project_id from unit_projects up join units u on u.id = up.unit_id where u.property_id = $1', [propertyId])
  const { rows: costs } = await query(`
    with recursive ${PROJECT_TREE_CTE}, ${PROPERTY_COST_PROJECTS_CTE}
    select t.ids, sum(e.amount) as total
      from property_cost_projects pcp join project_tree t on t.id = pcp.project_id join expenses e on e.project_id = t.id
     where pcp.property_id = $1 group by t.id, t.ids`, [propertyId])
  const { rows: running } = await query(`
    select unit_id, sum(amount) as total, sum(amount) filter (where spent_on >= $2) as last_12m
      from running_costs where property_id = $1 group by unit_id`, [propertyId, since])
  const { rows: rent } = await query(`
    select l.unit_id, sum(p.amount) as collected from payments p join leases l on l.id = p.lease_id
      join units u on u.id = l.unit_id where u.property_id = $1 group by l.unit_id`, [propertyId])
  const { rows: roll } = await query(`
    select l.unit_id, l.monthly_rent from leases l join units u on u.id = l.unit_id
     where u.property_id = $1 and l.end_date is null`, [propertyId])

  const linked = (u) => new Set(links.filter((l) => l.unit_id === u.id).map((l) => l.project_id))
  const unitLinks = new Map(units.map((u) => [u.id, linked(u)]))
  const build = splitCosts(units, costs.map((c) => ({
    amount: c.total,
    unitIds: units.filter((u) => c.ids.some((id) => unitLinks.get(u.id).has(id))).map((u) => u.id),
  })))
  const toItems = (key) => running.map((r) => ({ amount: Number(r[key]) || 0, unitIds: r.unit_id ? [r.unit_id] : [] }))
  const runAll = splitCosts(units, toItems('total'))
  const run12 = splitCosts(units, toItems('last_12m'))

  return units.map((u) => withRecovery({
    unit_id: u.id,
    own_cost: build.get(u.id).own,
    shared_cost: build.get(u.id).shared,
    cost: build.get(u.id).own + build.get(u.id).shared,
    running: runAll.get(u.id).own + runAll.get(u.id).shared,
    running_12m: run12.get(u.id).own + run12.get(u.id).shared,
    collected: rent.find((r) => r.unit_id === u.id)?.collected || 0,
    rent_roll: roll.find((r) => r.unit_id === u.id)?.monthly_rent || 0,
  }))
}

// Payback on net income: rent collected less running costs must cover construction cost.
// The monthly pace is the current rent roll less the last 12 months' average running cost.
export function withRecovery(f) {
  const running = Number(f.running) || 0
  const net = f.collected - running
  const balance = net - f.cost
  const remaining = Math.max(0, -balance)
  const monthlyNet = f.rent_roll - (Number(f.running_12m) || 0) / 12
  return {
    ...f,
    running,
    net,
    balance,
    recovered_pct: f.cost > 0 ? Math.max(0, Math.min(100, (net / f.cost) * 100)) : null,
    payback_months: remaining > 0 && monthlyNet > 0 ? Math.ceil(remaining / monthlyNet) : remaining > 0 ? null : 0,
  }
}
