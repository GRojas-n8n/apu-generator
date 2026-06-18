import { useState } from 'react'

const COLS = {
  material: [
    { key: 'nombre',      label: 'Nombre' },
    { key: 'unidad',      label: 'Unidad' },
    { key: 'precio',      label: 'Precio',      format: v => `$${parseFloat(v || 0).toFixed(2)}` },
    { key: 'desperdicio', label: 'Desperdicio', format: v => `${v ?? 5}%` },
    { key: 'categoria',   label: 'Categoría' },
    { key: 'proveedor',   label: 'Proveedor' },
  ],
  mano_obra: [
    { key: 'nombre',             label: 'Nombre' },
    { key: 'cuadrilla',          label: 'Cuadrilla' },
    { key: 'rendimiento_diario', label: 'Rend./día' },
    { key: 'salario_real',       label: 'Salario real', format: v => v ? `$${parseFloat(v).toFixed(2)}` : '—' },
    { key: 'fsr',                label: 'FSR' },
  ],
  maquinaria: [
    { key: 'nombre',              label: 'Nombre' },
    { key: 'costo_horario',       label: 'Costo/hora', format: v => v ? `$${parseFloat(v).toFixed(2)}` : '—' },
    { key: 'rendimiento_horario', label: 'Rend./hora' },
  ],
}

export default function InsumoTable({ tipo, items, loading, onEdit, onDelete }) {
  const [confirmId, setConfirmId] = useState(null)
  const cols = COLS[tipo] || []

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <div className="w-8 h-8 border-4 border-gray-200 border-t-blue-500 rounded-full animate-spin" />
      </div>
    )
  }

  if (!items || items.length === 0) {
    return (
      <div className="text-center py-16 text-gray-400">
        <p className="text-lg mb-2">Sin registros</p>
        <p className="text-sm">Agrega el primer elemento con el botón de arriba.</p>
      </div>
    )
  }

  function handleDelete(id) {
    if (confirmId === id) {
      onDelete(id)
      setConfirmId(null)
    } else {
      setConfirmId(id)
      setTimeout(() => setConfirmId(null), 3000)
    }
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-gray-200">
      <table className="min-w-full text-sm divide-y divide-gray-100">
        <thead className="bg-gray-50">
          <tr>
            {cols.map(c => (
              <th key={c.key} className="px-4 py-3 text-left font-medium text-gray-500 uppercase text-xs tracking-wide">
                {c.label}
              </th>
            ))}
            <th className="px-4 py-3 text-right font-medium text-gray-500 uppercase text-xs tracking-wide">
              Acciones
            </th>
          </tr>
        </thead>
        <tbody className="bg-white divide-y divide-gray-50">
          {items.map(item => (
            <tr key={item.id} className="hover:bg-gray-50 transition-colors" data-testid={`${tipo}-row`}>
              {cols.map(c => (
                <td key={c.key} className="px-4 py-3 text-gray-700">
                  {c.format ? c.format(item[c.key]) : (item[c.key] || '—')}
                </td>
              ))}
              <td className="px-4 py-3 text-right space-x-2">
                <button
                  onClick={() => onEdit(item)}
                  className="text-blue-600 hover:text-blue-800 text-xs font-medium"
                >
                  Editar
                </button>
                <button
                  onClick={() => handleDelete(item.id)}
                  className={`text-xs font-medium transition-colors ${
                    confirmId === item.id
                      ? 'text-white bg-red-500 px-2 py-0.5 rounded'
                      : 'text-red-400 hover:text-red-600'
                  }`}
                >
                  {confirmId === item.id ? '¿Confirmar?' : 'Eliminar'}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
