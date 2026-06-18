export const MAX_PREGUNTAS_POR_MINUTO = 10

/**
 * Construye el bloque de contexto del proyecto que se inyecta en el prompt del chat.
 * Pure function — sin side effects.
 */
export function buildChatContext(proyecto, conceptos, factor) {
  const total     = conceptos.length
  const validados = conceptos.filter(c => c.validado_humano).length
  const pct       = total > 0 ? Math.round((validados / total) * 100) : 0

  const cdTotal = conceptos.reduce((s, c) => s + parseFloat(c.costo_directo || 0), 0)
  const puTotal = factor ? cdTotal * factor : null

  // Top 5 por costo total (CD × cantidad)
  const topConceptos = [...conceptos]
    .filter(c => c.costo_directo)
    .sort((a, b) =>
      parseFloat(b.costo_directo) * parseFloat(b.cantidad) -
      parseFloat(a.costo_directo) * parseFloat(a.cantidad)
    )
    .slice(0, 5)
    .map(c => {
      const total_c = (parseFloat(c.costo_directo) * parseFloat(c.cantidad)).toFixed(2)
      return `  - [${c.clave}] ${c.descripcion}: $${parseFloat(c.costo_directo).toFixed(2)}/${c.unidad} × ${c.cantidad} = $${total_c} total`
    })
    .join('\n')

  return `CONTEXTO DEL PROYECTO:
Nombre: ${proyecto.nombre}
Cliente: ${proyecto.cliente || 'No especificado'}
Total de conceptos: ${total}
Validados: ${validados} (${pct}%)
Costo Directo Total: $${cdTotal.toFixed(2)}
${puTotal !== null
    ? `PU Total (factor ×${factor.toFixed(4)}): $${puTotal.toFixed(2)}`
    : 'Factor de sobrecosto: no configurado'}

Top 5 conceptos por impacto económico (CD × cantidad):
${topConceptos || '  (sin datos)'}`
}

/**
 * Verifica si el usuario puede enviar una pregunta más (rate limit).
 * Cuenta mensajes 'user' en el historial de la sesión enviados en el último minuto.
 */
export function checkRateLimit(historial) {
  const unMinutoAtras = Date.now() - 60 * 1000
  const recientes = historial.filter(m => m.role === 'user' && m.ts > unMinutoAtras)
  return recientes.length < MAX_PREGUNTAS_POR_MINUTO
}
