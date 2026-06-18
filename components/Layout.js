import { useRouter } from 'next/router'
import { useEffect, useState } from 'react'
import { getUser, clearSession, isAuthenticated } from '@/lib/auth'
import { applyBranding, DEFAULT_BRANDING } from '@/lib/whitelabel'
import { apiGet } from '@/lib/api'

export default function Layout({ children }) {
  const router        = useRouter()
  const [user, setUser] = useState(null)
  const [branding, setBranding] = useState(DEFAULT_BRANDING)

  useEffect(() => {
    const u = getUser()
    setUser(u)
  }, [])

  const handleLogout = async () => {
    clearSession()
    applyBranding(DEFAULT_BRANDING)
    router.push('/login')
  }

  const navLinks = [
    { href: '/dashboard',  label: 'Dashboard' },
    { href: '/proyectos',  label: 'Proyectos' },
    { href: '/catalogo',   label: 'Catálogo' },
  ]

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <header className="bg-primario text-white shadow-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-6">
            <span className="font-bold text-lg tracking-tight" data-testid="sistema-nombre-nav">
              {branding.sistema_nombre}
            </span>
            <nav className="hidden sm:flex gap-4">
              {navLinks.map(({ href, label }) => (
                <a
                  key={href}
                  href={href}
                  className="text-white/80 hover:text-white transition-colors text-sm font-medium"
                >
                  {label}
                </a>
              ))}
            </nav>
          </div>

          {user && (
            <div className="flex items-center gap-3">
              <span className="text-sm text-white/80" data-testid="user-name">
                {user.nombre}
              </span>
              <span className="text-xs bg-white/20 px-2 py-0.5 rounded-full uppercase tracking-wide">
                {user.rol}
              </span>
              <button
                onClick={handleLogout}
                data-testid="btn-logout"
                className="text-sm text-white/70 hover:text-white transition-colors ml-2"
              >
                Salir
              </button>
            </div>
          )}
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {children}
      </main>

      <footer className="text-center text-xs text-gray-400 py-3 border-t border-gray-200">
        Propuesta base — requiere validación de ingeniero responsable
      </footer>
    </div>
  )
}
