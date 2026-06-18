import { useState, useEffect } from 'react'
import { useRouter } from 'next/router'
import { saveSession, isAuthenticated } from '@/lib/auth'
import { applyBranding, DEFAULT_BRANDING } from '@/lib/whitelabel'

const API_BASE = process.env.NEXT_PUBLIC_API_URL || '/api'

export default function LoginPage() {
  const router   = useRouter()
  const [email,    setEmail]    = useState('')
  const [password, setPassword] = useState('')
  const [error,    setError]    = useState('')
  const [loading,  setLoading]  = useState(false)
  const [branding, setBranding] = useState(DEFAULT_BRANDING)

  useEffect(() => {
    if (isAuthenticated()) {
      router.replace('/dashboard')
      return
    }

    // Muestra mensaje si la sesión expiró
    if (router.query.expired === '1') {
      setError('Sesión expirada. Inicia sesión nuevamente.')
    }

    // Obtener y aplicar branding de la empresa
    fetch(`${API_BASE}/empresa/branding`)
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        if (data) {
          setBranding(data)
          applyBranding(data)
        }
      })
      .catch(() => {})
  }, [router])

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      const res = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password }),
      })

      let data = {}
      try { data = await res.json() } catch {}

      if (!res.ok) {
        setError(data.error || `Error del servidor (${res.status}) — revisa la configuración del backend`)
        return
      }

      saveSession(data.token, data.user)
      if (data.empresa) {
        applyBranding(data.empresa)
      }

      router.push('/dashboard')
    } catch {
      setError('Error de conexión. Verifica tu internet e intenta de nuevo.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-100 px-4">
      <div className="w-full max-w-md">
        {/* Branding */}
        <div className="text-center mb-8">
          {branding.logo_url ? (
            <img
              src={branding.logo_url}
              alt={branding.sistema_nombre}
              className="h-16 mx-auto mb-3 object-contain"
            />
          ) : (
            <div className="w-16 h-16 bg-primario rounded-2xl mx-auto mb-3 flex items-center justify-center">
              <span className="text-white text-2xl font-bold">A</span>
            </div>
          )}
          <h1
            className="text-2xl font-bold text-gray-800"
            data-testid="sistema-nombre"
          >
            {branding.sistema_nombre}
          </h1>
          <p className="text-gray-500 text-sm mt-1">Generador de Análisis de Precios Unitarios</p>
        </div>

        {/* Card de login */}
        <div className="bg-white rounded-2xl shadow-lg p-8">
          <h2 className="text-lg font-semibold text-gray-700 mb-6">Iniciar sesión</h2>

          {error && (
            <div
              className="mb-4 text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2"
              data-testid="error-msg"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Correo electrónico
              </label>
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                data-testid="email"
                required
                autoComplete="email"
                className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="correo@empresa.com"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Contraseña
              </label>
              <input
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                data-testid="password"
                required
                autoComplete="current-password"
                className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="••••••••"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              data-testid="btn-login"
              className="w-full bg-primario hover:bg-primario-dark text-white font-medium py-2.5 rounded-lg text-sm transition-colors disabled:opacity-60 mt-2"
            >
              {loading ? 'Iniciando sesión...' : 'Iniciar sesión'}
            </button>
          </form>
        </div>

        <p className="text-center text-xs text-gray-400 mt-6">
          Propuesta base — requiere validación de ingeniero responsable
        </p>
      </div>
    </div>
  )
}
