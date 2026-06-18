// ─── Funciones puras de transformación de datos ───────────────────────────────

/**
 * Construye filas para el XLSX a partir de los conceptos de alto nivel.
 * Solo incluye conceptos con generado_ia=1.
 */
export function buildXlsxRows(conceptos, factor) {
  return conceptos
    .filter(c => c.generado_ia)
    .map(c => {
      const cd    = c.costo_directo ? parseFloat(c.costo_directo) : null
      const pu    = cd !== null && factor ? parseFloat((cd * factor).toFixed(2)) : null
      const total = pu !== null ? parseFloat((pu * parseFloat(c.cantidad)).toFixed(2)) : null
      return {
        Clave:       c.clave,
        Descripcion: c.descripcion,
        Unidad:      c.unidad,
        Cantidad:    parseFloat(c.cantidad),
        CD:          cd,
        PU:          pu,
        Total:       total,
        Validado:    c.validado_humano ? 'Sí' : 'No',
      }
    })
}

/**
 * Genera el string CSV en formato Opus/Neodata.
 * Solo incluye conceptos que tienen detalle en detalleMap.
 * detalleMap: { [concepto_id]: [{tipo, nombre, cantidad, precio_unitario, desperdicio}] }
 */
export function buildCsvString(conceptos, detalleMap, factor) {
  const header = 'CLAVE,DESCRIPCION,UNIDAD,CANTIDAD,MATERIALES,MO,MAQ,CD,PU'

  const rows = conceptos
    .filter(c => c.generado_ia && detalleMap[c.id])
    .map(c => {
      const detalle = detalleMap[c.id] ?? []
      const sm  = sumTipo(detalle, 'material')
      const smo = sumTipo(detalle, 'mano_obra')
      const smaq= sumTipo(detalle, 'maquinaria')
      const cd  = c.costo_directo ? parseFloat(c.costo_directo) : parseFloat((sm + smo + smaq).toFixed(2))
      const pu  = factor ? parseFloat((cd * factor).toFixed(2)) : null

      return [
        csvField(c.clave),
        csvField(c.descripcion),
        csvField(c.unidad),
        parseFloat(c.cantidad),
        sm.toFixed(4),
        smo.toFixed(4),
        smaq.toFixed(4),
        cd.toFixed(4),
        pu !== null ? pu.toFixed(4) : '',
      ].join(',')
    })

  return [header, ...rows].join('\n')
}

function sumTipo(detalle, tipo) {
  return detalle
    .filter(d => d.tipo === tipo)
    .reduce((acc, d) => {
      const desp = d.tipo === 'material' ? (d.desperdicio ?? 0) : 0
      return acc + parseFloat(d.cantidad) * parseFloat(d.precio_unitario) * (1 + desp / 100)
    }, 0)
}

function csvField(value) {
  const str = String(value ?? '')
  return str.includes(',') || str.includes('"') || str.includes('\n')
    ? `"${str.replace(/"/g, '""')}"`
    : str
}

// ─── Función para obtener detalle de todos los conceptos ──────────────────────

/**
 * Fetches detalle_concepto para cada concepto generado en paralelo.
 * Devuelve un map { [concepto_id]: detalleRows[] }.
 */
