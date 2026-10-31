import { daysBetween, today } from './dates.js'

const DAYS_PER_MONTH = 30.44

// Empty spells per unit, from the gaps between consecutive tenancies and the time since the
// last tenant left. The first tenancy marks when the unit came into use, so time before it is
// not counted. Lost rent is estimated at the rent of whoever came next (or the asking rent).
//   units:  [{ id, default_rent }]
//   leases: [{ unit_id, start_date, end_date, monthly_rent }]
export function vacancies(units, leases, now = today()) {
  return units.map((u) => {
    const mine = leases.filter((l) => l.unit_id === u.id).sort((a, b) => a.start_date.localeCompare(b.start_date))
    const spells = []
    for (let i = 0; i < mine.length; i++) {
      const from = mine[i].end_date
      if (!from) continue
      // A tenant who moved in before this one left (an overlap) means no gap at all.
      if (mine.some((l, j) => j !== i && l.start_date <= from && (!l.end_date || l.end_date > from))) continue
      const next = mine.slice(i + 1).find((l) => l.start_date >= from)
      const to = next ? next.start_date : now
      if (to <= from) continue
      const days = daysBetween(from, to)
      const rate = Number(next?.monthly_rent || u.default_rent || mine[i].monthly_rent) || 0
      spells.push({ from, to, days, ongoing: !next, lost_rent: Math.round((days / DAYS_PER_MONTH) * rate) })
    }
    const current = mine.some((l) => !l.end_date) ? null : spells.find((s) => s.ongoing) || null
    return {
      unit_id: u.id,
      spells,
      vacant_days: spells.reduce((s, x) => s + x.days, 0),
      lost_rent: spells.reduce((s, x) => s + x.lost_rent, 0),
      vacant_since: current?.from || (mine.length ? null : undefined),
    }
  })
}

// Days of a spell that fall inside [from, to).
export function overlapDays(spell, from, to) {
  const a = spell.from > from ? spell.from : from
  const b = spell.to < to ? spell.to : to
  return b > a ? daysBetween(a, b) : 0
}

