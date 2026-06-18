/**
 * E2E — Flujo completo de proyecto
 * Cubre: crear proyecto → procesar IA → validar concepto → exportar
 * Requiere: E2E_BASE_URL apuntando a la URL real con API PHP funcional
 */
const { test, expect } = require('@playwright/test')
const path = require('path')

const FIXTURE_EXCEL = path.join(__dirname, 'fixtures', 'conceptos_test.xlsx')

async function login(page) {
  await page.goto('/login')
  await page.fill('[data-testid="email"]', 'admin@demo.com')
  await page.fill('[data-testid="password"]', 'admin123')
  await page.click('[data-testid="btn-login"]')
  await page.waitForURL(/dashboard/, { timeout: 10000 })
}

// ─── M03/M04 — Crear proyecto y procesar IA ───────────────────────────────────

test.describe('M03/M04 — Crear proyecto y procesar IA', () => {
  let proyectoUrl

  test('crea un proyecto nuevo desde Excel y lo procesa con IA', async ({ page }) => {
    await login(page)
    await page.goto('/proyectos/nuevo')

    // Paso 1: rellenar info del proyecto
    await page.fill('[data-testid="input-nombre"]', 'Proyecto E2E Test')
    await page.fill('[data-testid="input-cliente"]', 'Cliente Test')

    // Subir Excel
    await page.setInputFiles('[data-testid="input-excel"]', FIXTURE_EXCEL)

    // Paso 2: preview de conceptos detectados
    await expect(page.locator('[data-testid="preview-conceptos"]')).toBeVisible()
    const count = await page.locator('[data-testid="preview-row"]').count()
    expect(count).toBeGreaterThan(0)

    // Paso 3: confirmar creación
    await page.click('[data-testid="btn-crear-proyecto"]')
    await page.waitForURL(/proyecto\?id=/, { timeout: 10000 })
    proyectoUrl = page.url()

    // Verifica que la página del proyecto cargó
    await expect(page.locator('[data-testid="concepto-card"]').first()).toBeVisible()
  })

  test('procesa conceptos con IA y muestra costo directo', async ({ page }) => {
    await login(page)
    if (!proyectoUrl) test.skip()
    await page.goto(proyectoUrl)

    // Banner "Procesar con IA" visible porque hay pendientes
    await expect(page.locator('[data-testid="btn-procesar-ia"]')).toBeVisible()
    await page.click('[data-testid="btn-procesar-ia"]')

    // Espera a que al menos 1 concepto tenga costo directo (timeout generoso para IA)
    await expect(page.locator('text=CD:').first()).toBeVisible({ timeout: 60000 })
  })

  test('valida un concepto generado por IA', async ({ page }) => {
    await login(page)
    if (!proyectoUrl) test.skip()
    await page.goto(proyectoUrl)

    // Abre el primer concepto con estado "Generado IA"
    const card = page.locator('[data-testid="concepto-card"]').first()
    await card.click()

    // Espera que cargue el detalle
    await expect(page.locator('[data-testid="btn-validar"]')).toBeVisible({ timeout: 10000 })
    await page.click('[data-testid="btn-validar"]')

    // Confirma validación
    await expect(card.locator('text=Concepto validado ✓')).toBeVisible()
  })

  test('regenera un concepto individual con IA', async ({ page }) => {
    await login(page)
    if (!proyectoUrl) test.skip()
    await page.goto(proyectoUrl)

    const card = page.locator('[data-testid="concepto-card"]').first()
    await card.click()

    // Botón "Regenerar IA" visible en el detalle abierto
    await expect(page.locator('[data-testid="btn-regenerar"]')).toBeVisible({ timeout: 10000 })
    await page.click('[data-testid="btn-regenerar"]')

    // Spinner activo durante regeneración
    await expect(page.locator('text=Regenerando…')).toBeVisible()

    // Vuelve a mostrar datos tras regenerar
    await expect(page.locator('[data-testid="btn-regenerar"]')).toBeEnabled({ timeout: 60000 })
  })
})

