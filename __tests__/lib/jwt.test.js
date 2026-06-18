/**
 * Tests unitarios para el helper JWT del lado cliente (lib/auth.js).
 * La verificación de firma es responsabilidad del servidor PHP;
 * aquí probamos decodificación, expiración y extracción de payload.
 */
import { decodeToken, isTokenExpired, getPayload } from '@/lib/auth'

const MOCK_PAYLOAD = { user_id: 'abc', empresa_id: 'xyz', rol: 'analista', nombre: 'Test User' }

function makeToken(payload) {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))
  const body   = btoa(JSON.stringify({ ...payload, iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + 3600 }))
  return `${header}.${body}.fakesig`
}

function makeExpiredToken(payload) {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))
  const body   = btoa(JSON.stringify({ ...payload, iat: 1000, exp: 1001 }))
  return `${header}.${body}.fakesig`
}

describe('decodeToken', () => {
  it('devuelve null para token vacío', () => {
    expect(decodeToken('')).toBeNull()
    expect(decodeToken(null)).toBeNull()
    expect(decodeToken(undefined)).toBeNull()
  })

  it('devuelve null para token malformado (no 3 partes)', () => {
    expect(decodeToken('abc.def')).toBeNull()
    expect(decodeToken('solo')).toBeNull()
  })

  it('extrae el payload correctamente', () => {
    const token   = makeToken(MOCK_PAYLOAD)
    const decoded = decodeToken(token)
    expect(decoded).not.toBeNull()
    expect(decoded.user_id).toBe('abc')
    expect(decoded.rol).toBe('analista')
  })

  it('devuelve null si el payload no es JSON válido', () => {
    const bad = 'eyJ.bm90anNvbg.sig'
    expect(decodeToken(bad)).toBeNull()
  })
})

describe('isTokenExpired', () => {
  it('devuelve true para token expirado', () => {
    const token = makeExpiredToken(MOCK_PAYLOAD)
    expect(isTokenExpired(token)).toBe(true)
  })

  it('devuelve false para token vigente', () => {
    const token = makeToken(MOCK_PAYLOAD)
    expect(isTokenExpired(token)).toBe(false)
  })

  it('devuelve true para token nulo/vacío', () => {
    expect(isTokenExpired(null)).toBe(true)
    expect(isTokenExpired('')).toBe(true)
  })
})

describe('getPayload', () => {
  it('devuelve el payload completo con campos esperados', () => {
    const token   = makeToken(MOCK_PAYLOAD)
    const payload = getPayload(token)
    expect(payload).toMatchObject({
      user_id:    expect.any(String),
      empresa_id: expect.any(String),
      rol:        expect.any(String),
      nombre:     expect.any(String),
    })
  })

  it('devuelve null para token inválido', () => {
    expect(getPayload('invalid')).toBeNull()
  })
})
