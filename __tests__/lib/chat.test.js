import { buildChatContext, checkRateLimit, MAX_PREGUNTAS_POR_MINUTO } from '@/lib/chat'

// ─── Fixtures ─────────────────────────────────────────────────────────────────

const proyecto = { id: 'p1', nombre: 'Torre Norte', cliente: 'INVI' }

const conceptos = [
  { id: 'c1', clave: 'M-01', descripcion: 'Muro tabique', unidad: 'm2', cantidad: 125, costo_directo: 480.50, validado_humano: 1, generado_ia: 1 },
  { id: 'c2', clave: 'C-01', descripcion: "Concreto f'c=250", unidad: 'm3', cantidad: 45, costo_directo: 2100.00, validado_humano: 0, generado_ia: 1 },
  { id: 'c3', clave: 'E-01', descripcion: 'Excavación masiva', unidad: 'm3', cantidad: 800, costo_directo: 320.00, validado_humano: 0, generado_ia: 1 },
  { id: 'c4', clave: 'A-01', descripcion: 'Acero corrugado', unidad: 'kg', cantidad: 5000, costo_directo: 28.00, validado_humano: 0, generado_ia: 0 },
]

// ─── buildChatContext ─────────────────────────────────────────────────────────

describe('buildChatContext', () => {
  it('incluye nombre y cliente del proyecto', () => {
    const ctx = buildChatContext(proyecto, conceptos, null)
    expect(ctx).toContain('Torre Norte')
    expect(ctx).toContain('INVI')
  })

  it('incluye total de conceptos y validados', () => {
    const ctx = buildChatContext(proyecto, conceptos, null)
    expect(ctx).toContain('4')   // total conceptos
    expect(ctx).toContain('1')   // validados
  })

  it('incluye CD total de conceptos generados', () => {
    const ctx = buildChatContext(proyecto, conceptos, null)
    // CD total: 480.50 + 2100 + 320 + 28 = 2928.50 (todos tienen costo_directo)
    expect(ctx).toContain('2928.50')
  })

  it('incluye PU total cuando hay factor', () => {
    const ctx = buildChatContext(proyecto, conceptos, 1.273)
    expect(ctx).toContain('1.2730')
  })

  it('indica "no configurado" cuando factor es null', () => {
    const ctx = buildChatContext(proyecto, conceptos, null)
    expect(ctx).toMatch(/no configurado/i)
  })

  it('lista los top conceptos por costo total (CD × cantidad)', () => {
    const ctx = buildChatContext(proyecto, conceptos, null)
    // A-01: 28 * 5000 = 140,000 — debería estar primero
    expect(ctx).toContain('A-01')
    // C-01: 2100 * 45 = 94,500
    expect(ctx).toContain('C-01')
  })

  it('funciona con lista de conceptos vacía', () => {
    const ctx = buildChatContext(proyecto, [], null)
    expect(typeof ctx).toBe('string')
    expect(ctx.length).toBeGreaterThan(0)
  })

  it('usa "No especificado" si el cliente es null', () => {
    const ctx = buildChatContext({ ...proyecto, cliente: null }, conceptos, null)
    expect(ctx).toMatch(/no especificado/i)
  })
})

// ─── checkRateLimit ───────────────────────────────────────────────────────────

describe('checkRateLimit', () => {
  const now = Date.now()

  it(`permite hasta ${MAX_PREGUNTAS_POR_MINUTO} preguntas por minuto`, () => {
    const historial = Array.from({ length: MAX_PREGUNTAS_POR_MINUTO - 1 }, (_, i) => ({
      role: 'user',
      content: `Pregunta ${i}`,
      ts: now - i * 1000,
    }))
    expect(checkRateLimit(historial)).toBe(true)
  })

  it(`bloquea al llegar a ${MAX_PREGUNTAS_POR_MINUTO} preguntas en el último minuto`, () => {
    const historial = Array.from({ length: MAX_PREGUNTAS_POR_MINUTO }, (_, i) => ({
      role: 'user',
      content: `Pregunta ${i}`,
      ts: now - i * 1000,
    }))
    expect(checkRateLimit(historial)).toBe(false)
  })

  it('no cuenta mensajes de más de un minuto atrás', () => {
    const historial = Array.from({ length: MAX_PREGUNTAS_POR_MINUTO }, (_, i) => ({
      role: 'user',
      content: `Pregunta ${i}`,
      ts: now - 61 * 1000 - i * 1000, // todos hace más de 1 minuto
    }))
    expect(checkRateLimit(historial)).toBe(true)
  })

  it('no cuenta mensajes del rol assistant', () => {
    const historial = Array.from({ length: MAX_PREGUNTAS_POR_MINUTO }, (_, i) => ({
      role: 'assistant',
      content: `Respuesta ${i}`,
      ts: now - i * 1000,
    }))
    expect(checkRateLimit(historial)).toBe(true)
  })

  it('devuelve true con historial vacío', () => {
    expect(checkRateLimit([])).toBe(true)
  })
})
