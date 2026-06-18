import { filterActividad, formatAccion, getAccionTypes } from '@/lib/actividad'

// ─── Fixtures ─────────────────────────────────────────────────────────────────

const logs = [
  { id: '1', usuario_id: 'u1', usuario_nombre: 'Ana García',   accion: 'ia_genero',        created_at: '2026-06-10T08:00:00Z', detalle: 'Concepto M-01' },
  { id: '2', usuario_id: 'u2', usuario_nombre: 'Carlos López', accion: 'usuario_valido',    created_at: '2026-06-12T10:30:00Z', detalle: 'Concepto M-01' },
  { id: '3', usuario_id: 'u1', usuario_nombre: 'Ana García',   accion: 'ia_genero',        created_at: '2026-06-14T09:15:00Z', detalle: 'Concepto C-01' },
  { id: '4', usuario_id: 'u2', usuario_nombre: 'Carlos López', accion: 'usuario_edito',    created_at: '2026-06-15T11:00:00Z', detalle: 'Concepto C-01' },
  { id: '5', usuario_id: 'u1', usuario_nombre: 'Ana García',   accion: 'usuario_valido',   created_at: '2026-06-16T14:00:00Z', detalle: 'Concepto C-01' },
]

// ─── filterActividad ──────────────────────────────────────────────────────────

describe('filterActividad', () => {
  it('devuelve todos los logs sin filtros', () => {
    expect(filterActividad(logs, {})).toHaveLength(5)
  })

  it('filtra por accion', () => {
    const r = filterActividad(logs, { accion: 'ia_genero' })
    expect(r).toHaveLength(2)
    expect(r.every(l => l.accion === 'ia_genero')).toBe(true)
  })

  it('filtra por usuario_id', () => {
    const r = filterActividad(logs, { usuarioId: 'u1' })
    expect(r).toHaveLength(3)
    expect(r.every(l => l.usuario_id === 'u1')).toBe(true)
  })

  it('filtra por fechaDesde (inclusive)', () => {
    const r = filterActividad(logs, { fechaDesde: '2026-06-14' })
    expect(r).toHaveLength(3)
  })

  it('filtra por fechaHasta (inclusive hasta fin del día)', () => {
    const r = filterActividad(logs, { fechaHasta: '2026-06-12' })
    expect(r).toHaveLength(2)
  })

  it('combina múltiples filtros (AND)', () => {
    const r = filterActividad(logs, { usuarioId: 'u2', accion: 'usuario_valido' })
    expect(r).toHaveLength(1)
    expect(r[0].id).toBe('2')
  })

  it('devuelve array vacío si no hay coincidencias', () => {
    const r = filterActividad(logs, { accion: 'accion_inexistente' })
    expect(r).toEqual([])
  })

  it('rango de fechas desde y hasta', () => {
    // 10 → fuera, 12 → dentro, 14 → dentro, 15 → fuera, 16 → fuera
    const r = filterActividad(logs, { fechaDesde: '2026-06-12', fechaHasta: '2026-06-14' })
    expect(r).toHaveLength(2)
    expect(r.map(l => l.id)).toEqual(['2', '3'])
  })
})

// ─── formatAccion ─────────────────────────────────────────────────────────────

describe('formatAccion', () => {
  it('traduce ia_genero', () => {
    expect(formatAccion('ia_genero')).toBe('IA generó APU')
  })

  it('traduce usuario_valido', () => {
    expect(formatAccion('usuario_valido')).toBe('Concepto validado')
  })

  it('traduce usuario_edito', () => {
    expect(formatAccion('usuario_edito')).toBe('Detalle editado')
  })

  it('devuelve el valor raw si no hay traducción', () => {
    expect(formatAccion('accion_desconocida')).toBe('accion_desconocida')
  })
})

// ─── getAccionTypes ───────────────────────────────────────────────────────────

describe('getAccionTypes', () => {
  it('devuelve al menos los 3 tipos definidos', () => {
    const tipos = getAccionTypes()
    expect(tipos.map(t => t.value)).toContain('ia_genero')
    expect(tipos.map(t => t.value)).toContain('usuario_valido')
    expect(tipos.map(t => t.value)).toContain('usuario_edito')
  })

  it('cada tipo tiene value y label', () => {
    getAccionTypes().forEach(t => {
      expect(t).toHaveProperty('value')
      expect(t).toHaveProperty('label')
    })
  })
})
