/**
 * Tests unitarios para el helper de marca blanca (lib/whitelabel.js).
 * Verifica que las variables CSS se inyectan correctamente en :root.
 */
import { applyBranding, resetBranding, DEFAULT_BRANDING } from '@/lib/whitelabel'

describe('applyBranding', () => {
  beforeEach(() => {
    document.documentElement.style.cssText = ''
  })

  it('aplica color_primario como variable CSS', () => {
    applyBranding({ color_primario: '#ff5733', sistema_nombre: 'MiSistema', logo_url: null })
    expect(document.documentElement.style.getPropertyValue('--color-primario')).toBe('#ff5733')
  })

  it('aplica sistema_nombre como variable CSS', () => {
    applyBranding({ color_primario: '#1e293b', sistema_nombre: 'Constructora XYZ', logo_url: null })
    expect(document.documentElement.style.getPropertyValue('--sistema-nombre')).toBe('"Constructora XYZ"')
  })

  it('aplica logo_url si existe', () => {
    applyBranding({ color_primario: '#000', sistema_nombre: 'Test', logo_url: 'https://example.com/logo.png' })
    expect(document.documentElement.style.getPropertyValue('--logo-url')).toContain('example.com/logo.png')
  })

  it('usa DEFAULT_BRANDING cuando la data está incompleta', () => {
    applyBranding({})
    expect(document.documentElement.style.getPropertyValue('--color-primario')).toBe(DEFAULT_BRANDING.color_primario)
  })

  it('no lanza error si data es null', () => {
    expect(() => applyBranding(null)).not.toThrow()
  })
})

describe('resetBranding', () => {
  it('restaura los valores por defecto', () => {
    applyBranding({ color_primario: '#ff0000', sistema_nombre: 'Custom', logo_url: null })
    resetBranding()
    expect(document.documentElement.style.getPropertyValue('--color-primario')).toBe(DEFAULT_BRANDING.color_primario)
  })
})
