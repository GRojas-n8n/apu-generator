import { useState } from 'react'

const TIPO_LABEL = { material: 'Material', mano_obra: 'Mano de obra', maquinaria: 'Maquinaria' }

export default function DetalleRow({ row, onChange, onDelete }) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState({ ...row })

  const subtotal = draft.cantidad * draft.precio_unitario * (1 + (draft.desperdicio ?? 0) / 100)

  function saveEdits() {
    onChange({ ...draft })
    setEditing(false)
  }

  function cancelEdits() {
    setDraft({ ...row })
    setEditing(false)
  }

  function field(key, type = 'text', step = 'any') {
    return (
      <input
        type={type}
        step={step}
        value={draft[key] ?? ''}
        onChange={e => setDraft(prev => ({
          ...prev,
          [key]: type === 'number' ? parseFloat(e.target.value) || 0 : e.target.value,
        }))}
        className="border border-blue-300 rounded px-2 py-0.5 text-sm w-full focus:outline-none focus:ring-1 focus:ring-blue-400"
      />
    )
  }

  if (editing) {
    return (
      <tr className="bg-blue-50">
        <td className="px-3 py-2">
          <span className="text-xs text-blue-600 font-medium">{TIPO_LABEL[row.tipo]}</span>
          {field('nombre')}
        </td>
        <td className="px-3 py-2">{field('unidad')}</td>
        <td className="px-3 py-2">{field('cantidad', 'number', '0.0001')}</td>
        <td className="px-3 py-2">{field('precio_unitario', 'number', '0.01')}</td>
        {row.tipo === 'material' && <td className="px-3 py-2">{field('desperdicio', 'number', '0.1')}</td>}
        {row.tipo !== 'material' && <td className="px-3 py-2 text-gray-400 text-xs">—</td>}
        <td className="px-3 py-2 text-right font-mono text-sm">
          ${subtotal.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
        </td>
        <td className="px-3 py-2">
          <div className="flex gap-1">
            <button onClick={saveEdits} className="text-xs bg-blue-600 text-white px-2 py-0.5 rounded hover:bg-blue-700">OK</button>
            <button onClick={cancelEdits} className="text-xs text-gray-500 px-2 py-0.5 rounded hover:bg-gray-100">✕</button>
          </div>
        </td>
      </tr>
    )
  }

  return (
    <tr className="hover:bg-gray-50 group">
      <td className="px-3 py-2">
        <div className="text-xs text-gray-400">{TIPO_LABEL[row.tipo]}</div>
        <div className="text-sm text-gray-800">{row.nombre}</div>
      </td>
      <td className="px-3 py-2 text-sm text-gray-600">{row.unidad}</td>
      <td className="px-3 py-2 text-sm font-mono text-right">
        {parseFloat(row.cantidad).toLocaleString('es-MX', { minimumFractionDigits: 4, maximumFractionDigits: 4 })}
      </td>
      <td className="px-3 py-2 text-sm font-mono text-right">
        ${parseFloat(row.precio_unitario).toLocaleString('es-MX', { minimumFractionDigits: 2 })}
      </td>
      <td className="px-3 py-2 text-sm text-center text-gray-600">
        {row.tipo === 'material' ? `${row.desperdicio ?? 0}%` : '—'}
      </td>
      <td className="px-3 py-2 text-sm font-mono text-right font-medium">
        ${subtotal.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
      </td>
      <td className="px-3 py-2">
        <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition">
          <button onClick={() => setEditing(true)} className="text-xs text-blue-600 hover:underline">Editar</button>
          <button onClick={onDelete} className="text-xs text-red-500 hover:underline">✕</button>
        </div>
      </td>
    </tr>
  )
}
