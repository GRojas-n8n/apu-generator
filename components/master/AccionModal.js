import { useState } from 'react'
import { apiPut, apiPost } from '@/lib/api'

// accion: 'renovar' | 'suspender' | 'reactivar' | 'licencias' | 'pago'
export default function AccionModal({ cliente, accion, token, onDone, onClose }) {
  const [valor,   setValor]   = useState(
    accion === 'licencias' ? String(cliente.licencias) : ''
  )
  const [saving,  setSaving]  = useState(false)
  const [error,   setError]   = useState(null)

  const titulo = {
    renovar:   'Renovar licencia',
    suspender: 'Suspender cliente',
    reactivar: 'Reactivar cliente',
    licencias: 'Cambiar número de licencias',
    pago:      'Registrar pago',
  }[accion] ?? accion

  async function handleConfirm() {
    setSaving(true)
    setError(null)
    try {
      if (accion === 'pago') {
        if (!valor || isNaN(+valor) || +valor <= 0) {
          setError('Ingresa un monto válido')
          setSaving(false)
          return
        }
        await apiPost('/master/pagos', {
          cliente_id: cliente.id,
          monto: +valor,
          concepto: `Pago registrado manualmente`,
          fecha_pago: new Date().toISOString().slice(0, 10),
        }, token)
      } else if (accion === 'renovar') {
        if (!valor) { setError('Ingresa la nueva fecha de vencimiento'); setSaving(false); return }
        await apiPut(`/master/cliente?id=${cliente.id}`, { accion: 'renovar', fecha_vencimiento: valor }, token)
      } else if (accion === 'licencias') {
        if (!valor || +valor < 1) { setError('Mínimo 1 licencia'); setSaving(false); return }
        await apiPut(`/master/cliente?id=${cliente.id}`, { accion: 'licencias', licencias: +valor }, token)
      } else {
        await apiPut(`/master/cliente?id=${cliente.id}`, { accion }, token)
      }
      onDone()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl shadow-xl p-6 w-full max-w-sm">
        <h2 className="text-lg font-bold mb-1">{titulo}</h2>
        <p className="text-sm text-gray-500 mb-4">{cliente.nombre}</p>

        {accion === 'suspender' && (
          <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg p-3 mb-4">
            ⚠️ Esto bloqueará el acceso al sistema del cliente de forma inmediata.
          </p>
        )}

        {accion === 'reactivar' && (
          <p className="text-sm text-green-700 bg-green-50 border border-green-200 rounded-lg p-3 mb-4">
            El cliente recuperará el acceso en su próxima verificación (login o cron 24h).
          </p>
        )}

        {accion === 'renovar' && (
          <div className="mb-4">
            <label className="text-sm font-medium text-gray-700">Nueva fecha de vencimiento</label>
            <input type="date" value={valor} onChange={e => setValor(e.target.value)}
              className="mt-1 w-full border rounded-lg px-3 py-2 text-sm" />
          </div>
        )}

        {accion === 'licencias' && (
          <div className="mb-4">
            <label className="text-sm font-medium text-gray-700">
              Número de licencias (actual: {cliente.licencias})
            </label>
            <input type="number" min="1" value={valor} onChange={e => setValor(e.target.value)}
              className="mt-1 w-full border rounded-lg px-3 py-2 text-sm" />
          </div>
        )}

        {accion === 'pago' && (
          <div className="mb-4">
            <label className="text-sm font-medium text-gray-700">Monto recibido ($)</label>
            <input type="number" min="0.01" step="0.01" value={valor} onChange={e => setValor(e.target.value)}
              className="mt-1 w-full border rounded-lg px-3 py-2 text-sm"
              placeholder={`Ej: ${cliente.total_mensual?.toLocaleString('es-MX') ?? ''}`} />
          </div>
        )}

        {error && <p className="text-sm text-red-600 mb-3">{error}</p>}

        <div className="flex gap-2">
          <button type="button" onClick={onClose}
            className="flex-1 border border-gray-300 text-gray-700 py-2 rounded-lg text-sm hover:bg-gray-50">
            Cancelar
          </button>
          <button onClick={handleConfirm} disabled={saving}
            className={`flex-1 py-2 rounded-lg text-sm text-white disabled:opacity-50
              ${accion === 'suspender' ? 'bg-red-600 hover:bg-red-700' : 'bg-blue-600 hover:bg-blue-700'}`}>
            {saving ? 'Guardando…' : 'Confirmar'}
          </button>
        </div>
      </div>
    </div>
  )
}
