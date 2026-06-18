/**
 * Tests de integración M03/M04 — requieren servidor PHP en API_URL.
 */
const API_URL = process.env.API_URL
const skip    = !API_URL ? describe.skip : describe

let token
let proyectoId
let conceptoId

async function login() {
  const res = await fetch(`${API_URL}/auth/login`, {
    method:  'POST',
    headers: { 'Content-Type': 'application/json' },
    body:    JSON.stringify({ email: 'admin@demo.com', password: 'admin123' }),
  })
  return (await res.json()).token
}

skip('Proyectos CRUD', () => {
  beforeAll(async () => { token = await login() })

  it('GET /api/proyectos devuelve lista paginada', async () => {
    const res  = await fetch(`${API_URL}/proyectos`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    expect(res.status).toBe(200)
    const data = await res.json()
    expect(Array.isArray(data.items)).toBe(true)
    expect(data).toHaveProperty('total')
  })

  it('POST /api/proyectos crea proyecto', async () => {
    const res = await fetch(`${API_URL}/proyectos`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body:    JSON.stringify({ nombre: 'Test Residencial', cliente: 'Demo SA', fecha_captura: '2026-06-16' }),
    })
    expect(res.status).toBe(201)
    const data = await res.json()
    expect(data.id).toBeDefined()
    proyectoId = data.id
  })

  it('GET /api/proyectos?id= devuelve proyecto específico', async () => {
    if (!proyectoId) return
    const res  = await fetch(`${API_URL}/proyectos?id=${proyectoId}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    expect(res.status).toBe(200)
    expect((await res.json()).nombre).toBe('Test Residencial')
  })

  it('PUT /api/proyectos?id= actualiza nombre', async () => {
    if (!proyectoId) return
    const res = await fetch(`${API_URL}/proyectos?id=${proyectoId}`, {
      method:  'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body:    JSON.stringify({ nombre: 'Residencial Actualizado' }),
    })
    expect(res.status).toBe(200)
  })

  it('rechaza GET sin token', async () => {
    const res = await fetch(`${API_URL}/proyectos`)
    expect(res.status).toBe(401)
  })
})

skip('Conceptos de proyecto', () => {
  beforeAll(async () => { token = await login() })

  it('POST /api/proyectos/conceptos crea lote', async () => {
    if (!proyectoId) return
    const res = await fetch(`${API_URL}/proyectos/conceptos`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body:    JSON.stringify({
        proyecto_id: proyectoId,
        conceptos: [
          { clave: 'M-01', descripcion: 'Muro de tabique', unidad: 'm2', cantidad: 125, orden: 0 },
          { clave: 'C-01', descripcion: "Concreto f'c=250", unidad: 'm3', cantidad: 45, orden: 1 },
        ],
      }),
    })
    expect(res.status).toBe(201)
    const data = await res.json()
    expect(Array.isArray(data.ids)).toBe(true)
    expect(data.ids).toHaveLength(2)
    conceptoId = data.ids[0]
  })

  it('GET /api/proyectos/conceptos?proyecto_id= lista conceptos', async () => {
    if (!proyectoId) return
    const res  = await fetch(`${API_URL}/proyectos/conceptos?proyecto_id=${proyectoId}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    expect(res.status).toBe(200)
    const data = await res.json()
    expect(Array.isArray(data)).toBe(true)
    expect(data.length).toBeGreaterThan(0)
  })

  it('PUT /api/proyectos/conceptos?id= actualiza herramienta_porcentaje', async () => {
    if (!conceptoId) return
    const res = await fetch(`${API_URL}/proyectos/conceptos?id=${conceptoId}`, {
      method:  'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body:    JSON.stringify({ herramienta_porcentaje: 4 }),
    })
    expect(res.status).toBe(200)
  })
})

skip('Detalle de concepto', () => {
  beforeAll(async () => { token = await login() })

  it('PUT /api/proyectos/detalle?concepto_id= reemplaza detalle y recalcula CD', async () => {
    if (!conceptoId) return
    const res = await fetch(`${API_URL}/proyectos/detalle?concepto_id=${conceptoId}`, {
      method:  'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body:    JSON.stringify({
        detalle: [
          { tipo: 'material',  nombre: 'Cemento gris', unidad: 'ton', cantidad: 0.35, precio_unitario: 2800, desperdicio: 5 },
          { tipo: 'mano_obra', nombre: '1 Alb + 1 Peón', unidad: 'cuadrilla', cantidad: 0.083, precio_unitario: 350, desperdicio: 0 },
        ],
      }),
    })
    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data.costo_directo).toBeGreaterThan(0)
  })

  it('GET /api/proyectos/detalle?concepto_id= lista filas', async () => {
    if (!conceptoId) return
    const res  = await fetch(`${API_URL}/proyectos/detalle?concepto_id=${conceptoId}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    expect(res.status).toBe(200)
    expect(Array.isArray(await res.json())).toBe(true)
  })
})

skip('Sobrecosto', () => {
  beforeAll(async () => { token = await login() })

  it('POST /api/proyectos/sobrecosto guarda y calcula factor', async () => {
    if (!proyectoId) return
    const res = await fetch(`${API_URL}/proyectos/sobrecosto`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body:    JSON.stringify({ proyecto_id: proyectoId, indirectos: 15, financiamiento: 2, utilidad: 8, cargos: 0.5 }),
    })
    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data.factor_combinado).toBeCloseTo(1.27317, 3)
  })
})

skip('Validar concepto', () => {
  beforeAll(async () => { token = await login() })

  it('POST /api/proyectos/validar marca concepto como validado', async () => {
    if (!conceptoId) return
    const res = await fetch(`${API_URL}/proyectos/validar`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body:    JSON.stringify({ concepto_id: conceptoId }),
    })
    expect(res.status).toBe(200)
    expect((await res.json()).validado_humano).toBe(true)
  })
})

skip('Procesar IA — manejo de errores', () => {
  beforeAll(async () => { token = await login() })

  it('POST /api/proyectos/procesar devuelve 503 si IA falla', async () => {
    if (!conceptoId) return
    // Simula fallo de IA enviando concepto_id válido pero con API key inválida
    // (requiere que el servidor tenga OPENROUTER_API_KEY vacía o inválida)
    const res = await fetch(`${API_URL}/proyectos/procesar`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body:    JSON.stringify({ concepto_id: conceptoId }),
    })
    // Si la IA falla: 503 con error y concepto marcado error_ia=1
    if (res.status === 503) {
      const data = await res.json()
      expect(data.error).toBeDefined()
      // Verificar que el concepto quedó marcado como error_ia
      const check = await fetch(`${API_URL}/proyectos/conceptos?id=${conceptoId}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      const concepto = await check.json()
      expect(concepto.error_ia).toBe(1)
    } else {
      // Si la IA responde OK, verificar que generado_ia=1 y error_ia=0
      expect(res.status).toBe(200)
      const check = await fetch(`${API_URL}/proyectos/conceptos?id=${conceptoId}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      const concepto = await check.json()
      expect(concepto.generado_ia).toBe(1)
      expect(concepto.error_ia).toBe(0)
    }
  })
})
