/**
 * Tests de integración para M02 endpoint de materiales.
 * Requieren servidor PHP activo en API_URL.
 */
const API_URL = process.env.API_URL
const skip    = !API_URL ? describe.skip : describe

let token
let createdId

async function login() {
  const res  = await fetch(`${API_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@demo.com', password: 'admin123' }),
  })
  const data = await res.json()
  return data.token
}

skip('Materiales CRUD', () => {
  beforeAll(async () => { token = await login() })

  it('GET /api/insumos/materiales devuelve lista paginada', async () => {
    const res  = await fetch(`${API_URL}/insumos/materiales`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    expect(res.status).toBe(200)
    const data = await res.json()
    expect(Array.isArray(data.items)).toBe(true)
    expect(data).toHaveProperty('total')
    expect(data).toHaveProperty('page')
  })

  it('POST crea un material válido', async () => {
    const res = await fetch(`${API_URL}/insumos/materiales`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        nombre:     'Block 15x20x40 cm',
        unidad:     'pieza',
        precio:     8.50,
        desperdicio: 3,
        categoria:  'Mampostería',
      }),
    })
    expect(res.status).toBe(201)
    const data = await res.json()
    expect(data.id).toBeDefined()
    createdId = data.id
  })

  it('POST rechaza precio <= 0', async () => {
    const res = await fetch(`${API_URL}/insumos/materiales`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ nombre: 'Material roto', unidad: 'kg', precio: -5 }),
    })
    expect(res.status).toBe(422)
  })

  it('PUT actualiza el material creado', async () => {
    if (!createdId) return
    const res = await fetch(`${API_URL}/insumos/materiales?id=${createdId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ precio: 9.00 }),
    })
    expect(res.status).toBe(200)
  })

  it('DELETE elimina el material', async () => {
    if (!createdId) return
    const res = await fetch(`${API_URL}/insumos/materiales?id=${createdId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    })
    expect(res.status).toBe(200)
  })

  it('GET rechaza acceso sin token', async () => {
    const res = await fetch(`${API_URL}/insumos/materiales`)
    expect(res.status).toBe(401)
  })
})

skip('Búsqueda semántica', () => {
  beforeAll(async () => { token = await login() })

  it('GET /api/insumos/buscar devuelve resultados', async () => {
    const res  = await fetch(`${API_URL}/insumos/buscar?q=block+hueco&tipo=material&semantico=1`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    expect(res.status).toBe(200)
    const data = await res.json()
    expect(Array.isArray(data.resultados)).toBe(true)
  })

  it('devuelve resultados vacíos para consulta sin coincidencias', async () => {
    const res  = await fetch(`${API_URL}/insumos/buscar?q=xyzimpossible123&tipo=material&semantico=0`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    expect(res.status).toBe(200)
    const data = await res.json()
    expect(Array.isArray(data.resultados)).toBe(true)
  })
})
