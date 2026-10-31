// Imports the Wapangaji rent workbook: one sheet per unit, one row per paid period.
//   npm run import:xlsx -- <file.xlsx> [--property "Name"] [--replace]
// Consecutive rows with the same tenant become one lease; each row becomes a payment
// covering [Lease Start Date, Lease End Date). The sheet's last tenant stays current.
import ExcelJS from 'exceljs'
import { pool, tx } from '../src/db.js'
import { addMonths } from '../src/lib/dates.js'

const args = process.argv.slice(2)
const file = args.find((a) => !a.startsWith('--') && args[args.indexOf(a) - 1] !== '--property')
const propertyName = args.includes('--property') ? args[args.indexOf('--property') + 1] : 'Apartments'
const replace = args.includes('--replace')
if (!file) {
  console.error('usage: npm run import:xlsx -- <file.xlsx> [--property "Name"] [--replace]')
  process.exit(1)
}

const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december']

function cellValue(v) {
  if (v === null || v === undefined) return null
  if (v instanceof Date) return v
  if (typeof v === 'object') {
    if (v.richText) return v.richText.map((t) => t.text).join('')
    if ('result' in v) return v.result
    if (v.text) return v.text
  }
  return v
}

// Accepts real dates and text like "1st January 2021" / "21st October 2025".
function toDate(v) {
  v = cellValue(v)
  if (!v) return null
  if (v instanceof Date) return v.toISOString().slice(0, 10)
  const m = String(v).trim().match(/^(\d{1,2})(?:st|nd|rd|th)?\s+([a-z]+)\s+(\d{4})$/i)
  if (!m) return null
  const month = MONTHS.findIndex((name) => name.startsWith(m[2].toLowerCase().slice(0, 3)))
  if (month < 0) return null
  return `${m[3]}-${String(month + 1).padStart(2, '0')}-${m[1].padStart(2, '0')}`
}

const num = (v) => {
  const x = Number(String(cellValue(v) ?? '').replace(/,/g, ''))
  return Number.isFinite(x) ? x : 0
}

const wb = new ExcelJS.Workbook()
await wb.xlsx.readFile(file)
const warnings = []
const sheets = []

for (const ws of wb.worksheets) {
  const header = ws.getRow(1).values.map((h) => String(cellValue(h) || '').trim().toLowerCase())
  const col = (name) => header.findIndex((h) => h === name)
  const c = {
    tenant: col('tenant name'), rent: col('monthly rent'), start: col('lease start date'), end: col('lease end date'),
    months: col('months paid in advance'), paid: col('payment date'), total: col('total amount paid'), notes: col('notes'),
  }
  if (c.tenant < 0 || c.start < 0) {
    warnings.push(`sheet "${ws.name}" skipped: no Tenant Name / Lease Start Date header`)
    continue
  }
  const rows = []
  ws.eachRow((row, i) => {
    if (i === 1) return
    const v = row.values
    const tenant = String(cellValue(v[c.tenant]) || '').trim()
    if (!tenant) return
    const start = toDate(v[c.start])
    let end = toDate(v[c.end])
    const months = num(v[c.months])
    const rent = num(v[c.rent])
    if (!start) {
      warnings.push(`${ws.name} row ${i}: unreadable start date, skipped`)
      return
    }
    if (months > 0) {
      const expected = addMonths(start, months)
      if (!end || end <= start) {
        warnings.push(`${ws.name} row ${i} (${tenant}): end date ${end || 'missing'} is not after ${start}; used ${expected} (${months} months)`)
        end = expected
      } else if (end !== expected) {
        warnings.push(`${ws.name} row ${i} (${tenant}): ${months} months from ${start} is ${expected}, sheet says ${end}; kept the sheet's date`)
      }
    }
    if (!end || end <= start) {
      warnings.push(`${ws.name} row ${i}: no usable period, skipped`)
      return
    }
    rows.push({
      tenant, rent, start, end, months,
      paid_on: toDate(v[c.paid]) || start,
      amount: num(v[c.total]) || rent * months,
      notes: String(cellValue(v[c.notes]) || '').trim() || null,
    })
  })
  sheets.push({ unit: ws.name.trim(), rows })
}

await tx(async (c) => {
  let property = (await c.query('select * from properties where name = $1', [propertyName])).rows[0]
  if (property && !replace) throw new Error(`Property "${propertyName}" already exists. Re-run with --replace to re-import it.`)
  if (property) {
    await c.query(`delete from payments where lease_id in (select l.id from leases l join units u on u.id = l.unit_id where u.property_id = $1)`, [property.id])
    await c.query('delete from leases where unit_id in (select id from units where property_id = $1)', [property.id])
    await c.query('delete from units where property_id = $1', [property.id])
  } else {
    property = (await c.query(`insert into properties (name, layout, color) values ($1, 'compound', '#0f766e') returning *`, [propertyName])).rows[0]
  }

  const tenantId = async (name) => {
    const found = await c.query('select id from tenants where lower(full_name) = lower($1)', [name])
    if (found.rowCount) return found.rows[0].id
    return (await c.query('insert into tenants (full_name) values ($1) returning id', [name])).rows[0].id
  }

  for (const { unit, rows } of sheets) {
    const last = rows.at(-1)
    const unitId = (await c.query('insert into units (property_id, name, default_rent) values ($1, $2, $3) returning id',
      [property.id, unit, last?.rent || null])).rows[0].id
    // Group consecutive rows by tenant into tenancies.
    const groups = []
    for (const row of rows) {
      if (groups.at(-1)?.tenant.toLowerCase() === row.tenant.toLowerCase()) groups.at(-1).rows.push(row)
      else groups.push({ tenant: row.tenant, rows: [row] })
    }
    for (const [gi, g] of groups.entries()) {
      const current = gi === groups.length - 1
      const leaseId = (await c.query(`insert into leases (unit_id, tenant_id, start_date, end_date, monthly_rent, notes)
        values ($1, $2, $3, $4, $5, 'Imported from Wapangaji.xlsx') returning id`, [
        unitId, await tenantId(g.tenant), g.rows[0].start, current ? null : g.rows.at(-1).end, g.rows.at(-1).rent,
      ])).rows[0].id
      for (const p of g.rows) {
        await c.query(`insert into payments (lease_id, paid_on, amount, months, period_start, period_end, notes)
          values ($1, $2, $3, $4, $5, $6, $7)`, [
          leaseId, p.paid_on, p.amount, p.months || null, p.start, p.end, p.notes || 'Imported from Wapangaji.xlsx',
        ])
      }
    }
  }
})

const { rows: [s] } = await pool.query(`select count(distinct u.id) as units, count(distinct l.id) as leases, count(p.id) as payments, sum(p.amount) as total
  from properties pr join units u on u.property_id = pr.id join leases l on l.unit_id = u.id left join payments p on p.lease_id = l.id
  where pr.name = $1`, [propertyName])
console.log(`"${propertyName}": ${s.units} units, ${s.leases} tenancies, ${s.payments} payments, total ${Number(s.total).toLocaleString()}`)
for (const w of warnings) console.log(`  note: ${w}`)
await pool.end()
