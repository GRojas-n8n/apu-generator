/**
 * Tests de integración M09 — requieren servidor PHP en API_URL.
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

skip('GET /api/actividad — historial de proyecto', () => {
  beforeAll(async () => {
    token      = await login()
    proyectoId = process.env.PROYECTO_ID ?? null
  })

  it('rechaza sin token', async () => {
    const res = await fetch(`${API_URL}/actividad?proyecto_id=x`)
    expect(res.status).toBe(401)
  })

  it('rechaza sin proyecto_id', async () => {
    const res = await fetch(`${API_URL}/actividad`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    expect(res.status).toBe(400)
  })

  it('devuelve items y total para proyecto válido', async () => {
    if (!proyectoId) return
    const res  = await fetch(`${API_URL}/actividad?proyecto_id=${proyectoId}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    expect(res.status).toBe(200)
    const data = await res.json()
    expect(Array.isArray(data.items)).toBe(true)
    expect(typeof data.total).toBe('number')
  })

  it('filtra por accion', async () => {
    if (!proyectoId) return
    const res  = await fetch(`${API_URL}/actividad?proyecto_id=${proyectoId}&accion=ia_genero`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    const data = await res.json()
    expect(data.items.every(i => i.accion === 'ia_genero')).toBe(true)
  })

  it('devuelve "No hay registros aún" implícito — items vacío para proyecto sin actividad', async () => {
    // Crear proyecto nuevo sin actividad
    const pRes = await fetch(`${API_URL}/proyectos`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body:    JSON.stringify({ nombre: 'Proyecto Sin Actividad', fecha_captura: '2026-06-17' }),
    })
    const { id } = await pRes.json()
    const res = await fetch(`${API_URL}/actividad?proyecto_id=${id}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    const data = await res.json()
    expect(data.items).toHaveLength(0)
    expect(data.total).toBe(0)
  })
})
