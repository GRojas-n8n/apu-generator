const { test, expect } = require('@playwright/test')

test.describe('M01 — Autenticación', () => {
  test('login exitoso redirige al dashboard', async ({ page }) => {
    await page.goto('/login')
    await page.fill('[data-testid="email"]', 'admin@demo.com')
    await page.fill('[data-testid="password"]', 'admin123')
    await page.click('[data-testid="btn-login"]')
    await expect(page).toHaveURL(/dashboard/)
    await expect(page.locator('[data-testid="user-name"]')).toBeVisible()
  })

  test('credenciales inválidas muestra error', async ({ page }) => {
    await page.goto('/login')
    await page.fill('[data-testid="email"]', 'admin@demo.com')
    await page.fill('[data-testid="password"]', 'wrongpass')
    await page.click('[data-testid="btn-login"]')
    await expect(page.locator('[data-testid="error-msg"]')).toBeVisible()
    await expect(page).not.toHaveURL(/dashboard/)
  })

  test('acceso directo a dashboard sin sesión redirige a login', async ({ page }) => {
    await page.goto('/dashboard')
    await expect(page).toHaveURL(/login/)
  })

  test('login muestra branding de la empresa', async ({ page }) => {
    await page.goto('/login')
    // El logo y el nombre del sistema deben estar presentes
    await expect(page.locator('[data-testid="sistema-nombre"]')).toBeVisible()
  })

  test('logout limpia sesión y redirige a login', async ({ page }) => {
    await page.goto('/login')
    await page.fill('[data-testid="email"]', 'admin@demo.com')
    await page.fill('[data-testid="password"]', 'admin123')
    await page.click('[data-testid="btn-login"]')
    await page.waitForURL(/dashboard/)
    await page.click('[data-testid="btn-logout"]')
    await expect(page).toHaveURL(/login/)
  })
})
