import { useState, useEffect } from 'react'

const FIELDS = {
  material: [
    { key: 'nombre',      label: 'Nombre *',          type: 'text',   required: true },
    { key: 'unidad',      label: 'Unidad *',          type: 'text',   required: true },
    { key: 'precio',      label: 'Precio *',          type: 'number', required: true, min: 0.01, testid: 'input-precio' },
    { key: 'desperdicio', label: 'Desperdicio (%)',    type: 'number', required: false },
    { key: 'categoria',   label: 'Categoría',         type: 'text',   required: false },
    { key: 'proveedor',   label: 'Proveedor',         type: 'text',   required: false },
  ],
  mano_obra: [
    { key: 'nombre',             label: 'Nombre *',                    type: 'text',   required: true },
    { key: 'cuadrilla',          label: 'Cuadrilla',                   type: 'text',   required: false },
    { key: 'rendimiento_diario', label: 'Rendimiento diario',          type: 'number', required: false },
    { key: 'salario_real',       label: 'Salario real integrado ($)',  type: 'number', required: false },
    { key: 'fsr',                label: 'FSR',                         type: 'number', required: false },
  ],
  maquinaria: [
    { key: 'nombre',              label: 'Nombre *',           type: 'text',   required: true },
    { key: 'costo_horario',       label: 'Costo horario ($)',  type: 'number', required: false },
    { key: 'rendimiento_horario', label: 'Rendimiento/hora',  type: 'number', required: false },
  ],
}

export default function InsumoModal({ tipo, insumo, onSave, onClose }) {
  const [form,   setForm]   = useState({})
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    setForm(insumo ? { ...insumo } : {})
    setErrors({})
  }, [insumo])

  const fields = FIELDS[tipo] || []

  function validate() {
    const errs = {}
    fields.forEach(({ key, label, required, min }) => {
      if (required && !form[key]?.toString().trim()) {
        errs[key] = `${label.replace(' *', '')} es requerido`
      }
      if (key === 'precio' && parseFloat(form[key] || 0) <= 0) {
        errs[key] = 'El precio debe ser mayor a 0'
      }
    })
    return errs
  }

  async function handleSubmit(e) {
    e.preventDefault()
    const errs = validate()
    if (Object.keys(errs).length) {
      setErrors(errs)
      return
    }
    setSaving(true)
    try {
      await onSave(form)
      onClose()
    } catch (err) {
      setErrors({ _global: err.message })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-md mx-4 p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-gray-800">
            {insumo ? 'Editar' : 'Agregar'} {tipo === 'mano_obra' ? 'Mano de obra' : tipo === 'maquinaria' ? 'Maquinaria' : 'Material'}
          </h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 text-xl leading-none"
          >
            ×
          </button>
        </div>

        {errors._global && (
          <div className="mb-3 text-sm text-red-600 bg-red-50 border border-red-200 rounded p-2">
            {errors._global}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          {fields.map(({ key, label, type, testid }) => (
            <div key={key}>
              <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
              <input
                type={type}
                step={type === 'number' ? 'any' : undefined}
                value={form[key] ?? ''}
                onChange={e => setForm(prev => ({ ...prev, [key]: e.target.value }))}
                data-testid={testid || `input-${key}`}
                className={`w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                  errors[key] ? 'border-red-400' : 'border-gray-300'
                }`}
              />
              {errors[key] && (
                <p className="mt-1 text-xs text-red-600" data-testid={`error-${key}`}>
                  {errors[key]}
                </p>
              )}
            </div>
          ))}

          <div className="flex gap-3 pt-2">
            <button
              type="submit"
              disabled={saving}
              data-testid="btn-guardar"
              className="flex-1 bg-primario hover:bg-primario-dark text-white py-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-60"
            >
              {saving ? 'Guardando...' : 'Guardar'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex-1 border border-gray-300 text-gray-600 py-2 rounded-lg text-sm font-medium hover:bg-gray-50 transition-colors"
            >
              Cancelar
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
