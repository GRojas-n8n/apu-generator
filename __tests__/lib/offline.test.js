import {
  saveProyectoCache,
  getProyectoCache,
  enqueuePendingChange,
  getPendingChanges,
  clearPendingChanges,
  getStorageUsedKB,
  MAX_CACHED_CONCEPTS,
} from '@/lib/offline'

// ─── Mock localStorage ────────────────────────────────────────────────────────

const store = {}
beforeEach(() => {
  Object.keys(store).forEach(k => delete store[k])
})

Object.defineProperty(global, 'localStorage', {
  value: {
    getItem:    k      => store[k] ?? null,
    setItem:    (k, v) => { store[k] = String(v) },
    removeItem: k      => { delete store[k] },
    clear:      ()     => { Object.keys(store).forEach(k => delete store[k]) },
    get length() { return Object.keys(store).length },
    key: i => Object.keys(store)[i] ?? null,
  },
  writable: true,
})

// ─── Fixtures ─────────────────────────────────────────────────────────────────

const proyecto = { id: 'p1', nombre: 'Edificio Torre Norte', cliente: 'INVI' }
const mkConceptos = (n) => Array.from({ length: n }, (_, i) => ({
  id: `c${i}`,
  clave: `M-${String(i + 1).padStart(2, '0')}`,
  descripcion: `Concepto ${i + 1}`,
  generado_ia: 1,
  validado_humano: 0,
}))

// ─── saveProyectoCache / getProyectoCache ─────────────────────────────────────

describe('saveProyectoCache', () => {
  it('guarda proyecto y conceptos en localStorage', () => {
    const conceptos = mkConceptos(3)
    saveProyectoCache(proyecto, conceptos)
    const raw = localStorage.getItem('apu_proyecto_activo')
    expect(raw).not.toBeNull()
    const parsed = JSON.parse(raw)
    expect(parsed.proyecto_id).toBe('p1')
    expect(parsed.proyecto.nombre).toBe('Edificio Torre Norte')
    expect(parsed.conceptos).toHaveLength(3)
  })

  it('guarda timestamp cached_at', () => {
    saveProyectoCache(proyecto, mkConceptos(1))
    const { cached_at } = JSON.parse(localStorage.getItem('apu_proyecto_activo'))
    expect(new Date(cached_at).getFullYear()).toBeGreaterThanOrEqual(2026)
  })

  it(`trunca a ${MAX_CACHED_CONCEPTS} conceptos si hay más`, () => {
    saveProyectoCache(proyecto, mkConceptos(MAX_CACHED_CONCEPTS + 5))
    const { conceptos } = JSON.parse(localStorage.getItem('apu_proyecto_activo'))
    expect(conceptos).toHaveLength(MAX_CACHED_CONCEPTS)
  })
})

describe('getProyectoCache', () => {
  it('devuelve null si no hay caché', () => {
    expect(getProyectoCache('p1')).toBeNull()
  })

  it('devuelve null si el proyecto_id no coincide', () => {
    saveProyectoCache(proyecto, mkConceptos(2))
    expect(getProyectoCache('otro-id')).toBeNull()
  })

  it('devuelve los datos cacheados cuando coincide el proyecto_id', () => {
    saveProyectoCache(proyecto, mkConceptos(2))
    const cache = getProyectoCache('p1')
    expect(cache).not.toBeNull()
    expect(cache.proyecto.nombre).toBe('Edificio Torre Norte')
    expect(cache.conceptos).toHaveLength(2)
  })
})

// ─── enqueuePendingChange / getPendingChanges ─────────────────────────────────

describe('enqueuePendingChange', () => {
  it('agrega un cambio a la cola', () => {
    enqueuePendingChange('c1', 'modificado', { detalle: [] })
    const cola = getPendingChanges()
    expect(cola).toHaveLength(1)
    expect(cola[0].concepto_id).toBe('c1')
    expect(cola[0].accion).toBe('modificado')
  })

  it('genera uuid único por cada cambio', () => {
    enqueuePendingChange('c1', 'modificado', {})
    enqueuePendingChange('c1', 'validado', {})
    const cola = getPendingChanges()
    expect(cola[0].uuid).not.toBe(cola[1].uuid)
  })

  it('guarda timestamp ISO', () => {
    enqueuePendingChange('c1', 'validado', {})
    const { timestamp } = getPendingChanges()[0]
    expect(() => new Date(timestamp)).not.toThrow()
    expect(new Date(timestamp).getTime()).toBeGreaterThan(0)
  })

  it('acumula múltiples cambios en orden', () => {
    enqueuePendingChange('c1', 'modificado', { a: 1 })
    enqueuePendingChange('c2', 'validado',   {})
    enqueuePendingChange('c3', 'modificado', { b: 2 })
    const cola = getPendingChanges()
    expect(cola).toHaveLength(3)
    expect(cola.map(c => c.concepto_id)).toEqual(['c1', 'c2', 'c3'])
  })
})

describe('getPendingChanges', () => {
  it('devuelve array vacío si no hay cambios pendientes', () => {
    expect(getPendingChanges()).toEqual([])
  })
})

// ─── clearPendingChanges ──────────────────────────────────────────────────────

describe('clearPendingChanges', () => {
  it('elimina solo los cambios con uuid en la lista', () => {
    enqueuePendingChange('c1', 'modificado', {})
    enqueuePendingChange('c2', 'validado',   {})
    enqueuePendingChange('c3', 'modificado', {})
    const cola = getPendingChanges()
    clearPendingChanges([cola[0].uuid, cola[2].uuid])
    const restante = getPendingChanges()
    expect(restante).toHaveLength(1)
    expect(restante[0].concepto_id).toBe('c2')
  })

  it('no falla si la lista de ids está vacía', () => {
    enqueuePendingChange('c1', 'modificado', {})
    clearPendingChanges([])
    expect(getPendingChanges()).toHaveLength(1)
  })
})

// ─── getStorageUsedKB ─────────────────────────────────────────────────────────

describe('getStorageUsedKB', () => {
  it('devuelve 0 cuando localStorage está vacío', () => {
    expect(getStorageUsedKB()).toBe(0)
  })

  it('devuelve un número positivo después de guardar datos', () => {
    saveProyectoCache(proyecto, mkConceptos(5))
    expect(getStorageUsedKB()).toBeGreaterThan(0)
  })
})
