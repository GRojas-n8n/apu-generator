export const DEFAULT_BRANDING = {
  nombre:         'APU Generator',
  logo_url:       null,
  color_primario: '#1e293b',
  sistema_nombre: 'APU Generator',
}

export function applyBranding(data) {
  if (typeof document === 'undefined') return

  const branding = { ...DEFAULT_BRANDING, ...(data || {}) }
  const root     = document.documentElement

  root.style.setProperty('--color-primario', branding.color_primario || DEFAULT_BRANDING.color_primario)
  root.style.setProperty('--sistema-nombre', `"${branding.sistema_nombre || DEFAULT_BRANDING.sistema_nombre}"`)

  if (branding.logo_url) {
    root.style.setProperty('--logo-url', `url('${branding.logo_url}')`)
  } else {
    root.style.removeProperty('--logo-url')
  }
}

export function resetBranding() {
  applyBranding(DEFAULT_BRANDING)
}

export async function fetchAndApplyBranding(apiBase) {
  try {
    const res  = await fetch(`${apiBase}/empresa/branding`)
    const data = await res.json()
    applyBranding(data)
    return data
  } catch {
    applyBranding(null)
    return DEFAULT_BRANDING
  }
}
