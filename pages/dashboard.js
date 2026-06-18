import { useEffect, useState } from 'react'
import Layout from '@/components/Layout'
import ProtectedRoute from '@/components/ProtectedRoute'
import { getUser, getToken } from '@/lib/auth'
import { apiGet } from '@/lib/api'

export default function DashboardPage() {
  const [user,      setUser]      = useState(null)
  const [stats,     setStats]     = useState({ proyectos: '—', catalogo: '—' })
  const [loadStats, setLoadStats] = useState(true)

  useEffect(() => {
    setUser(getUser())
    const token = getToken()

    Promise.all([
      apiGet('/proyectos?limit=1', token),
      apiGet('/insumos/materiales?limit=1', token),
    ])
      .then(([proy, mat]) => {
        setStats({
          proyectos: proy.total ?? '—',
          catalogo:  mat.total  ?? '—',
        })
      })
      .catch(() => {})
      .finally(() => setLoadStats(false))
  }, [])

  const cards = [
    { label: 'Proyectos', value: stats.proyectos, href: '/proyectos', desc: 'Ver todos los proyectos' },
    { label: 'Catálogo',  value: stats.catalogo,  href: '/catalogo',  desc: 'Materiales, MO y Maquinaria' },
  ]

  return (
    <ProtectedRoute>
      <Layout>
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-gray-800">
            Bienvenido{user ? `, ${user.nombre}` : ''}
          </h1>
          <p className="text-gray-500 text-sm mt-1">
            Panel de control — APU Generator
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {cards.map(card => (
            <a
              key={card.href}
              href={card.href}
              className="bg-white rounded-xl border border-gray-200 p-5 hover:shadow-md hover:border-blue-300 transition-all group"
            >
              <div className={`text-3xl font-bold text-primario mb-1 group-hover:scale-105 transition-transform ${loadStats ? 'opacity-40' : ''}`}>
                {card.value}
              </div>
              <div className="font-semibold text-gray-700">{card.label}</div>
              <div className="text-sm text-gray-400 mt-0.5">{card.desc}</div>
            </a>
          ))}
        </div>
      </Layout>
    </ProtectedRoute>
  )
}