// ─── M06 — Exportación ────────────────────────────────────────────────────────

test.describe('M06 — Exportación', () => {
  test.beforeEach(async ({ page }) => {
    await login(page)
  })

  test('botones de exportación aparecen solo cuando hay conceptos validados', async ({ page }) => {
    await page.goto('/proyectos')
    // Entrar a primer proyecto de la lista
    await page.locator('[data-testid="proyecto-row"]').first().click()
    await page.waitForURL(/proyecto\?id=/)

    // Los botones de export están condicionados a tener validados
    const btnPdf  = page.locator('[data-testid="btn-export-pdf"]')
    const btnXlsx = page.locator('[data-testid="btn-export-xlsx"]')
    const btnCsv  = page.locator('[data-testid="btn-export-csv"]')

    const validados = await page.locator('text=Validado').count()
    if (validados === 0) {
      // Si no hay validados los botones deben estar deshabilitados o ausentes
      const pdfDisabled = await btnPdf.isDisabled().catch(() => true)
      expect(pdfDisabled).toBe(true)
    } else {
      await expect(btnPdf).toBeEnabled()
      await expect(btnXlsx).toBeEnabled()
      await expect(btnCsv).toBeEnabled()
    }
  })

  test('descarga PDF genera archivo', async ({ page }) => {
    await page.goto('/proyectos')
    await page.locator('[data-testid="proyecto-row"]').first().click()
    await page.waitForURL(/proyecto\?id=/)

    const btnPdf = page.locator('[data-testid="btn-export-pdf"]')
    const enabled = await btnPdf.isEnabled().catch(() => false)
    if (!enabled) return test.skip()

    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.click('[data-testid="btn-export-pdf"]'),
    ])
    expect(download.suggestedFilename()).toMatch(/\.pdf$/i)
  })
})

// ─── M10 — Chat contextual ────────────────────────────────────────────────────

test.describe('M10 — Chat contextual', () => {
  test.beforeEach(async ({ page }) => {
    await login(page)
    await page.goto('/proyectos')
    await page.locator('[data-testid="proyecto-row"]').first().click()
    await page.waitForURL(/proyecto\?id=/)
  })

  test('botón flotante 💬 es visible en la página del proyecto', async ({ page }) => {
    await expect(page.locator('aria-label=Abrir asistente IA')).toBeVisible()
  })

  test('abre y cierra el panel de chat', async ({ page }) => {
    await page.click('aria-label=Abrir asistente IA')
    await expect(page.locator('text=Asistente IA')).toBeVisible()
    await page.click('aria-label=Abrir asistente IA')
    await expect(page.locator('text=Asistente IA')).not.toBeVisible()
  })

  test('envía una pregunta y recibe respuesta', async ({ page }) => {
    await page.click('aria-label=Abrir asistente IA')
    await page.fill('textarea[placeholder="Escribe tu pregunta…"]', '¿Cuántos conceptos tiene el proyecto?')
    await page.click('button:has-text("Enviar")')

    // Spinner visible
    await expect(page.locator('text=La IA está pensando…')).toBeVisible()

    // Respuesta aparece (timeout 20s)
    await expect(page.locator('.bg-gray-100.text-gray-800').last()).toBeVisible({ timeout: 20000 })
  })
})

// ─── M01 — Autenticación (smoke) ─────────────────────────────────────────────

test.describe('Smoke — Autenticación y navegación', () => {
  test('ruta protegida sin sesión redirige a login', async ({ page }) => {
    await page.goto('/proyecto?id=xxx')
    await expect(page).toHaveURL(/login/)
  })

  test('dashboard carga correctamente tras login', async ({ page }) => {
    await login(page)
    await expect(page.locator('[data-testid="user-name"]')).toBeVisible()
    await expect(page).toHaveURL(/dashboard/)
  })
})
