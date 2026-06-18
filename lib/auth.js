const TOKEN_KEY = 'apu_token'
const USER_KEY  = 'apu_user'

export function saveSession(token, user) {
  if (typeof window === 'undefined') return
  localStorage.setItem(TOKEN_KEY, token)
  localStorage.setItem(USER_KEY, JSON.stringify(user))
}

export function clearSession() {
  if (typeof window === 'undefined') return
  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(USER_KEY)
}

export function getToken() {
  if (typeof window === 'undefined') return null
  return localStorage.getItem(TOKEN_KEY)
}

export function getUser() {
  if (typeof window === 'undefined') return null
  try {
    const raw = localStorage.getItem(USER_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

export function isAuthenticated() {
  const token = getToken()
  if (!token) return false
  return !isTokenExpired(token)
}

// ─── JWT client-side helpers (no verifica firma — eso es del servidor) ────────

export function decodeToken(token) {
  if (!token || typeof token !== 'string') return null
  const parts = token.split('.')
  if (parts.length !== 3) return null
  try {
    const payload = atob(parts[1].replace(/-/g, '+').replace(/_/g, '/'))
    const data    = JSON.parse(payload)
    return typeof data === 'object' && data !== null ? data : null
  } catch {
    return null
  }
}

export function isTokenExpired(token) {
  const data = decodeToken(token)
  if (!data || !data.exp) return true
  return data.exp < Math.floor(Date.now() / 1000)
}

export function getPayload(token) {
  const data = decodeToken(token)
  if (!data) return null
  return {
    user_id:    data.user_id    ?? null,
    empresa_id: data.empresa_id ?? null,
    rol:        data.rol        ?? null,
    nombre:     data.nombre     ?? null,
    exp:        data.exp        ?? null,
  }
}
