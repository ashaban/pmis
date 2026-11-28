import { Router } from 'express'
import { clearSession, hashPassword, idleMinutes, loginThrottle, requireAuth, setSession, verifyLogin } from '../auth.js'
import { query } from '../db.js'
import { bad, HttpError } from '../http.js'

const r = Router()

r.post('/login', async (req, res) => {
  const { username, password } = req.body || {}
  if (!username || !password) throw bad('Enter your username and password')
  const throttle = loginThrottle(`${req.ip}|${String(username).trim().toLowerCase()}`)
  if (throttle.blockedFor) throw new HttpError(429, `Too many attempts. Try again in ${throttle.blockedFor} minute(s).`)
  const user = await verifyLogin(String(username).trim(), String(password))
  if (!user) {
    throttle.fail()
    throw new HttpError(401, 'Wrong username or password')
  }
  throttle.clear()
  setSession(res, user)
  res.json({ id: user.id, full_name: user.full_name, username: user.username, role: user.role, idle_minutes: idleMinutes() })
})

r.post('/logout', (req, res) => {
  clearSession(res)
  res.json({ ok: true })
})

r.get('/me', requireAuth, (req, res) => res.json({ ...req.user, idle_minutes: idleMinutes() }))

r.post('/password', requireAuth, async (req, res) => {
  const { current_password, new_password } = req.body || {}
  if (!new_password || String(new_password).length < 6) throw bad('New password must be at least 6 characters')
  if (!(await verifyLogin(req.user.username, String(current_password || '')))) throw bad('Current password is wrong')
  await query(`update users set password_hash = $1, password_algo = 'bcrypt', updated_at = now() where id = $2`,
    [await hashPassword(String(new_password)), req.user.id])
  res.json({ ok: true })
})

export default r
