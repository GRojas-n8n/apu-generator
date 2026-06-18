const ACCIONES = [
  { value: 'ia_genero',     label: 'IA generó APU'     },
  { value: 'usuario_valido', label: 'Concepto validado' },
  { value: 'usuario_edito',  label: 'Detalle editado'   },
]

export function getAccionTypes() {
  return ACCIONES
}

export function formatAccion(accion) {
  return ACCIONES.find(a => a.value === accion)?.label ?? accion
}

/**
 * Filtra el log de actividad en el cliente.
 * Todos los filtros son opcionales y se combinan con AND.
 */
export function filterActividad(logs, { fechaDesde, fechaHasta, usuarioId, accion } = {}) {
  return logs.filter(log => {
    const ts = new Date(log.created_at)

    if (fechaDesde && ts < new Date(fechaDesde + 'T00:00:00Z')) return false
    if (fechaHasta && ts > new Date(fechaHasta + 'T23:59:59Z')) return false
    if (usuarioId  && log.usuario_id !== usuarioId)              return false
    if (accion     && log.accion     !== accion)                 return false

    return true
  })
}
