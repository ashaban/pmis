import { query } from '../db.js'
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
    unit_count as (select property_id, count(*) as units from units where is_active group by property_id)
    select pr.id as property_id, coalesce(c.cost, 0) as cost, c.first_spent, c.last_spent,
           coalesce(rn.collected, 0) as collected, rn.first_paid,
           coalesce(ro.rent_roll, 0) as rent_roll, coalesce(ro.occupied, 0) as occupied, coalesce(uc.units, 0) as units
      from properties pr
      left join cost c on c.property_id = pr.id
      left join rent rn on rn.property_id = pr.id
      left join roll ro on ro.property_id = pr.id
      left join unit_count uc on uc.property_id = pr.id
     where $1::int is null or pr.id = $1`, [propertyId])
  return rows.map(withRecovery)
}

// Splits a property's cost across its units. An expense under a project linked to specific
// units goes to those units; everything else (fence, gate, plot-level work) is common and goes
// to all units. Either way it is shared in proportion to bedrooms (1 when unknown), so a 3BR
// carries three times what a 1BR does.
export async function unitFinancials(propertyId) {
  const { rows: units } = await query('select id, bedrooms from units where property_id = $1', [propertyId])
  const { rows: links } = await query(
    'select up.unit_id, up.project_id from unit_projects up join units u on u.id = up.unit_id where u.property_id = $1', [propertyId])
  const { rows: costs } = await query(`
    with recursive ${PROJECT_TREE_CTE}, ${PROPERTY_COST_PROJECTS_CTE}
    select t.ids, sum(e.amount) as total
      from property_cost_projects pcp join project_tree t on t.id = pcp.project_id join expenses e on e.project_id = t.id
     where pcp.property_id = $1 group by t.id, t.ids`, [propertyId])
  const { rows: rent } = await query(`
    select l.unit_id, sum(p.amount) as collected from payments p join leases l on l.id = p.lease_id
      join units u on u.id = l.unit_id where u.property_id = $1 group by l.unit_id`, [propertyId])
  const { rows: roll } = await query(`
    select l.unit_id, l.monthly_rent from leases l join units u on u.id = l.unit_id
     where u.property_id = $1 and l.end_date is null`, [propertyId])

  const weight = (u) => (u.bedrooms > 0 ? u.bedrooms : 1)
  const out = new Map(units.map((u) => [u.id, { unit_id: u.id, own_cost: 0, shared_cost: 0 }]))
  const linkedTo = new Map(units.map((u) => [u.id, new Set(links.filter((l) => l.unit_id === u.id).map((l) => l.project_id))]))
  for (const c of costs) {
    const claimants = units.filter((u) => c.ids.some((id) => linkedTo.get(u.id).has(id)))
    const pool = claimants.length ? claimants : units
    const totalWeight = pool.reduce((s, u) => s + weight(u), 0)
    for (const u of pool) out.get(u.id)[claimants.length ? 'own_cost' : 'shared_cost'] += (c.total * weight(u)) / totalWeight
  }
  return [...out.values()].map((f) => withRecovery({
    ...f,
    cost: f.own_cost + f.shared_cost,
    collected: rent.find((r) => r.unit_id === f.unit_id)?.collected || 0,
    rent_roll: roll.find((r) => r.unit_id === f.unit_id)?.monthly_rent || 0,
  }))
}

export function withRecovery(f) {
  const balance = f.collected - f.cost
  const remaining = Math.max(0, -balance)
  return {
    ...f,
    balance,
    recovered_pct: f.cost > 0 ? Math.min(100, (f.collected / f.cost) * 100) : null,
    payback_months: remaining > 0 && f.rent_roll > 0 ? Math.ceil(remaining / f.rent_roll) : remaining > 0 ? null : 0,
  }
}
