import { useState } from 'react'
import { apiPost } from '@/lib/api'

const EMPTY = {
  nombre: '', instancia_url: '', licencias: 1,
  renta_mensual: '', costo_licencia: 0,
  fecha_inicio: '', fecha_vencimiento: '',
}

export default function NuevoClienteModal({ token, onCreado, onClose }) {
  const [form,    setForm]    = useState(EMPTY)
  const [saving,  setSaving]  = useState(false)
  const [error,   setError]   = useState(null)
  const [tokenGe, setTokenGe] = useState(null) // token generado al crear

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))

  async function handleSubmit(e) {
    e.preventDefault()
    setSaving(true)
    setError(null)
    try {
      const res = await apiPost('/master/clientes', form, token)
      setTokenGe(res.token_licencia)
      onCreado()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  if (tokenGe) {
    return (
      <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
        <div className="bg-white rounded-xl shadow-xl p-6 w-full max-w-md">
          <h2 className="text-lg font-bold mb-3 text-green-700">✅ Cliente creado</h2>
          <p className="text-sm text-gray-600 mb-2">
            Copia este token y colócalo en <code className="bg-gray-100 px-1 rounded">api/lib/licencia.php</code> de la instalación del cliente:
          </p>
          <div className="bg-gray-900 text-green-400 text-xs font-mono p-3 rounded break-all select-all mb-4">
            {tokenGe}
          </div>
          <p className="text-xs text-red-600 font-semibold mb-4">
            ⚠️ Este token no se volverá a mostrar.
          </p>
          <button onClick={onClose} className="w-full bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700">
            Cerrar
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl shadow-xl p-6 w-full max-w-lg overflow-y-auto max-h-[90vh]">
        <h2 className="text-lg font-bold mb-4">Registrar nuevo cliente</h2>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="text-sm font-medium text-gray-700">Nombre / empresa</label>
            <input value={form.nombre} onChange={e => set('nombre', e.target.value)} required
              className="mt-1 w-full border rounded-lg px-3 py-2 text-sm" placeholder="Constructora XYZ" />
          </div>
          <div>
            <label className="text-sm font-medium text-gray-700">URL instancia</label>
            <input value={form.instancia_url} onChange={e => set('instancia_url', e.target.value)} required
              className="mt-1 w-full border rounded-lg px-3 py-2 text-sm" placeholder="https://cliente.apugenerator.com" />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="text-sm font-medium text-gray-700">Licencias</label>
              <input type="number" min="1" value={form.licencias} onChange={e => set('licencias', e.target.value)} required
                className="mt-1 w-full border rounded-lg px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700">Renta base ($)</label>
              <input type="number" min="0" step="0.01" value={form.renta_mensual} onChange={e => set('renta_mensual', e.target.value)} required
                className="mt-1 w-full border rounded-lg px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700">$/licencia</label>
              <input type="number" min="0" step="0.01" value={form.costo_licencia} onChange={e => set('costo_licencia', e.target.value)}
                className="mt-1 w-full border rounded-lg px-3 py-2 text-sm" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-sm font-medium text-gray-700">Fecha inicio</label>
              <input type="date" value={form.fecha_inicio} onChange={e => set('fecha_inicio', e.target.value)} required
                className="mt-1 w-full border rounded-lg px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700">Fecha vencimiento</label>
              <input type="date" value={form.fecha_vencimiento} onChange={e => set('fecha_vencimiento', e.target.value)} required
                className="mt-1 w-full border rounded-lg px-3 py-2 text-sm" />
            </div>
          </div>

          {form.renta_mensual && (
            <p className="text-sm text-blue-700 font-medium">
              Total mensual: ${(+form.renta_mensual + +form.licencias * +form.costo_licencia).toLocaleString('es-MX')}
            </p>
          )}

          {error && <p className="text-sm text-red-600">{error}</p>}

          <div className="flex gap-2 pt-2">
            <button type="button" onClick={onClose}
              className="flex-1 border border-gray-300 text-gray-700 py-2 rounded-lg text-sm hover:bg-gray-50">
              Cancelar
            </button>
            <button type="submit" disabled={saving}
              className="flex-1 bg-blue-600 text-white py-2 rounded-lg text-sm hover:bg-blue-700 disabled:opacity-50">
              {saving ? 'Guardando…' : 'Registrar cliente'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
