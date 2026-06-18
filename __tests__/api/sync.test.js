/**
 * Tests de integración M08 — requieren servidor PHP en API_URL.
 */
const API_URL = process.env.API_URL
const skip    = !API_URL ? describe.skip : describe

let token
let conceptoId

async function login() {
  const res = await fetch(`${API_URL}/auth/login`, {
    method:  'POST',
    headers: { 'Content-Type': 'application/json' },
    body:    JSON.stringify({ email: 'admin@demo.com', password: 'admin123' }),
  })
  return (await res.json()).token
}

skip('POST /api/sync — sincronización offline', () => {
  beforeAll(async () => {
    token = await login()
    // Reutiliza conceptoId creado en proyectos.test.js si está disponible
    // En CI, se debe proveer CONCEPTO_ID como env var o crear uno aquí
    conceptoId = process.env.CONCEPTO_ID ?? null
  })

  it('rechaza sin token', async () => {
    const res = await fetch(`${API_URL}/sync`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ cambios: [] }),
    })
    expect(res.status).toBe(401)
  })

  it('rechaza array vacío', async () => {
    const res = await fetch(`${API_URL}/sync`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body:    JSON.stringify({ cambios: [] }),
    })
    expect(res.status).toBe(400)
  })

  it('retorna synced con concepto_id válido — accion validado', async () => {
    if (!conceptoId) return
    const res = await fetch(`${API_URL}/sync`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body:    JSON.stringify({
        cambios: [{
          uuid:        'test-uuid-001',
          concepto_id: conceptoId,
          accion:      'validado',
          data:        {},
          timestamp:   new Date().toISOString(),
        }],
      }),
    })
    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data.synced).toContain('test-uuid-001')
    expect(data.conflicts).toHaveLength(0)
  })

  it('retorna conflicts cuando concepto_id no existe', async () => {
    const res = await fetch(`${API_URL}/sync`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body:    JSON.stringify({
        cambios: [{
          uuid:        'test-uuid-002',
          concepto_id: 'concepto-que-no-existe',
          accion:      'validado',
          data:        {},
          timestamp:   new Date().toISOString(),
        }],
      }),
    })
    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data.conflicts).toContain('test-uuid-002')
  })

  it('marca pending_review cuando el cambio tiene más de 7 días', async () => {
    if (!conceptoId) return
    const hace8Dias = new Date(Date.now() - 8 * 86400 * 1000).toISOString()
    const res = await fetch(`${API_URL}/sync`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body:    JSON.stringify({
        cambios: [{
          uuid:        'test-uuid-003',
          concepto_id: conceptoId,
          accion:      'validado',
          data:        {},
          timestamp:   hace8Dias,
        }],
      }),
    })
    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data.pending_review).toContain('test-uuid-003')
  })
})
