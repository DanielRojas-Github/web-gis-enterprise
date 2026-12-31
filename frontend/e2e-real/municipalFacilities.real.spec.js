import { expect, test } from '@playwright/test'
import process from 'node:process'

const username = process.env.E2E_USERNAME || 'demo-editor'
const password = process.env.E2E_PASSWORD || 'editor-demo-only'

test('reader can consult facilities but cannot write, and logout invalidates the session', async ({ page }) => {
  await page.goto('/login')
  const loginButton = page.getByRole('button', { name: /Continuar con inicio de sesión/i })
  await expect(loginButton).toBeEnabled({ timeout: 15000 })
  await loginButton.click()
  await page.locator('input[name="username"]').fill(process.env.E2E_READER_USERNAME || 'demo-viewer')
  await page.locator('input[name="password"]').fill(process.env.E2E_READER_PASSWORD || 'viewer-demo-only')
  await page.getByRole('button', { name: /sign in/i }).click()
  await page.waitForURL(/localhost:4173\/dashboard/)

  await page.goto('/maps')
  await expect(page.getByText('Tu rol permite consultar la capa, pero no editar equipamientos.')).toBeVisible()
  await expect(page.getByLabel('Nombre')).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Ubicar en el mapa' })).toHaveCount(0)

  const apiUrl = 'http://localhost:3000'
  const facilities = await page.request.get(`${apiUrl}/api/public-facilities`)
  expect(facilities.status()).toBe(200)
  const writeAttempt = await page.request.post(`${apiUrl}/api/public-facilities`, {
    headers: { Origin: 'http://localhost:4173' },
    data: {},
  })
  expect(writeAttempt.status()).toBe(403)

  for (const endpoint of ['/health', '/ready']) {
    const response = await page.request.get(`${apiUrl}${endpoint}`)
    expect(response.status()).toBe(200)
  }

  await page.getByRole('button', { name: 'Cerrar sesión' }).click()
  await page.waitForURL(/localhost:4173\/login\?logged_out=1/)
  const session = await page.request.get(`${apiUrl}/api/auth/me`)
  expect(session.status()).toBe(401)
  const protectedData = await page.request.get(`${apiUrl}/api/public-facilities`)
  expect(protectedData.status()).toBe(401)
})

test('authenticates with Keycloak and persists a municipal facility in PostGIS', async ({ page }) => {
  let createdId = null

  try {
    await page.goto('/login')
    const loginButton = page.getByRole('button', { name: /Continuar con inicio de sesión/i })
    await expect(loginButton).toBeEnabled({ timeout: 15000 })
    await loginButton.click()

    await page.locator('input[name="username"]').fill(username)
    await page.locator('input[name="password"]').fill(password)
    await page.getByRole('button', { name: /sign in/i }).click()
    await page.waitForURL(/localhost:4173\/dashboard/)

    await page.goto('/maps')
    await expect(page.getByRole('heading', { name: 'Equipamientos públicos' })).toBeVisible()
    await page.getByLabel('Nombre').fill('Biblioteca E2E PostGIS')
    await page.getByLabel('Tipo').selectOption('library')
    await page.getByRole('button', { name: 'Ubicar en el mapa' }).click()
    await expect(page.getByRole('status').filter({ hasText: 'Haz clic en el mapa' })).toBeVisible()

    const map = page.locator('.leaflet-container')
    const bounds = await map.boundingBox()
    if (!bounds) throw new Error('The map is not visible')

    const [createResponse] = await Promise.all([
      page.waitForResponse((response) => (
        response.url().endsWith('/api/public-facilities') &&
        response.request().method() === 'POST'
      )),
      page.mouse.click(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2),
    ])
    expect(createResponse.status()).toBe(201)
    const createdPayload = await createResponse.json()
    createdId = createdPayload.data.id
    await expect(page.getByText('Equipamiento guardado en PostGIS.')).toBeVisible()

    await page.reload()
    const facilityMarker = page.locator('.leaflet-marker-icon')
    await expect(facilityMarker).toHaveCount(1)
    await facilityMarker.click()
    await expect(page.getByText(`Editando equipamiento #${createdId}`)).toBeVisible()

    await page.getByLabel('Nombre').fill('Biblioteca E2E PostGIS actualizada')
    const [updateResponse] = await Promise.all([
      page.waitForResponse((response) => (
        response.url().endsWith(`/api/public-facilities/${createdId}`) &&
        response.request().method() === 'PUT'
      )),
      page.getByRole('button', { name: 'Guardar cambios' }).click(),
    ])
    expect(updateResponse.status()).toBe(200)
    await expect(page.getByText('Equipamiento actualizado.')).toBeVisible()

    page.once('dialog', (dialog) => dialog.accept())
    const [deleteResponse] = await Promise.all([
      page.waitForResponse((response) => (
        response.url().endsWith(`/api/public-facilities/${createdId}`) &&
        response.request().method() === 'DELETE'
      )),
      page.locator('.municipal-facility-editor').getByRole('button', {
        name: 'Eliminar',
        exact: true,
      }).click(),
    ])
    expect(deleteResponse.status()).toBe(200)
    createdId = null
    await expect(page.getByText('Equipamiento eliminado.')).toBeVisible()
  } finally {
    if (createdId) {
      await page.request.delete(
        `http://localhost:3000/api/public-facilities/${createdId}`,
        { headers: { Origin: 'http://localhost:4173' } },
      )
    }
  }
})
