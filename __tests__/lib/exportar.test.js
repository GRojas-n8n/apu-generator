import { buildXlsxRows, buildCsvString } from '@/lib/exportar'

const conceptos = [
  {
    id: 'c1',
    clave: 'M-01',
    descripcion: 'Muro de tabique rojo recocido',
    unidad: 'm2',
    cantidad: 125,
    costo_directo: 480.50,
    generado_ia: 1,
    validado_humano: 1,
  },
  {
    id: 'c2',
    clave: 'C-01',
    descripcion: "Concreto f'c=250 kg/cm²",
    unidad: 'm3',
    cantidad: 45,
    costo_directo: 2100.00,
    generado_ia: 1,
    validado_humano: 0,
  },
  {
    id: 'c3',
    clave: 'E-01',
    descripcion: 'Sin procesar',
    unidad: 'pza',
    cantidad: 10,
    costo_directo: null,
    generado_ia: 0,
    validado_humano: 0,
  },
]

const detalleMap = {
  c1: [
    { tipo: 'material',  nombre: 'Tabique rojo',   unidad: 'pza',       cantidad: 65,   precio_unitario: 3.50,  desperdicio: 3 },
    { tipo: 'mano_obra', nombre: '1 Alb + 1 Peón', unidad: 'cuadrilla', cantidad: 0.1,  precio_unitario: 380,   desperdicio: 0 },
  ],
  c2: [
    { tipo: 'material',  nombre: 'Cemento gris',   unidad: 'ton',       cantidad: 0.35, precio_unitario: 2800,  desperdicio: 5 },
    { tipo: 'maquinaria',nombre: 'Revolvedora',    unidad: 'hr',        cantidad: 0.5,  precio_unitario: 250,   desperdicio: 0 },
  ],
}

describe('buildXlsxRows', () => {
  it('devuelve una fila por concepto generado', () => {
    const rows = buildXlsxRows(conceptos, null)
    expect(rows).toHaveLength(2) // c3 sin generado_ia se excluye
  })

  it('fila tiene columnas requeridas', () => {
    const rows = buildXlsxRows(conceptos, null)
    const keys = Object.keys(rows[0])
    expect(keys).toContain('Clave')
    expect(keys).toContain('Descripcion')
    expect(keys).toContain('Unidad')
    expect(keys).toContain('Cantidad')
    expect(keys).toContain('CD')
    expect(keys).toContain('PU')
    expect(keys).toContain('Total')
    expect(keys).toContain('Validado')
  })

  it('CD y PU null cuando no hay factor', () => {
    const rows = buildXlsxRows(conceptos, null)
    expect(rows[0].CD).toBe(480.50)
    expect(rows[0].PU).toBeNull()
    expect(rows[0].Total).toBeNull()
  })

  it('calcula PU y Total con factor', () => {
    const factor = 1.273
    const rows = buildXlsxRows(conceptos, factor)
    const expectedPU = parseFloat((480.50 * factor).toFixed(2))
    expect(rows[0].PU).toBeCloseTo(expectedPU, 2)
    // Total = PU redondeado × cantidad
    expect(rows[0].Total).toBeCloseTo(expectedPU * 125, 2)
  })

  it('marca Validado correctamente', () => {
    const rows = buildXlsxRows(conceptos, null)
    expect(rows[0].Validado).toBe('Sí')
    expect(rows[1].Validado).toBe('No')
  })
})

describe('buildCsvString', () => {
  it('incluye cabecera Opus/Neodata', () => {
    const csv = buildCsvString(conceptos, detalleMap, null)
    const header = csv.split('\n')[0]
    expect(header).toContain('CLAVE')
    expect(header).toContain('DESCRIPCION')
    expect(header).toContain('UNIDAD')
    expect(header).toContain('CANTIDAD')
    expect(header).toContain('MATERIALES')
    expect(header).toContain('MO')
    expect(header).toContain('MAQ')
    expect(header).toContain('CD')
    expect(header).toContain('PU')
  })

  it('excluye conceptos sin detalle disponible', () => {
    const csv = buildCsvString(conceptos, detalleMap, null)
    const lines = csv.split('\n').filter(Boolean)
    // header + 2 conceptos con detalle
    expect(lines).toHaveLength(3)
  })

  it('rodea con comillas los campos que contienen coma', () => {
    // Concepto con coma en descripción
    const conceptosConComa = [
      { ...conceptos[0], id: 'cx', descripcion: 'Muro, tabique y mortero' },
    ]
    const dm = { cx: detalleMap.c1 }
    const csv = buildCsvString(conceptosConComa, dm, null)
    const lines = csv.split('\n').filter(Boolean)
    // La descripción con coma debe estar entre comillas
    expect(lines[1]).toContain('"Muro, tabique y mortero"')
  })

  it('calcula subtotales de materiales y MO por concepto', () => {
    const csv = buildCsvString(conceptos, detalleMap, null)
    const lines = csv.split('\n').filter(Boolean)
    // c1: mat = 65 * 3.50 * 1.03 ≈ 234.325, mo = 0.1 * 380 = 38
    const fields = parseCsvLine(lines[1])
    expect(parseFloat(fields[4])).toBeCloseTo(234.325, 0) // MATERIALES
    expect(parseFloat(fields[5])).toBeCloseTo(38, 0)      // MO
  })
})

// Helper para parsear una línea CSV respetando comillas
function parseCsvLine(line) {
  const result = []
  let current = ''
  let inQuotes = false
  for (let i = 0; i < line.length; i++) {
    if (line[i] === '"') { inQuotes = !inQuotes; continue }
    if (line[i] === ',' && !inQuotes) { result.push(current); current = ''; continue }
    current += line[i]
  }
  result.push(current)
  return result
}
