import {
  calcSubtotalItems,
  calcCostDirecto,
  calcFactorSobrecosto,
  calcPrecioUnitario,
  detectExcelCols,
  normalizeConceptos,
  calcResumenProyecto,
} from '@/lib/apu'

describe('calcSubtotalItems', () => {
  it('suma con desperdicio', () => {
    const items = [
      { cantidad: 0.35, precio_unitario: 2800, desperdicio: 5 },
      { cantidad: 0.50, precio_unitario: 450,  desperdicio: 0 },
    ]
    // 0.35*2800*1.05 = 1029, 0.50*450 = 225 → total = 1254
    expect(calcSubtotalItems(items)).toBeCloseTo(1254, 1)
  })

  it('retorna 0 con lista vacía', () => {
    expect(calcSubtotalItems([])).toBe(0)
  })

  it('usa desperdicio 0 si el campo es undefined', () => {
    expect(calcSubtotalItems([{ cantidad: 2, precio_unitario: 100 }])).toBeCloseTo(200)
  })
})

describe('calcCostDirecto', () => {
  it('calcula subtotales y total correctos', () => {
    const detalle = [
      { tipo: 'material',  cantidad: 1, precio_unitario: 1000, desperdicio: 0 },
      { tipo: 'mano_obra', cantidad: 1, precio_unitario: 500,  desperdicio: 0 },
    ]
    // sm=1000, smo=500, smaq=0, sh=500*0.03=15 → total=1515
    const r = calcCostDirecto(detalle, 3)
    expect(r.sm).toBeCloseTo(1000)
    expect(r.smo).toBeCloseTo(500)
    expect(r.smaq).toBeCloseTo(0)
    expect(r.sh).toBeCloseTo(15)
    expect(r.total).toBeCloseTo(1515)
  })

  it('herramienta es 3% sobre MO', () => {
    const detalle = [{ tipo: 'mano_obra', cantidad: 1, precio_unitario: 500, desperdicio: 0 }]
    expect(calcCostDirecto(detalle, 3).sh).toBeCloseTo(15)
  })

  it('retorna ceros con lista vacía', () => {
    const r = calcCostDirecto([], 3)
    expect(r.total).toBe(0)
    expect(r.sm).toBe(0)
  })

  it('incluye maquinaria en el total', () => {
    const detalle = [
      { tipo: 'maquinaria', cantidad: 2, precio_unitario: 150, desperdicio: 0 },
    ]
    const r = calcCostDirecto(detalle, 3)
    expect(r.smaq).toBeCloseTo(300)
    expect(r.total).toBeCloseTo(300)
  })
})

describe('calcFactorSobrecosto', () => {
  it('calcula factor combinado', () => {
    // (1.15)*(1.02)*(1.08)*(1.005) ≈ 1.27317
    expect(calcFactorSobrecosto(15, 2, 8, 0.5)).toBeCloseTo(1.27317, 3)
  })

  it('retorna 1 con todos cero', () => {
    expect(calcFactorSobrecosto(0, 0, 0, 0)).toBe(1)
  })

  it('factor > 2 cuando porcentajes son muy altos', () => {
    expect(calcFactorSobrecosto(50, 20, 30, 10)).toBeGreaterThan(2)
  })
})

describe('calcPrecioUnitario', () => {
  it('multiplica CD por factor', () => {
    expect(calcPrecioUnitario(1000, 1.25)).toBeCloseTo(1250)
  })

  it('retorna 0 si CD es 0', () => {
    expect(calcPrecioUnitario(0, 1.3)).toBe(0)
  })
})

