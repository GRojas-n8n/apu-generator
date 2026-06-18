export function calcSubtotalItems(items) {
  return items.reduce((acc, item) => {
    const desp = item.desperdicio ?? 0
    return acc + item.cantidad * item.precio_unitario * (1 + desp / 100)
  }, 0)
}

export function calcCostDirecto(detalle, herramientaPct = 3) {
  const mat  = detalle.filter(d => d.tipo === 'material')
  const mo   = detalle.filter(d => d.tipo === 'mano_obra')
  const maq  = detalle.filter(d => d.tipo === 'maquinaria')
  const sm   = calcSubtotalItems(mat)
  const smo  = calcSubtotalItems(mo)
  const smaq = calcSubtotalItems(maq)
  const sh   = smo * herramientaPct / 100
  return { sm, smo, smaq, sh, total: sm + smo + smaq + sh }
}

export function calcFactorSobrecosto(indirectos = 0, financiamiento = 0, utilidad = 0, cargos = 0) {
  return (
    (1 + indirectos / 100) *
    (1 + financiamiento / 100) *
    (1 + utilidad / 100) *
    (1 + cargos / 100)
  )
}

export function calcPrecioUnitario(costoDirecto, factor) {
  return costoDirecto * factor
}

const COL_PATTERNS = {
  clave:       /^(clave|cve|n[uú]mero|num|code|#)$/i,
  descripcion: /^(descripci[oó]n|concepto|nombre|description)$/i,
  unidad:      /^(unidad|und|u\/m|unit)$/i,
  cantidad:    /^(cantidad|cant|qty|quantity|vol|volumen)$/i,
}

export function detectExcelCols(headers) {
  const map = {}
  headers.forEach((h, i) => {
    const clean = String(h ?? '').trim()
    for (const [field, pattern] of Object.entries(COL_PATTERNS)) {
      if (pattern.test(clean) && !(field in map)) {
        map[field] = i
      }
    }
  })
  return map
}

/**
 * Calcula métricas de resumen del proyecto a partir de la lista de conceptos.
 * Pure function — sin side effects.
 */
export function calcResumenProyecto(conceptos, factor) {
  const total     = conceptos.length
  const validados = conceptos.filter(c => c.validado_humano).length
  const generados = conceptos.filter(c => c.generado_ia).length

  const cdTotal = conceptos
    .filter(c => c.generado_ia && c.costo_directo)
    .reduce((acc, c) => acc + parseFloat(c.costo_directo), 0)

  const puTotal = factor
    ? conceptos
        .filter(c => c.generado_ia && c.costo_directo)
        .reduce((acc, c) => acc + parseFloat(c.costo_directo) * factor * parseFloat(c.cantidad), 0)
    : null

  return {
    total,
    validados,
    generados,
    cdTotal,
    puTotal,
    pctValidados: total > 0 ? (validados / total) * 100 : 0,
  }
}

export function normalizeConceptos(dataRows, colMap) {
  return dataRows
    .map((row, idx) => {
      const rawClave = colMap.clave !== undefined ? row[colMap.clave] : null
      const rawDesc  = colMap.descripcion !== undefined ? row[colMap.descripcion] : null
      const rawUnit  = colMap.unidad !== undefined ? row[colMap.unidad] : null
      const rawCant  = colMap.cantidad !== undefined ? row[colMap.cantidad] : null
      return {
        clave:       String(rawClave ?? `C-${idx + 1}`).trim() || `C-${idx + 1}`,
        descripcion: String(rawDesc ?? '').trim(),
        unidad:      String(rawUnit ?? 'PZA').trim().toUpperCase(),
        cantidad:    parseFloat(rawCant) || 0,
      }
    })
    .filter(c => c.descripcion !== '')
}
