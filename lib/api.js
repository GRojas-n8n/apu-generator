const BASE = process.env.NEXT_PUBLIC_API_URL || '/api'

export function buildHeaders(token) {
  const headers = { 'Content-Type': 'application/json' }
  if (token) headers['Authorization'] = `Bearer ${token}`
  return headers
}

export async function apiFetch(path, { token = null, method = 'GET', data = null } = {}) {
  const options = {
    method,
    headers: buildHeaders(token),
  }
  if (data !== null) {
    options.body = JSON.stringify(data)
  }

  const res = await fetch(`${BASE}${path}`, options)

  if (!res.ok) {
    let msg = `Error ${res.status}`
    try {
      const json = await res.json()
      msg = json.error || json.message || msg
    } catch {}
    const err  = new Error(msg)
    err.status = res.status
    throw err
  }

  return res.json()
}

// Shorthand helpers
export const apiGet  = (path, token) => apiFetch(path, { token })
export const apiPost = (path, data, token) => apiFetch(path, { method: 'POST', data, token })
export const apiPut  = (path, data, token) => apiFetch(path, { method: 'PUT', data, token })
export const apiDel  = (path, token) => apiFetch(path, { method: 'DELETE', token })
