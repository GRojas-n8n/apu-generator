const CLASES = {
  activo:         'bg-green-100 text-green-800',
  proximo_vencer: 'bg-yellow-100 text-yellow-800',
  vencido:        'bg-red-100 text-red-800',
  suspendido:     'bg-gray-200 text-gray-600',
}

const LABELS = {
  activo:         '🟢 Activo',
  proximo_vencer: '🟡 Próximo a vencer',
  vencido:        '🔴 Vencido',
  suspendido:     '⚫ Suspendido',
}

export default function EstatusBadge({ estatus }) {
  return (
    <span className={`inline-block text-xs font-semibold px-2 py-0.5 rounded-full ${CLASES[estatus] ?? 'bg-gray-100 text-gray-700'}`}>
      {LABELS[estatus] ?? estatus}
    </span>
  )
}
