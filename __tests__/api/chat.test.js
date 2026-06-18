/**
 * Tests de integración M10 — requieren servidor PHP en API_URL.
 */
const API_URL = process.env.API_URL
const skip    = !API_URL ? describe.skip : describe

let token
let proyectoId

async function login() {
  const res = await fetch(`${API_URL}/auth/login`, {
    method:  'POST',
    headers: { 'Content-Type': 'application/json' },
    body:    JSON.stringify({ email: 'admin@demo.com', password: 'admin123' }),
  })
  return (await res.json()).token
}

skip('POST /api/chat — chat contextual', () => {
  beforeAll(async () => {
    token      = await login()
    proyectoId = process.env.PROYECTO_ID ?? null
  })

  it('rechaza sin token', async () => {
    const res = await fetch(`${API_URL}/chat`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ pregunta: 'hola', proyecto_id: 'x' }),
    })
    expect(res.status).toBe(401)
  })

  it('rechaza sin proyecto_id', async () => {
    const res = await fetch(`${API_URL}/chat`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body:    JSON.stringify({ pregunta: 'hola' }),
    })
    expect(res.status).toBe(400)
  })

  it('rechaza pregunta vacía', async () => {
    const res = await fetch(`${API_URL}/chat`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body:    JSON.stringify({ pregunta: '', proyecto_id: 'x' }),
    })
    expect(res.status).toBe(400)
  })

  it('rechaza pregunta >500 caracteres', async () => {
    const res = await fetch(`${API_URL}/chat`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body:    JSON.stringify({ pregunta: 'x'.repeat(501), proyecto_id: 'x' }),
    })
    expect(res.status).toBe(400)
  })

  it('devuelve respuesta para pregunta válida', async () => {
    if (!proyectoId) return
    const res = await fetch(`${API_URL}/chat`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body:    JSON.stringify({ pregunta: '¿Cuántos conceptos tiene el proyecto?', proyecto_id: proyectoId }),
    })
    expect(res.status).toBe(200)
    const data = await res.json()
    expect(typeof data.respuesta).toBe('string')
    expect(data.respuesta.length).toBeGreaterThan(0)
  })

  it('proyecto de otra empresa retorna 404', async () => {
    const res = await fetch(`${API_URL}/chat`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body:    JSON.stringify({ pregunta: 'test', proyecto_id: 'proyecto-de-otra-empresa' }),
    })
    expect(res.status).toBe(404)
  })
})