export async function fetchDetalleMap(conceptos, token) {
  const API = process.env.NEXT_PUBLIC_API_URL
  const generados = conceptos.filter(c => c.generado_ia)

  const results = await Promise.all(
    generados.map(c =>
      fetch(`${API}/proyectos/detalle?concepto_id=${c.id}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
        .then(r => r.json())
        .then(rows => [c.id, Array.isArray(rows) ? rows : []])
        .catch(() => [c.id, []])
    )
  )

  return Object.fromEntries(results)
}

// ─── Exportación PDF (jsPDF vectorial) ────────────────────────────────────────

export async function exportPDF(proyecto, conceptos, detalleMap, factor) {
  const { jsPDF } = await import('jspdf')
  const { default: autoTable } = await import('jspdf-autotable')

  const doc    = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'letter' })
  const fmt    = n => Number(n || 0).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  const hoy    = new Date().toLocaleDateString('es-MX', { year: 'numeric', month: 'long', day: 'numeric' })
  const leyenda = 'Propuesta base — requiere validación de ingeniero responsable'

  const generados = conceptos.filter(c => c.generado_ia && detalleMap[c.id])

  // Índice si hay más de 10 conceptos
  if (generados.length > 10) {
    doc.setFontSize(16).setFont(undefined, 'bold')
    doc.text('Índice de conceptos', 15, 20)
    doc.setFontSize(9).setFont(undefined, 'normal')
    generados.forEach((c, i) => {
      doc.text(`${i + 1}. [${c.clave}] ${c.descripcion} (${c.unidad} × ${parseFloat(c.cantidad).toLocaleString('es-MX')})`, 15, 32 + i * 6)
    })
    doc.addPage()
  }

  generados.forEach((c, idx) => {
    if (idx > 0) doc.addPage()

    const detalle = detalleMap[c.id] ?? []
    const cd_val  = parseFloat(c.costo_directo || 0)
    const pu_val  = factor ? cd_val * factor : null
    const herrPct = parseFloat(c.herramienta_porcentaje || 3)

    // Encabezado de tarjeta
    doc.setFillColor(30, 41, 59)
    doc.rect(0, 0, 216, 14, 'F')
    doc.setTextColor(255, 255, 255).setFontSize(10).setFont(undefined, 'bold')
    doc.text(`${c.clave} — ${c.descripcion}`, 8, 9)
    doc.setFontSize(8).setFont(undefined, 'normal')
    doc.text(`${c.unidad} × ${parseFloat(c.cantidad).toLocaleString('es-MX')}`, 8, 13.5)

    // Marca ⚠️ No validado (spec M06)
    if (!c.validado_humano) {
      doc.setTextColor(180, 83, 9).setFontSize(7).setFont(undefined, 'bold')
      doc.text('⚠ No validado', 160, 9)
      doc.setFont(undefined, 'normal')
    }

    // Proyecto + fecha
    doc.setTextColor(100, 100, 100).setFontSize(7)
    doc.text(`${proyecto.nombre}${proyecto.cliente ? ` | ${proyecto.cliente}` : ''}  ·  ${hoy}`, 8, 20)

    const makeRows = (tipo) =>
      detalle.filter(d => d.tipo === tipo).map(d => {
        const desp = tipo === 'material' ? parseFloat(d.desperdicio || 0) : 0
        const sub  = parseFloat(d.cantidad) * parseFloat(d.precio_unitario) * (1 + desp / 100)
        return [
          d.nombre,
          d.unidad,
          parseFloat(d.cantidad).toFixed(4),
          `$${fmt(d.precio_unitario)}`,
          tipo === 'material' ? `${desp}%` : '—',
          `$${fmt(sub)}`,
        ]
      })

    const sections = [
      { label: 'MATERIALES',    tipo: 'material' },
      { label: 'MANO DE OBRA', tipo: 'mano_obra' },
      { label: 'MAQUINARIA',   tipo: 'maquinaria' },
    ].filter(s => detalle.some(d => d.tipo === s.tipo))

    const body = []
    sections.forEach(s => {
      body.push([{ content: s.label, colSpan: 6, styles: { fontStyle: 'bold', fillColor: [240, 242, 245], textColor: [60, 60, 60], fontSize: 7 } }])
      body.push(...makeRows(s.tipo))
    })

    // Herramienta
    const smo = sumDetalleTipo(detalle, 'mano_obra')
    const sh  = smo * herrPct / 100
    body.push([{ content: `HERRAMIENTA MENOR (${herrPct}% MO)`, colSpan: 5, styles: { fontStyle: 'bold', fillColor: [240, 242, 245], fontSize: 7 } }, `$${fmt(sh)}`])
    body.push([{ content: 'COSTO DIRECTO TOTAL', colSpan: 5, styles: { fontStyle: 'bold', fontSize: 9 } }, { content: `$${fmt(cd_val)}`, styles: { fontStyle: 'bold', halign: 'right' } }])
    if (pu_val !== null) {
      body.push([{ content: `PRECIO UNITARIO (×${factor.toFixed(4)})`, colSpan: 5, styles: { fontStyle: 'bold', fillColor: [219, 234, 254], fontSize: 9 } }, { content: `$${fmt(pu_val)}`, styles: { fontStyle: 'bold', halign: 'right', fillColor: [219, 234, 254] } }])
    }

    autoTable(doc, {
      startY: 24,
      head: [['Insumo', 'Unidad', 'Cantidad', 'P.U.', 'Desp.', 'Subtotal']],
      body,
      theme: 'plain',
      styles: { fontSize: 8, cellPadding: 1.5 },
      headStyles: { fillColor: [248, 250, 252], textColor: [80, 80, 80], fontStyle: 'bold', fontSize: 7 },
      columnStyles: {
        0: { cellWidth: 70 },
        2: { halign: 'right' },
        3: { halign: 'right' },
        4: { halign: 'center' },
        5: { halign: 'right' },
      },
    })

    // Leyenda obligatoria al pie
    const pageH = doc.internal.pageSize.getHeight()
    doc.setTextColor(150, 150, 150).setFontSize(6).setFont(undefined, 'italic')
    doc.text(leyenda, 8, pageH - 6)
    doc.setFont(undefined, 'normal')
  })

  doc.save(`APU_${proyecto.nombre.replace(/\s+/g, '_')}_${new Date().toISOString().slice(0,10)}.pdf`)
}

// ─── Exportación XLSX ──────────────────────────────────────────────────────────

export async function exportXLSX(proyecto, conceptos, factor) {
  const XLSX = await import('xlsx')

  const rows = buildXlsxRows(conceptos, factor)

  const ws = XLSX.utils.json_to_sheet(rows)

  // Anchos de columna aproximados
  ws['!cols'] = [
    { wch: 10 }, // Clave
    { wch: 50 }, // Descripcion
    { wch: 8  }, // Unidad
    { wch: 10 }, // Cantidad
    { wch: 12 }, // CD
    { wch: 12 }, // PU
    { wch: 14 }, // Total
    { wch: 10 }, // Validado
  ]

  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'APU')

  // Hoja de metadatos
  const meta = XLSX.utils.aoa_to_sheet([
    ['Proyecto', proyecto.nombre],
    ['Cliente',  proyecto.cliente ?? ''],
    ['Fecha',    new Date().toLocaleDateString('es-MX')],
    ['', ''],
    ['Propuesta base — requiere validación de ingeniero responsable', ''],
  ])
  XLSX.utils.book_append_sheet(wb, meta, 'Info')

  XLSX.writeFile(wb, `APU_${proyecto.nombre.replace(/\s+/g, '_')}_${new Date().toISOString().slice(0,10)}.xlsx`)
}

// ─── Exportación CSV Opus/Neodata ──────────────────────────────────────────────

export function exportCSV(proyecto, conceptos, detalleMap, factor) {
  const csv  = buildCsvString(conceptos, detalleMap, factor)
  const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' })
  const url  = URL.createObjectURL(blob)
  const a    = document.createElement('a')
  a.href     = url
  a.download = `APU_${proyecto.nombre.replace(/\s+/g, '_')}_Neodata_${new Date().toISOString().slice(0,10)}.csv`
  a.click()
  URL.revokeObjectURL(url)
}

// ─── Util interno ──────────────────────────────────────────────────────────────

function sumDetalleTipo(detalle, tipo) {
  return detalle
    .filter(d => d.tipo === tipo)
    .reduce((acc, d) => {
      const desp = tipo === 'material' ? parseFloat(d.desperdicio || 0) : 0
      return acc + parseFloat(d.cantidad) * parseFloat(d.precio_unitario) * (1 + desp / 100)
    }, 0)
}
