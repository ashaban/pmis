import crypto from 'node:crypto'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { one, query } from './db.js'
import { HttpError } from './http.js'

const COOKIE = 'pmis_session'

// Sessions end after SESSION_IDLE_MINUTES without a request (sliding), and in any case
// SESSION_MAX_HOURS after signing in.
export const idleMinutes = () => Number(process.env.SESSION_IDLE_MINUTES) || 30
const maxHours = () => Number(process.env.SESSION_MAX_HOURS) || 12
const REFRESH_AFTER_S = 60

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

// `at` is when the user signed in; it is carried over on every refresh so the hard limit holds.
export function setSession(res, user, at = Math.floor(Date.now() / 1000)) {
  const idle = idleMinutes() * 60
  const token = jwt.sign({ sub: user.id, at }, secret(), { expiresIn: idle })
  res.cookie(COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.COOKIE_SECURE === 'true',
    maxAge: idle * 1000,
  })
}

export const clearSession = (res) => res.clearCookie(COOKIE)

export async function requireAuth(req, res, next) {
  const token = req.cookies?.[COOKIE]
  if (!token) throw new HttpError(401, 'Please sign in')
  let payload
  try {
    payload = jwt.verify(token, secret())
  } catch {
    throw new HttpError(401, 'Your session has expired')
  }
  const now = Math.floor(Date.now() / 1000)
  // Tokens from before the idle timeout have no `at`; make those users sign in again.
  if (!payload.at || now - payload.at > maxHours() * 3600) {
    clearSession(res)
    throw new HttpError(401, 'Your session has expired')
  }
  const user = await one('select id, full_name, username, role from users where id = $1 and is_active', [payload.sub])
  if (!user) throw new HttpError(401, 'Please sign in')
  // Slide the idle window forward (at most once a minute, to avoid a new cookie per request).
  if (now - payload.iat >= REFRESH_AFTER_S) setSession(res, user, payload.at)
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
