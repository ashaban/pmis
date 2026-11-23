const nf = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })
const nf2 = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 })

export const money = (v) => (v === null || v === undefined || v === '' ? '—' : nf.format(Number(v)))
export const num = (v) => (v === null || v === undefined || v === '' ? '—' : nf2.format(Number(v)))

// 1.2B / 350K style, for tight spots like stat cards and chart axes.
export function compact(v) {
  const n = Number(v) || 0
  const abs = Math.abs(n)
  if (abs >= 1e9) return `${(n / 1e9).toFixed(abs >= 1e10 ? 1 : 2).replace(/\.?0+$/, '')}B`
  if (abs >= 1e6) return `${(n / 1e6).toFixed(abs >= 1e7 ? 1 : 2).replace(/\.?0+$/, '')}M`
  if (abs >= 1e3) return `${(n / 1e3).toFixed(0)}K`
  return nf.format(n)
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

// All dates in the UI read DD/MM/YYYY.
export function date(s) {
  if (!s) return '—'
  const [y, m, d] = String(s).slice(0, 10).split('-')
  return `${d}/${m}/${y}`
}

// "13/10/2026", "13-10-2026", "13.10.2026", "13102026" or "1/2/2026" → "2026-10-13"; null if not a real date.
export function parseDate(text) {
  const t = String(text || '').trim()
  let m = t.match(/^(\d{1,2})[/.\-\s](\d{1,2})[/.\-\s](\d{4})$/) || t.match(/^(\d{2})(\d{2})(\d{4})$/)
  if (!m) return null
  const [d, mo, y] = [Number(m[1]), Number(m[2]), Number(m[3])]
  const dt = new Date(Date.UTC(y, mo - 1, d))
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null
  return dt.toISOString().slice(0, 10)
}

export const monthLabel = (ym) => `${MONTHS[Number(ym.slice(5, 7)) - 1]} ${ym.slice(2, 4)}`

export function todayIso() {
  return new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}

// Mirrors server/src/lib/dates.js addMonths (clamps to month end).
export function addMonths(s, months) {
  const [y, m, d] = s.split('-').map(Number)
  const target = new Date(Date.UTC(y, m - 1 + months, 1))
  const last = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate()
  target.setUTCDate(Math.min(d, last))
  return target.toISOString().slice(0, 10)
}

export function lastMonths(n, endIso = todayIso()) {
  const out = []
  for (let i = n - 1; i >= 0; i--) out.push(addMonths(`${endIso.slice(0, 7)}-01`, -i).slice(0, 7))
  return out
}

export function relativeDays(days) {
  if (days === null || days === undefined) return ''
  if (days === 0) return 'today'
  if (days > 0) return days === 1 ? 'tomorrow' : `in ${days} days`
  return -days === 1 ? '1 day ago' : `${-days} days ago`
}

export function initials(name = '') {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('')
}

export const STATUS = {
  paid: { label: 'Paid up', color: 'success', icon: 'mdi-check-circle' },
  due: { label: 'Due soon', color: 'warning', icon: 'mdi-clock-alert-outline' },
  overdue: { label: 'Overdue', color: 'error', icon: 'mdi-alert-circle' },
  ended: { label: 'Moved out', color: 'grey', icon: 'mdi-logout' },
}

export const PROJECT_STATUS = {
  planned: { label: 'Planned', color: 'info' },
  active: { label: 'Active', color: 'primary' },
  on_hold: { label: 'On hold', color: 'warning' },
  completed: { label: 'Completed', color: 'success' },
}

export const PAYMENT_METHODS = ['Cash', 'Bank transfer', 'M-Pesa', 'Tigo Pesa / Mixx', 'Airtel Money', 'HaloPesa', 'Cheque']

export const PROPERTY_COLORS = ['#0f766e', '#2563eb', '#7c3aed', '#db2777', '#ea580c', '#ca8a04', '#16a34a', '#475569']

export function downloadCsv(filename, columns, rows) {
  const esc = (v) => {
    const s = v === null || v === undefined ? '' : String(v)
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const lines = [columns.map((c) => esc(c.title)).join(','), ...rows.map((r) => columns.map((c) => esc(typeof c.value === 'function' ? c.value(r) : r[c.key])).join(','))]
  const blob = new Blob([`﻿${lines.join('\n')}`], { type: 'text/csv;charset=utf-8' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = filename
  a.click()
  URL.revokeObjectURL(a.href)
}

// How a site is laid out. 'standalone' = one house on its own compound.
export const LAYOUTS = {
  standalone: { label: 'Own compound', long: 'Standalone house on its own compound', icon: 'mdi-home-outline' },
  compound: { label: 'Shared compound', long: 'Several houses / apartments sharing a compound', icon: 'mdi-home-group' },
  gorofa: { label: 'Gorofa', long: 'Gorofa (storey building) with apartments on floors', icon: 'mdi-office-building-outline' },
}

export function layoutLabel(p) {
  if (p.layout === 'gorofa') return p.floors ? `Gorofa · ${p.floors} floor${p.floors > 1 ? 's' : ''}` : 'Gorofa'
  return LAYOUTS[p.layout]?.label || ''
}

export function floorLabel(f) {
  if (f === null || f === undefined) return 'Floor not set'
  if (f === 0) return 'Ground floor'
  const s = f % 10 === 1 && f !== 11 ? 'st' : f % 10 === 2 && f !== 12 ? 'nd' : f % 10 === 3 && f !== 13 ? 'rd' : 'th'
  return `${f}${s} floor`
}

// "3 BR (1 master) · sitting + dining · kitchen"
export function unitFeatures(u) {
  const parts = []
  if (u.bedrooms) parts.push(`${u.bedrooms} BR${u.master_bedrooms ? ` (${u.master_bedrooms} master)` : ''}`)
  if (u.living_dining_combined) parts.push('Sitting + dining combined')
  else {
    if (u.has_living_room) parts.push('Sitting room')
    if (u.has_dining) parts.push('Dining')
  }
  if (u.has_kitchen) parts.push('Kitchen')
  return parts.join(' · ')
}

export const PROJECT_CATEGORIES = {
  construction: { label: 'Construction', icon: 'mdi-home-city-outline', color: 'primary' },
  vehicle: { label: 'Vehicles', icon: 'mdi-car-outline', color: 'info' },
  home: { label: 'Home', icon: 'mdi-sofa-outline', color: 'secondary' },
  other: { label: 'Other', icon: 'mdi-dots-horizontal-circle-outline', color: 'grey' },
}

export const RUNNING_CATEGORIES = ['Repairs & maintenance', 'LUKU / electricity', 'Water', 'Land rent', 'Property tax',
  'Agent / broker fee', 'Security & cleaning', 'Insurance', 'Other']

export const ROLES = {
  admin: { label: 'Admin', hint: 'Everything, including users' },
  editor: { label: 'Editor', hint: 'Record and edit data' },
  viewer: { label: 'Viewer', hint: 'Read only' },
}

export function fileSize(bytes) {
  if (bytes >= 1048576) return `${(bytes / 1048576).toFixed(1)} MB`
  return `${Math.max(1, Math.round(bytes / 1024))} KB`
}

export function monthsText(m) {
  if (m === 0) return 'Recovered'
  if (m === null || m === undefined) return '—'
  const y = Math.floor(m / 12)
  const r = m % 12
  return [y && `${y}y`, r && `${r}m`].filter(Boolean).join(' ')
}

// When the next rent payment falls due, as shown on tenant and house pages.
export function nextDue(lease) {
  if (!lease?.next_due) return null
  const days = lease.days_left
  const when = days < 0 ? `${-days} day${days === -1 ? '' : 's'} overdue` : relativeDays(days)
  const color = days < 0 ? 'error' : days <= 7 ? 'warning' : 'success'
  return { date: lease.next_due, amount: lease.next_amount, days, when, color }
}
