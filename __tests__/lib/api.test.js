/**
 * Tests unitarios para el cliente HTTP (lib/api.js).
 * Verifica construcción de headers, manejo de errores y refresh de token.
 */
import { buildHeaders, apiFetch } from '@/lib/api'

describe('buildHeaders', () => {
  it('incluye Content-Type JSON siempre', () => {
    const h = buildHeaders(null)
    expect(h['Content-Type']).toBe('application/json')
  })

  it('incluye Authorization si hay token', () => {
    const h = buildHeaders('my-token')
    expect(h['Authorization']).toBe('Bearer my-token')
  })

  it('omite Authorization si token es null', () => {
    const h = buildHeaders(null)
    expect(h['Authorization']).toBeUndefined()
  })
})

describe('apiFetch — manejo de errores', () => {
  beforeEach(() => {
    global.fetch = jest.fn()
  })
  afterEach(() => {
    jest.restoreAllMocks()
  })

  it('devuelve los datos del response si status 200', async () => {
    global.fetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({ id: '1', nombre: 'Test' }),
    })
    const data = await apiFetch('/insumos/materiales', { token: null })
    expect(data.nombre).toBe('Test')
  })

  it('lanza error con mensaje del servidor si response no es ok', async () => {
    global.fetch.mockResolvedValueOnce({
      ok: false,
      status: 422,
      json: async () => ({ error: 'Precio inválido' }),
    })
    await expect(apiFetch('/insumos/materiales', { token: 'tok', method: 'POST', data: {} }))
      .rejects.toThrow('Precio inválido')
  })

  it('lanza error genérico si la respuesta no tiene campo error', async () => {
    global.fetch.mockResolvedValueOnce({
      ok: false,
      status: 500,
      json: async () => ({}),
    })
    await expect(apiFetch('/algo', { token: null })).rejects.toThrow()
  })
})
