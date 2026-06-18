import { useEffect, useState } from 'react'
import Layout from '@/components/Layout'
import ProtectedRoute from '@/components/ProtectedRoute'
import { getToken } from '@/lib/auth'
import { apiGet } from '@/lib/api'

const ESTATUS = {
  borrador:   'bg-gray-100 text-gray-600',
  en_proceso: 'bg-blue-100 text-blue-700',
  completado: 'bg-green-100 text-green-700',
}

export default function ProyectosPage() {
  const [proyectos, setProyectos] = useState([])
  const [total, setTotal]         = useState(0)
  const [loading, setLoading]     = useState(true)
  const [error, setError]         = useState('')

  useEffect(() => {
    const token = getToken()
    apiGet('/proyectos', token)
      .then(d => { setProyectos(d.items); setTotal(d.total) })
      .catch(e => setError(e.message))
      .finally(() => setLoading(false))
  }, [])

  return (
    <ProtectedRoute>
      <Layout>
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-800">Proyectos</h1>
            <p className="text-sm text-gray-500 mt-0.5">{total} proyecto{total !== 1 ? 's' : ''}</p>
          </div>
          <a
            href="/proyectos/nuevo"
            className="bg-primario text-white px-4 py-2 rounded-lg text-sm font-medium hover:opacity-90 transition"
          >
            + Nuevo proyecto
          </a>
        </div>

        {loading && <p className="text-sm text-gray-400">Cargando…</p>}
        {error   && <p className="text-sm text-red-600">{error}</p>}

        {!loading && !error && proyectos.length === 0 && (
          <div className="bg-gray-50 border border-gray-200 rounded-xl p-10 text-center">
            <p className="text-gray-500 mb-3">No hay proyectos aún.</p>
            <a href="/proyectos/nuevo" className="text-primario font-medium text-sm hover:underline">
              Crear el primero →
            </a>
          </div>
        )}

        <div className="grid gap-3">
          {proyectos.map(p => (
            <a
              key={p.id}
              href={`/proyecto?id=${p.id}`}
              data-testid="proyecto-row"
              className="bg-white border border-gray-200 rounded-xl p-4 hover:shadow-md hover:border-blue-200 transition-all flex items-center justify-between group"
            >
              <div className="min-w-0">
                <div className="font-semibold text-gray-800 group-hover:text-primario transition truncate">
                  {p.nombre}
                </div>
                <div className="text-sm text-gray-500 mt-0.5 flex gap-3">
                  {p.cliente && <span>{p.cliente}</span>}
                  {p.total_conceptos > 0 && (
                    <span>{p.total_conceptos} concepto{p.total_conceptos !== 1 ? 's' : ''}</span>
                  )}
                  {p.fecha_captura && <span>{new Date(p.fecha_captura).toLocaleDateString('es-MX')}</span>}
                </div>
              </div>
              <div className="flex items-center gap-3 shrink-0 ml-4">
                <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${ESTATUS[p.estatus] || 'bg-gray-100 text-gray-600'}`}>
                  {p.estatus}
                </span>
                <span className="text-gray-400 group-hover:text-primario">›</span>
              </div>
            </a>
          ))}
        </div>
      </Layout>
    </ProtectedRoute>
  )
}
