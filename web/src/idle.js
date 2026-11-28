import { reactive } from 'vue'
import { api, session } from './api.js'

// Signs the user out after `session.user.idle_minutes` without activity, with a one-minute
// warning. Last activity is shared through localStorage so an active tab keeps the others alive.
// The server enforces the same timeout on its own; this side just ends the session on screen
// and keeps the server's sliding cookie fresh while someone is typing without saving.
const KEY = 'pmis-last-active'
const WARN_MS = 60 * 1000
const EVENTS = ['pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll']

export const idle = reactive({ warning: false, secondsLeft: 0 })

let timer = null
let lastActive = 0
let lastPing = 0
let onExpire = null

const limitMs = () => (session.user?.idle_minutes || 30) * 60 * 1000

function readShared() {
  try {
    return Number(localStorage.getItem(KEY)) || 0
  } catch {
    return 0
  }
}

function mark() {
  if (idle.warning) return // only "Stay signed in" dismisses the warning
  const now = Date.now()
  if (now - lastActive < 5000) return
  lastActive = now
  try {
    localStorage.setItem(KEY, String(now))
  } catch {
    /* private mode: per-tab tracking still works */
  }
  // Any API call slides the server session; ping when the user is active but not saving anything.
  if (now - lastPing > Math.min(5 * 60 * 1000, limitMs() / 3)) {
    lastPing = now
    api.get('/auth/me').catch(() => onExpire?.('Your session expired. Please sign in again.'))
  }
}

function check() {
  const last = Math.max(lastActive, readShared())
  const left = limitMs() - (Date.now() - last)
  if (left <= 0) {
    onExpire?.(`You were signed out after ${session.user?.idle_minutes || 30} minutes of inactivity.`)
  } else if (left <= WARN_MS) {
    idle.warning = true
    idle.secondsLeft = Math.ceil(left / 1000)
  } else if (idle.warning) {
    idle.warning = false // another tab was used
  }
}

const onVisible = () => document.visibilityState === 'visible' && check()

export function startIdleWatch(expire) {
  stopIdleWatch()
  onExpire = expire
  lastActive = 0
  lastPing = Date.now()
  mark()
  EVENTS.forEach((e) => window.addEventListener(e, mark, { passive: true, capture: true }))
  document.addEventListener('visibilitychange', onVisible)
  timer = setInterval(check, 1000)
}

export function stopIdleWatch() {
  clearInterval(timer)
  timer = null
  EVENTS.forEach((e) => window.removeEventListener(e, mark, { capture: true }))
  document.removeEventListener('visibilitychange', onVisible)
  idle.warning = false
}

export function stayActive() {
  idle.warning = false
  lastActive = 0
  lastPing = 0
  mark()
}
