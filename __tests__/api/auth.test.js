/**
 * Tests de integración para M01 Auth endpoints.
 * Requieren servidor PHP activo en API_URL.
 * Ejecutar con: API_URL=https://tu-host.com npx jest auth
 */
const API_URL = process.env.API_URL

const skip = !API_URL ? describe.skip : describe

skip('POST /api/auth/login', () => {
  it('devuelve token y datos de empresa con credenciales válidas', async () => {
    const res = await fetch(`${API_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@demo.com', password: 'admin123' }),
    })
    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data.token).toBeDefined()
    expect(data.user.rol).toBeDefined()
    expect(data.empresa.nombre).toBeDefined()
  })

  it('devuelve 401 con credenciales inválidas', async () => {
    const res = await fetch(`${API_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@demo.com', password: 'wrongpass' }),
    })
    expect(res.status).toBe(401)
  })

  it('devuelve 400 si falta email', async () => {
    const res = await fetch(`${API_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: 'test' }),
    })
    expect(res.status).toBe(400)
  })
})

skip('GET /api/auth/me', () => {
  let token

  beforeAll(async () => {
    const res  = await fetch(`${API_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@demo.com', password: 'admin123' }),
    })
    const data = await res.json()
    token      = data.token
  })

  it('devuelve perfil con token válido', async () => {
    const res = await fetch(`${API_URL}/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data.user.email).toBe('admin@demo.com')
    expect(data.empresa).toBeDefined()
  })

  it('devuelve 401 sin token', async () => {
    const res = await fetch(`${API_URL}/auth/me`)
    expect(res.status).toBe(401)
  })

  it('devuelve 401 con token inválido', async () => {
    const res = await fetch(`${API_URL}/auth/me`, {
      headers: { Authorization: 'Bearer token.invalido.firma' },
    })
    expect(res.status).toBe(401)
  })
})

skip('GET /api/empresa/branding', () => {
  it('devuelve branding sin autenticación', async () => {
    const res = await fetch(`${API_URL}/empresa/branding`)
    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data.color_primario).toBeDefined()
    expect(data.sistema_nombre).toBeDefined()
  })
})
