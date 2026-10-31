import crypto from 'node:crypto'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { one, query } from './db.js'
import { HttpError } from './http.js'

const COOKIE = 'pmis_session'
const MAX_AGE_DAYS = 30

function secret() {
  const s = process.env.JWT_SECRET
  if (!s) throw new Error('JWT_SECRET is not set')
  return s
}

export const hashPassword = (plain) => bcrypt.hash(plain, 12)

// Returns the user when the password matches. Accounts migrated from the PHP system hold
// an unsalted md5; a successful login upgrades them to bcrypt in place.
export async function verifyLogin(username, password) {
  const user = await one('select * from users where lower(username) = lower($1) and is_active', [username])
  if (!user) return null
  if (user.password_algo === 'md5') {
    const md5 = crypto.createHash('md5').update(password).digest('hex')
    if (!crypto.timingSafeEqual(Buffer.from(md5), Buffer.from(user.password_hash))) return null
    await query(`update users set password_hash = $1, password_algo = 'bcrypt', updated_at = now() where id = $2`,
      [await hashPassword(password), user.id])
    return user
  }
  return (await bcrypt.compare(password, user.password_hash)) ? user : null
}

export function setSession(res, user) {
  const token = jwt.sign({ sub: user.id }, secret(), { expiresIn: `${MAX_AGE_DAYS}d` })
  res.cookie(COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.COOKIE_SECURE === 'true',
    maxAge: MAX_AGE_DAYS * 86400 * 1000,
  })
}

export const clearSession = (res) => res.clearCookie(COOKIE)

export async function requireAuth(req, _res, next) {
  const token = req.cookies?.[COOKIE]
  if (!token) throw new HttpError(401, 'Please sign in')
  let payload
  try {
    payload = jwt.verify(token, secret())
  } catch {
    throw new HttpError(401, 'Your session has expired')
  }
  const user = await one('select id, full_name, username, role from users where id = $1 and is_active', [payload.sub])
  if (!user) throw new HttpError(401, 'Please sign in')
  req.user = user
  next()
}

// Viewers may only read.
export function requireWrite(req, _res, next) {
  if (req.method !== 'GET' && req.user.role === 'viewer') throw new HttpError(403, 'Your account is read-only')
  next()
}

export function requireAdmin(req, _res, next) {
  if (req.user.role !== 'admin') throw new HttpError(403, 'Only an admin can do this')
  next()
}

// Failed sign-ins per IP+username: 8 tries per 15 minutes, then a cool-down.
const FAIL_WINDOW_MS = 15 * 60 * 1000
const MAX_FAILS = 8
const fails = new Map()

export function loginThrottle(key) {
  const now = Date.now()
  for (const [k, v] of fails) if (now - v.first > FAIL_WINDOW_MS) fails.delete(k)
  const entry = fails.get(key)
  return {
    blockedFor: entry && entry.count >= MAX_FAILS ? Math.ceil((entry.first + FAIL_WINDOW_MS - now) / 60000) : 0,
    fail: () => fails.set(key, entry ? { ...entry, count: entry.count + 1 } : { first: now, count: 1 }),
    clear: () => fails.delete(key),
  }
}
