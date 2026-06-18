import { useEffect, useState } from 'react'
import { useRouter } from 'next/router'
import Layout from '@/components/Layout'
import ProtectedRoute from '@/components/ProtectedRoute'
import EstatusBadge from '@/components/master/EstatusBadge'
import NuevoClienteModal from '@/components/master/NuevoClienteModal'
import AccionModal from '@/components/master/AccionModal'
import { getToken, getUser } from '@/lib/auth'
import { apiGet } from '@/lib/api'
import { getDiasRestantes } from '@/lib/master'

export default function MasterDashboard() {
  const router = useRouter()
  const [clientes,  setClientes]  = useState([])
  const [reporte,   setReporte]   = useState(null)
  const [loading,   setLoading]   = useState(true)
  const [error,     setError]     = useState(null)
  const [showNuevo, setShowNuevo] = useState(false)
  const [accion,    setAccion]    = useState(null) // { cliente, tipo }

  useEffect(() => {
    const user = getUser()
    if (user && user.rol !== 'master_admin') {
      router.replace('/dashboard')
      return
    }
    cargar()
  }, [])

  async function cargar() {
    setLoading(true)
    setError(null)
    const token = getToken()
    try {
      const [cs, rp] = await Promise.all([
        apiGet('/master/clientes', token),
        apiGet('/master/reporte', token),
      ])
      setClientes(Array.isArray(cs) ? cs : [])
      setReporte(rp)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  function diasLabel(fecha, estatus) {
    if (estatus === 'suspendido') return null
    const d = getDiasRestantes(fecha)
    if (d < 0)   return <span className="text-xs text-red-600 font-semibold">vencido hace {Math.abs(d)}d</span>
    if (d === 0) return <span className="text-xs text-red-600 font-semibold">vence hoy</span>
    if (d <= 7)  return <span className="text-xs text-red-600 font-semibold">{d}d restantes</span>
    if (d <= 30) return <span className="text-xs text-yellow-700 font-semibold">{d}d restantes</span>
    return <span className="text-xs text-gray-400">{d}d</span>
  }

  const fmt = n => (n ?? 0).toLocaleString('es-MX', { minimumFractionDigits: 2 })

  return (
    <ProtectedRoute>
      <Layout>
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-800">Dashboard Maestro</h1>
            <p className="text-sm text-gray-500 mt-1">Control de clientes y licencias</p>
          </div>
          <button onClick={() => setShowNuevo(true)}
            className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700">
            + Registrar cliente
          </button>
        </div>

        {/* Cards de resumen */}
        {reporte && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            <SummaryCard
              label="Ingreso proyectado"
              value={`$${fmt(reporte.ingreso_proyectado)}`}
              sub="mensual"
              color="blue"
            />
            <SummaryCard
              label="Ingreso real"
              value={`$${fmt(reporte.ingreso_real)}`}
              sub={`${reporte.periodo?.inicio} — ${reporte.periodo?.fin}`}
              color="green"
            />
            <SummaryCard
              label="Clientes activos"
              value={reporte.clientes.activos + reporte.clientes.proximos_vencer}
              sub={reporte.clientes.proximos_vencer > 0 ? `${reporte.clientes.proximos_vencer} próximos a vencer` : 'todos al corriente'}
              color={reporte.clientes.proximos_vencer > 0 ? 'yellow' : 'green'}
            />
            <SummaryCard
              label="Vencidos / suspendidos"
              value={reporte.clientes.vencidos + reporte.clientes.suspendidos}
              sub={`${reporte.clientes.total} clientes totales`}
              color={reporte.clientes.vencidos > 0 ? 'red' : 'gray'}
            />
          </div>
        )}

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-4 mb-4 text-sm">
            {error}
          </div>
        )}

        {/* Tabla de clientes */}
        <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
          {loading ? (
            <div className="p-8 text-center text-gray-400 text-sm">Cargando clientes…</div>
          ) : clientes.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-gray-400 text-sm mb-3">No hay clientes registrados aún.</p>
              <button onClick={() => setShowNuevo(true)}
                className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-blue-700">
                Registra tu primer cliente
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 border-b">
                  <tr>
                    {['Cliente','URL instancia','Lic.','Renta/mes','Total/mes','Vencimiento','Estatus','Acciones'].map(h => (
                      <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {clientes.map(c => (
                    <tr key={c.id} className="hover:bg-gray-50">
                      <td className="px-4 py-3 font-medium text-gray-800">{c.nombre}</td>
                      <td className="px-4 py-3">
                        <a href={c.instancia_url} target="_blank" rel="noreferrer"
                          className="text-blue-600 hover:underline truncate max-w-[180px] block">
                          {c.instancia_url}
                        </a>
                      </td>
                      <td className="px-4 py-3 text-center">{c.licencias}</td>
                      <td className="px-4 py-3">${fmt(c.renta_mensual)}</td>
                      <td className="px-4 py-3 font-semibold">${fmt(c.total_mensual)}</td>
                      <td className="px-4 py-3">
                        <div>{c.fecha_vencimiento}</div>
                        {diasLabel(c.fecha_vencimiento, c.estatus)}
                      </td>
                      <td className="px-4 py-3">
                        <EstatusBadge estatus={c.estatus} />
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1">
                          <AccBtn label="Renovar"  onClick={() => setAccion({ cliente: c, tipo: 'renovar' })} />
                          {c.estatus === 'suspendido'
                            ? <AccBtn label="Reactivar" color="green" onClick={() => setAccion({ cliente: c, tipo: 'reactivar' })} />
                            : <AccBtn label="Suspender" color="red"   onClick={() => setAccion({ cliente: c, tipo: 'suspender' })} />
                          }
                          <AccBtn label="Licencias" onClick={() => setAccion({ cliente: c, tipo: 'licencias' })} />
                          <AccBtn label="Pago +" color="green" onClick={() => setAccion({ cliente: c, tipo: 'pago' })} />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Modales */}
        {showNuevo && (
          <NuevoClienteModal
            token={getToken()}
            onCreado={() => { setShowNuevo(false); cargar() }}
            onClose={() => setShowNuevo(false)}
          />
        )}

        {accion && (
          <AccionModal
            cliente={accion.cliente}
            accion={accion.tipo}
            token={getToken()}
            onDone={() => { setAccion(null); cargar() }}
            onClose={() => setAccion(null)}
          />
        )}
      </Layout>
    </ProtectedRoute>
  )
}

function SummaryCard({ label, value, sub, color }) {
  const colors = {
    blue:   'bg-blue-50   border-blue-200  text-blue-800',
    green:  'bg-green-50  border-green-200 text-green-800',
    yellow: 'bg-yellow-50 border-yellow-200 text-yellow-800',
    red:    'bg-red-50    border-red-200   text-red-800',
    gray:   'bg-gray-50   border-gray-200  text-gray-700',
  }
  return (
    <div className={`border rounded-xl p-4 ${colors[color] ?? colors.gray}`}>
      <p className="text-xs font-semibold uppercase tracking-wide opacity-70 mb-1">{label}</p>
      <p className="text-2xl font-bold">{value}</p>
      {sub && <p className="text-xs mt-1 opacity-60">{sub}</p>}
    </div>
  )
}

function AccBtn({ label, onClick, color = 'blue' }) {
  const cls = {
    blue:  'border-blue-200  text-blue-700  hover:bg-blue-50',
    green: 'border-green-200 text-green-700 hover:bg-green-50',
    red:   'border-red-200   text-red-700   hover:bg-red-50',
  }
  return (
    <button onClick={onClick}
      className={`border text-xs px-2 py-0.5 rounded ${cls[color] ?? cls.blue}`}>
      {label}
    </button>
  )
}
