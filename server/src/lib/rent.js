import { addMonths, daysBetween, today, wholeMonths } from './dates.js'

export const DUE_SOON_DAYS = 30

// Rent position of an active lease, given the end of the last period paid for.
//  paid   - covered beyond the due-soon window
//  due    - next period starts within DUE_SOON_DAYS
//  overdue- the current period has started and is unpaid; every started month is owed
export function rentStatus(lease, now = today()) {
  const paidUntil = lease.paid_until || lease.start_date
  const days = daysBetween(now, paidUntil)
  if (lease.end_date) return { paid_until: paidUntil, status: 'ended', days_left: null, months_owed: 0, arrears: 0 }
  if (days > DUE_SOON_DAYS) return { paid_until: paidUntil, status: 'paid', days_left: days, months_owed: 0, arrears: 0 }
  if (days > 0) return { paid_until: paidUntil, status: 'due', days_left: days, months_owed: 0, arrears: 0 }
  const monthsOwed = wholeMonths(paidUntil, now) + 1
  return {
    paid_until: paidUntil,
    status: 'overdue',
    days_left: days,
    months_owed: monthsOwed,
    arrears: monthsOwed * Number(lease.monthly_rent),
  }
}

// Default period for a new payment: it starts where the last one ended.
export function nextPeriod(lease, months) {
  const start = lease.paid_until || lease.start_date
  return { period_start: start, period_end: addMonths(start, months) }
}
