import { useState, useEffect } from 'react'
import { calcFactorSobrecosto } from '@/lib/apu'
import { apiGet, apiPost } from '@/lib/api'

export default function SobrecostoPanel({ proyectoId, token, onFactorChange }) {
  const [form, setForm] = useState({ indirectos: '', financiamiento: '', utilidad: '', cargos: '' })
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError]  = useState('')

  const filled = Object.values(form).every(v => v !== '')
  const factor = filled
    ? calcFactorSobrecosto(
        parseFloat(form.indirectos) || 0,
        parseFloat(form.financiamiento) || 0,
        parseFloat(form.utilidad) || 0,
        parseFloat(form.cargos) || 0,
      )
    : null

  useEffect(() => {
    if (!proyectoId || !token) return
    apiGet(`/proyectos/sobrecosto?proyecto_id=${proyectoId}`, token)
      .then(d => {
        if (d.indirectos || d.financiamiento || d.utilidad || d.cargos) {
          setForm({
            indirectos:     String(d.indirectos     ?? ''),
            financiamiento: String(d.financiamiento ?? ''),
            utilidad:       String(d.utilidad       ?? ''),
            cargos:         String(d.cargos         ?? ''),
          })
        }
      })
      .catch(() => {})
  }, [proyectoId, token])

  async function handleSave() {
    if (!filled) return
    setSaving(true)
    setError('')
    try {
      const data = await apiPost('/proyectos/sobrecosto', {
        proyecto_id:    proyectoId,
        indirectos:     parseFloat(form.indirectos)     || 0,
        financiamiento: parseFloat(form.financiamiento) || 0,
        utilidad:       parseFloat(form.utilidad)       || 0,
        cargos:         parseFloat(form.cargos)         || 0,
      }, token)
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
      if (onFactorChange) onFactorChange(data.factor_combinado)
    } catch (e) {
      setError(e.message)
    } finally {
      setSaving(false)
    }
  }

  function f(key, label) {
    return (
      <div>
        <label className="block text-xs text-gray-500 mb-0.5">{label}</label>
        <div className="flex items-center gap-1">
          <input
            type="number"
            step="0.1"
            min="0"
            value={form[key]}
            onChange={e => setForm(prev => ({ ...prev, [key]: e.target.value }))}
            placeholder="0"
            className="border border-gray-300 rounded px-2 py-1 text-sm w-20 text-right focus:outline-none focus:border-blue-400"
          />
          <span className="text-xs text-gray-400">%</span>
        </div>
      </div>
    )
  }

  return (
    <div className="bg-white border border-gray-200 rounded-xl p-4 mb-6">
      <h3 className="text-sm font-semibold text-gray-700 mb-3">Factor de sobrecosto</h3>
      <div className="flex flex-wrap gap-4 items-end">
        {f('indirectos',     'Indirectos')}
        {f('financiamiento', 'Financiamiento')}
        {f('utilidad',       'Utilidad')}
        {f('cargos',         'Cargos')}

        <div>
          <div className="text-xs text-gray-500 mb-0.5">Factor combinado</div>
          <div className={`font-mono font-bold text-sm px-3 py-1 rounded ${factor && factor > 2 ? 'bg-red-100 text-red-700' : 'bg-gray-100 text-gray-700'}`}>
            {factor ? factor.toFixed(4) : '—'}
          </div>
        </div>

        <button
          onClick={handleSave}
          disabled={!filled || saving}
          className="bg-primario text-white text-sm px-4 py-1.5 rounded-lg hover:opacity-90 disabled:opacity-50 transition"
        >
          {saving ? 'Guardando…' : saved ? 'Guardado ✓' : 'Aplicar'}
        </button>
      </div>

      {factor && factor > 2 && (
        <p className="text-xs text-red-600 mt-2">
          El precio unitario duplica el costo directo — verifique los porcentajes.
        </p>
      )}
      {error && <p className="text-xs text-red-600 mt-2">{error}</p>}
    </div>
  )
}