describe('detectExcelCols', () => {
  it('detecta columnas estándar en español', () => {
    const map = detectExcelCols(['Clave', 'Descripción', 'Unidad', 'Cantidad'])
    expect(map).toEqual({ clave: 0, descripcion: 1, unidad: 2, cantidad: 3 })
  })

  it('detecta variantes en inglés', () => {
    const map = detectExcelCols(['Code', 'Description', 'Unit', 'Qty'])
    expect(map).toEqual({ clave: 0, descripcion: 1, unidad: 2, cantidad: 3 })
  })

  it('detecta abreviaciones comunes', () => {
    const map = detectExcelCols(['CVE', 'Concepto', 'Und', 'Cant'])
    expect(map).toEqual({ clave: 0, descripcion: 1, unidad: 2, cantidad: 3 })
  })

  it('detecta en mayúsculas sin acento', () => {
    const map = detectExcelCols(['CLAVE', 'DESCRIPCION', 'UNIDAD', 'CANTIDAD'])
    expect(map).toEqual({ clave: 0, descripcion: 1, unidad: 2, cantidad: 3 })
  })

  it('retorna mapa vacío con headers no reconocidos', () => {
    const map = detectExcelCols(['A', 'B', 'C', 'D'])
    expect(Object.keys(map)).toHaveLength(0)
  })
})

describe('normalizeConceptos', () => {
  const colMap = { clave: 0, descripcion: 1, unidad: 2, cantidad: 3 }

  it('convierte rows de SheetJS a conceptos', () => {
    const rows = [['M-01', 'Muros de tabique', 'm2', 125.0]]
    expect(normalizeConceptos(rows, colMap)).toEqual([
      { clave: 'M-01', descripcion: 'Muros de tabique', unidad: 'M2', cantidad: 125 },
    ])
  })

  it('filtra filas con descripción vacía', () => {
    const rows = [
      ['', '', '', ''],
      ['C-01', "Concreto f'c=250", 'm3', 10],
    ]
    expect(normalizeConceptos(rows, colMap)).toHaveLength(1)
  })

  it('asigna clave auto si no hay columna clave en colMap', () => {
    const mapSinClave = { descripcion: 0, unidad: 1, cantidad: 2 }
    const rows = [['Pintura vinílica', 'm2', 50]]
    const c = normalizeConceptos(rows, mapSinClave)
    expect(c[0].clave).toBe('C-1')
  })

  it('parsea cantidad como número desde string', () => {
    const rows = [['A-01', 'Excavación', 'm3', '75.50']]
    expect(normalizeConceptos(rows, colMap)[0].cantidad).toBeCloseTo(75.5)
  })

  it('normaliza unidad a mayúsculas', () => {
    const rows = [['X-01', 'Losa', 'm2', 50]]
    expect(normalizeConceptos(rows, colMap)[0].unidad).toBe('M2')
  })
})

describe('calcResumenProyecto', () => {
  const conceptos = [
    { generado_ia: 1, validado_humano: 1, costo_directo: 480.50,  cantidad: 125 },
    { generado_ia: 1, validado_humano: 0, costo_directo: 2100.00, cantidad: 45  },
    { generado_ia: 0, validado_humano: 0, costo_directo: null,    cantidad: 10  },
  ]

  it('suma CD solo de conceptos generados', () => {
    const r = calcResumenProyecto(conceptos, null)
    expect(r.cdTotal).toBeCloseTo(480.50 + 2100.00, 2)
  })

  it('calcula porcentaje de validados sobre total', () => {
    const r = calcResumenProyecto(conceptos, null)
    expect(r.pctValidados).toBeCloseTo((1 / 3) * 100, 1)
  })

  it('devuelve puTotal null cuando no hay factor', () => {
    const r = calcResumenProyecto(conceptos, null)
    expect(r.puTotal).toBeNull()
  })

  it('calcula PU total cuando hay factor', () => {
    const factor = 1.273
    const r = calcResumenProyecto(conceptos, factor)
    // PU total = suma de (CD × factor × cantidad) por concepto generado
    const expected = 480.50 * factor * 125 + 2100.00 * factor * 45
    expect(r.puTotal).toBeCloseTo(expected, 0)
  })

  it('cuenta validados y total correctamente', () => {
    const r = calcResumenProyecto(conceptos, null)
    expect(r.validados).toBe(1)
    expect(r.total).toBe(3)
    expect(r.generados).toBe(2)
  })
})
