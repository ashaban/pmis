import { addMonths, daysBetween, today } from './dates.js'

export const DUE_SOON_DAYS = 30
const CENT = 0.5            // money compared with half a shilling of tolerance
const MAX_MONTHS = 1200     // safety stop for the month walk (100 years)

// Rate in force on `date`. schedule: [{ effective_from, monthly_rent }] sorted by date.
export function rentAt(schedule, date) {
  let rate = schedule.length ? Number(schedule[0].monthly_rent) : 0
  for (const c of schedule) if (c.effective_from <= date) rate = Number(c.monthly_rent)
  return rate
}

// The rent months of a lease in order: month k starts k calendar months after move-in.
// Stops at the move-out date (exclusive) or after MAX_MONTHS.
function* months(lease) {
  for (let k = 0; k < MAX_MONTHS; k++) {
    const start = addMonths(lease.start_date, k)
    if (lease.end_date && start >= lease.end_date) return
    yield { start, end: addMonths(lease.start_date, k + 1), rent: rentAt(lease.schedule, start) }
  }
}

// Rent position of a lease as a running balance.
//   lease: { start_date, end_date, schedule, total_paid, total_adjustments }
//   total_adjustments > 0 are extra charges, < 0 are waivers.
// Rent for a month falls due on the month's first day. What the tenant owes is all rent due so
// far plus adjustments minus payments. "Paid until" is how far the money reaches when it is
// applied to the months in order, so an underpayment shows as an earlier date, not a full period.
export function ledger(lease, now = today()) {
  const paid = Number(lease.total_paid) || 0
  const adjustments = Number(lease.total_adjustments) || 0

  let charged = 0
  let monthsCharged = 0
  for (const m of months(lease)) {
    if (m.start > now) break
    charged += m.rent
    monthsCharged += 1
  }

  // Walk the money forward through the months to find where it runs out.
  let money = paid - adjustments
  let paidUntil = lease.start_date
  let partial = 0
  for (const m of months(lease)) {
    if (money + CENT < m.rent) {
      partial = Math.max(0, money)
      break
    }
    money -= m.rent
    paidUntil = m.end
  }
  if (lease.end_date && paidUntil > lease.end_date) paidUntil = lease.end_date

  const balance = Math.round((charged + adjustments - paid) * 100) / 100
  const currentRent = rentAt(lease.schedule, now < lease.start_date ? lease.start_date : now)
  const owes = balance > CENT ? balance : 0
  const days = daysBetween(now, paidUntil)

  let status
  if (lease.end_date) status = 'ended'
  else if (owes) status = 'overdue'
  else if (days <= DUE_SOON_DAYS) status = 'due'
  else status = 'paid'

  return {
    paid_until: paidUntil,
    status,
    days_left: lease.end_date ? null : days,
    balance,                                   // > 0 owed, < 0 paid in advance
    arrears: owes,
    credit: balance < -CENT ? -balance : 0,
    months_owed: owes && currentRent ? Math.ceil((owes - CENT) / currentRent) : 0,
    partial,                                   // paid toward the month starting at paid_until
    charged,
    months_charged: monthsCharged,
    current_rent: currentRent,
    // Next payment: due on the date the money runs out, for that month's rent less any part already paid.
    next_due: lease.end_date ? null : paidUntil,
    next_amount: lease.end_date ? 0 : Math.max(0, rentAt(lease.schedule, paidUntil) - partial),
  }
}

// Suggested next payment of `count` months: from where the money runs out, priced at the
// rates in force for each of those months, less anything already paid toward the first.
export function nextPayment(lease, count, now = today()) {
  const l = ledger(lease, now)
  let amount = 0
  let end = l.paid_until
  for (let k = 0; k < count; k++) {
    const start = addMonths(l.paid_until, k)
    amount += rentAt(lease.schedule, start)
    end = addMonths(l.paid_until, k + 1)
  }
  return { period_start: l.paid_until, period_end: end, months: count, amount: Math.max(0, amount - l.partial) }
}

// Chronological account: one row per rent month due so far, payment, adjustment and
// deposit movement, with the running balance (deposits are listed but kept out of it).
export function statement(lease, payments, adjustments, deposits, now = today()) {
  const rows = []
  for (const m of months(lease)) {
    if (m.start > now) break
    rows.push({ date: m.start, kind: 'rent', description: `Rent ${m.start} – ${m.end}`, debit: m.rent, credit: 0 })
  }
  for (const p of payments) {
    rows.push({ date: p.paid_on, kind: 'payment', id: p.id, description: [p.method, p.reference].filter(Boolean).join(' · ') || 'Payment', debit: 0, credit: Number(p.amount) })
  }
  for (const a of adjustments) {
    const amt = Number(a.amount)
    rows.push({ date: a.adjusted_on, kind: 'adjustment', id: a.id, description: a.reason, debit: amt > 0 ? amt : 0, credit: amt < 0 ? -amt : 0 })
  }
  // Same day: charges first, then money in, so the balance never dips below zero mid-day.
  const order = { rent: 0, adjustment: 1, payment: 2 }
  rows.sort((a, b) => a.date.localeCompare(b.date) || order[a.kind] - order[b.kind])
  let balance = 0
  for (const r of rows) {
    balance += r.debit - r.credit
    r.balance = Math.round(balance * 100) / 100
  }
  const depositRows = deposits.map((d) => ({ date: d.happened_on, kind: `deposit_${d.kind}`, id: d.id, description: d.notes || '', amount: Number(d.amount) }))
  return { rows, deposits: depositRows }
}

// Rent that fell due in [from, to), counting only months that have started by `now`.
export function chargedBetween(lease, from, to, now = today()) {
  let total = 0
  for (const m of months(lease)) {
    if (m.start >= to || m.start > now) break
    if (m.start >= from) total += m.rent
  }
  return total
}
