// Small helpers shared by the route modules.

export class HttpError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

export const bad = (message) => new HttpError(400, message)
export const notFound = (what = 'Record') => new HttpError(404, `${what} not found`)

// Express 5 forwards rejected promises to the error handler, so handlers can be async.
export function errorHandler(err, req, res, _next) {
  if (err.status) return res.status(err.status).json({ error: err.message })
  // Translate the Postgres errors a user can actually cause into readable messages.
  if (err.code === '23505') return res.status(409).json({ error: 'That record already exists' })
  if (err.code === '23503') {
    return res.status(409).json({ error: 'This record is still referenced by other records' })
  }
  if (['23514', '22007', '22008', '22003', '22P02'].includes(err.code)) {
    return res.status(400).json({ error: 'Some values are invalid' })
  }
  console.error(err)
  res.status(500).json({ error: 'Something went wrong' })
}

// Picks the allowed keys from a body, turning '' into null so optional fields clear.
export function pick(body, keys) {
  const out = {}
  for (const k of keys) {
    if (body[k] === undefined) continue
    out[k] = body[k] === '' ? null : body[k]
  }
  return out
}

export function required(obj, keys) {
  for (const k of keys) {
    if (obj[k] === undefined || obj[k] === null || obj[k] === '') throw bad(`${k} is required`)
  }
}

// Builds "insert into t (a,b) values ($1,$2) returning *" from a picked object.
export function insertSql(table, data) {
  const cols = Object.keys(data)
  const params = cols.map((_, i) => `$${i + 1}`)
  return {
    text: `insert into ${table} (${cols.join(', ')}) values (${params.join(', ')}) returning *`,
    values: Object.values(data),
  }
}

export function updateSql(table, id, data) {
  const cols = Object.keys(data)
  if (!cols.length) throw bad('Nothing to update')
  const sets = cols.map((c, i) => `${c} = $${i + 1}`)
  return {
    text: `update ${table} set ${sets.join(', ')}, updated_at = now() where id = $${cols.length + 1} returning *`,
    values: [...Object.values(data), id],
  }
}

export const toId = (v) => {
  const n = Number(v)
  if (!Number.isInteger(n) || n <= 0) throw bad('Invalid id')
  return n
}
