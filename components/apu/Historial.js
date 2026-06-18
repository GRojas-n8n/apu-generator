import { useState, useEffect } from 'react'
import { filterActividad, formatAccion, getAccionTypes } from '@/lib/actividad'

const API = process.env.NEXT_PUBLIC_API_URL

const fmtFecha = (iso) =>
  new Date(iso).toLocaleString('es-MX', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  })

const ACCION_BADGE = {
  ia_genero:      'bg-blue-100 text-blue-700',
  usuario_valido: 'bg-green-100 text-green-700',
  usuario_edito:  'bg-amber-100 text-amber-700',
}

export default function Historial({ proyectoId, token }) {
  const [logs,       setLogs]       = useState([])
  const [loading,    setLoading]    = useState(false)
  const [error,      setError]      = useState('')
  const [open,       setOpen]       = useState(false)

  // Filtros
  const [filAccion,  setFilAccion]  = useState('')
  const [filDesde,   setFilDesde]   = useState('')
  const [filHasta,   setFilHasta]   = useState('')

  useEffect(() => {
    if (!open || !proyectoId) return
    setLoading(true)
    setError('')
    fetch(`${API}/actividad?proyecto_id=${proyectoId}&limit=100`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(r => r.json())
      .then(data => setLogs(Array.isArray(data.items) ? data.items : []))
      .catch(e => setError(e.message))
      .finally(() => setLoading(false))
  }, [open, proyectoId])

  const filtrados = filterActividad(logs, {
    accion:     filAccion || undefined,
    fechaDesde: filDesde  || undefined,
    fechaHasta: filHasta  || undefined,
  })

  return (
    <div className="mt-6 border border-gray-200 rounded-xl overflow-hidden">
      {/* Toggle header */}
      <button
        onClick={() => setOpen(v => !v)}
        className="w-full flex items-center justify-between px-4 py-3 bg-gray-50 hover:bg-gray-100 transition text-left"
      >
        <span className="text-sm font-medium text-gray-700">Historial de actividad</span>
        <span className="text-gray-400 text-xs">{open ? '▲' : '▼'}</span>
      </button>

      {open && (
        <div className="p-4">
          {/* Filtros */}
          <div className="flex flex-wrap gap-2 mb-4">
            <select
              value={filAccion}
              onChange={e => setFilAccion(e.target.value)}
              className="text-xs border border-gray-200 rounded-lg px-2 py-1.5 text-gray-600 bg-white"
            >
              <option value="">Todas las acciones</option>
              {getAccionTypes().map(t => (
                <option key={t.value} value={t.value}>{t.label}</option>
              ))}
            </select>

            <input
              type="date"
              value={filDesde}
              onChange={e => setFilDesde(e.target.value)}
              className="text-xs border border-gray-200 rounded-lg px-2 py-1.5 text-gray-600"
              placeholder="Desde"
            />
            <input
              type="date"
              value={filHasta}
              onChange={e => setFilHasta(e.target.value)}
              className="text-xs border border-gray-200 rounded-lg px-2 py-1.5 text-gray-600"
              placeholder="Hasta"
            />

            {(filAccion || filDesde || filHasta) && (
              <button
                onClick={() => { setFilAccion(''); setFilDesde(''); setFilHasta('') }}
                className="text-xs text-gray-400 hover:text-gray-600 px-2"
              >
                Limpiar filtros
              </button>
            )}
          </div>

          {/* Estados */}
          {loading && (
            <p className="text-sm text-gray-400 text-center py-6">Cargando historial…</p>
          )}
          {error && (
            <p className="text-sm text-red-500 text-center py-4">{error}</p>
          )}

          {!loading && !error && filtrados.length === 0 && (
            <div className="text-center py-8">
              <p className="text-sm text-gray-400">
                {logs.length === 0
                  ? 'No hay registros aún.'
                  : 'Sin resultados con los filtros aplicados — prueba ajustando el rango de fechas o tipo de acción.'}
              </p>
            </div>
          )}

          {/* Lista de eventos */}
          {!loading && filtrados.length > 0 && (
            <div className="space-y-2">
              {filtrados.map(log => (
                <div key={log.id} className="flex items-start gap-3 text-sm">
                  <span className="text-xs text-gray-400 shrink-0 pt-0.5 w-32">
                    {fmtFecha(log.created_at)}
                  </span>
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium shrink-0 ${ACCION_BADGE[log.accion] ?? 'bg-gray-100 text-gray-600'}`}>
                    {formatAccion(log.accion)}
                  </span>
                  <span className="text-gray-600 text-xs">
                    {log.usuario_nombre && (
                      <span className="font-medium text-gray-700">{log.usuario_nombre} — </span>
                    )}
                    {log.detalle}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
