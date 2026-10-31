// Dates travel as 'YYYY-MM-DD' strings; these helpers work in UTC so no timezone shifts creep in.

export const parse = (s) => {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d))
}
export const format = (dt) => dt.toISOString().slice(0, 10)

// Africa/Dar_es_Salaam has no DST, so a fixed +3h offset gives the local calendar day.
export const today = () => format(new Date(Date.now() + 3 * 3600 * 1000))

// Adds whole months, clamping to the month's last day (31 Jan + 1 month = 28/29 Feb).
export function addMonths(s, months) {
  const dt = parse(s)
  const day = dt.getUTCDate()
  dt.setUTCDate(1)
  dt.setUTCMonth(dt.getUTCMonth() + months)
  const last = new Date(Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth() + 1, 0)).getUTCDate()
  dt.setUTCDate(Math.min(day, last))
  return format(dt)
}

export const daysBetween = (a, b) => Math.round((parse(b) - parse(a)) / 86400000)

// Whole months from a to b (b >= a), counting a month only once its day has been reached.
export function wholeMonths(a, b) {
  const x = parse(a)
  const y = parse(b)
  let m = (y.getUTCFullYear() - x.getUTCFullYear()) * 12 + (y.getUTCMonth() - x.getUTCMonth())
  if (y.getUTCDate() < x.getUTCDate()) m -= 1
  return Math.max(0, m)
}
