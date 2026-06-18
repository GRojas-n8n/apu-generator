const { test, expect } = require('@playwright/test')

async function login(page) {
  await page.goto('/login')
  await page.fill('[data-testid="email"]', 'admin@demo.com')
  await page.fill('[data-testid="password"]', 'admin123')
  await page.click('[data-testid="btn-login"]')
  await page.waitForURL(/dashboard/)
}

test.describe('M02 — Catálogo de insumos', () => {
  test.beforeEach(async ({ page }) => {
    await login(page)
    await page.goto('/catalogo')
  })

  test('muestra las 3 pestañas: Materiales, Mano de Obra, Maquinaria', async ({ page }) => {
    await expect(page.locator('[data-testid="tab-materiales"]')).toBeVisible()
    await expect(page.locator('[data-testid="tab-mano-obra"]')).toBeVisible()
    await expect(page.locator('[data-testid="tab-maquinaria"]')).toBeVisible()
  })

  test('agregar material nuevo aparece en la tabla', async ({ page }) => {
    await page.click('[data-testid="tab-materiales"]')
    await page.click('[data-testid="btn-agregar-material"]')
    await page.fill('[data-testid="input-nombre"]', 'Cemento gris 50kg Test E2E')
    await page.fill('[data-testid="input-unidad"]', 'saco')
    await page.fill('[data-testid="input-precio"]', '230')
    await page.click('[data-testid="btn-guardar"]')
    await expect(page.locator('text=Cemento gris 50kg Test E2E')).toBeVisible()
  })

  test('búsqueda textual filtra materiales', async ({ page }) => {
    await page.click('[data-testid="tab-materiales"]')
    await page.fill('[data-testid="search-input"]', 'Cemento')
    await page.waitForTimeout(400)
    const rows = page.locator('[data-testid="material-row"]')
    const count = await rows.count()
    if (count > 0) {
      const firstText = await rows.first().textContent()
      expect(firstText.toLowerCase()).toContain('cemento')
    }
  })

  test('búsqueda semántica retorna resultados relevantes', async ({ page }) => {
    await page.click('[data-testid="tab-materiales"]')
    await page.click('[data-testid="toggle-semantico"]')
    await page.fill('[data-testid="search-input"]', 'block hueco de quince')
    await page.click('[data-testid="btn-buscar"]')
    await expect(page.locator('[data-testid="resultados-semanticos"]')).toBeVisible()
  })

  test('precio <= 0 muestra error de validación', async ({ page }) => {
    await page.click('[data-testid="btn-agregar-material"]')
    await page.fill('[data-testid="input-nombre"]', 'Test precio cero')
    await page.fill('[data-testid="input-unidad"]', 'pieza')
    await page.fill('[data-testid="input-precio"]', '0')
    await page.click('[data-testid="btn-guardar"]')
    await expect(page.locator('[data-testid="error-precio"]')).toBeVisible()
  })
})
