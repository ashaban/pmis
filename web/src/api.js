import { reactive } from 'vue'

// Thin fetch wrapper: JSON in/out, cookie session, readable error messages.
async function request(method, url, body) {
  const res = await fetch(`/api${url}`, {
    method,
    credentials: 'same-origin',
    headers: body === undefined ? {} : { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const data = res.headers.get('content-type')?.includes('json') ? await res.json() : null
  if (res.status === 401 && !url.startsWith('/auth/')) {
    if (session.user && data?.error?.includes('expired')) session.notice = 'Your session expired. Please sign in again.'
    session.user = null
    window.dispatchEvent(new Event('pmis:signed-out'))
  }
  if (!res.ok) throw new Error(data?.error || `Request failed (${res.status})`)
  return data
}

export const api = {
  get: (url, params) => {
    const qs = params ? new URLSearchParams(Object.entries(params).filter(([, v]) => v !== null && v !== undefined && v !== '')).toString() : ''
    return request('GET', qs ? `${url}?${qs}` : url)
  },
  post: (url, body = {}) => request('POST', url, body),
  patch: (url, body) => request('PATCH', url, body),
  put: (url, body) => request('PUT', url, body),
  del: (url) => request('DELETE', url),
}

export const session = reactive({ user: null, checked: false, notice: '' })

export const canEdit = () => !!session.user && session.user.role !== 'viewer'
export const isAdmin = () => session.user?.role === 'admin'

// Uploads a File as the raw request body (see server/src/routes/attachments.js).
export async function uploadFile(entity, entityId, file) {
  const qs = new URLSearchParams({ entity, entity_id: entityId, filename: file.name })
  const res = await fetch(`/api/attachments?${qs}`, {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'content-type': file.type || 'application/octet-stream' },
    body: file,
  })
  const data = await res.json().catch(() => null)
  if (!res.ok) throw new Error(data?.error || `Upload failed (${res.status})`)
  return data
}

export async function loadSession() {
  try {
    session.user = await api.get('/auth/me')
  } catch {
    session.user = null
  }
  session.checked = true
}

// App-wide snackbar and confirm dialog, rendered once in App.vue.
export const ui = reactive({
  toast: { show: false, text: '', color: 'success' },
  confirm: { show: false, title: '', text: '', color: 'error', action: 'Delete', resolve: null },
})

export function toast(text, color = 'success') {
  Object.assign(ui.toast, { show: true, text, color })
}

export function confirm(title, text = '', { action = 'Delete', color = 'error' } = {}) {
  return new Promise((resolve) => Object.assign(ui.confirm, { show: true, title, text, action, color, resolve }))
}
