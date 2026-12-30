import { expect, test } from '@playwright/test'

const featureCollection = (features) => ({
  type: 'FeatureCollection',
  features,
})

const mockIdentity = async (page, { canWrite }) => {
  await page.route('**/api/auth/me', (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({
      success: true,
      user: {
        id: canWrite ? 'e2e-editor' : 'e2e-reader',
        roles: [canWrite ? 'gis-editor' : 'gis-reader'],
        permissions: { canRead: true, canWrite },
      },
    }),
  }))
}

const mockFacilitiesApi = async (page) => {
  const facilities = []
  let nextId = 1

  await page.route('**/api/public-facilities', async (route) => {
    const request = route.request()

    if (request.method() === 'GET') {
      await route.fulfill({
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: featureCollection(facilities) }),
      })
      return
    }

    if (request.method() === 'POST') {
      const body = request.postDataJSON()
      const id = nextId++
      const feature = {
        type: 'Feature',
        id,
        properties: {
          id,
          name: body.name,
          facilityType: body.facilityType,
          status: body.status,
          managingDepartment: body.managingDepartment,
        },
        geometry: body.geometry,
      }
      facilities.push(feature)
      await route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: feature }),
      })
      return
    }

    await route.fulfill({ status: 405, body: 'Method not allowed' })
  })

  await page.route('**/api/public-facilities/*', async (route) => {
    const request = route.request()
    const id = Number(new URL(request.url()).pathname.split('/').at(-1))
    const index = facilities.findIndex((facility) => facility.id === id)

    if (request.method() === 'PUT' && index !== -1) {
      const body = request.postDataJSON()
      const current = facilities[index]
      const updated = {
        ...current,
        properties: {
          id,
          name: body.name,
          facilityType: body.facilityType,
          status: body.status,
          managingDepartment: body.managingDepartment,
        },
        geometry: body.geometry,
      }
      facilities[index] = updated
      await route.fulfill({
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: updated }),
      })
      return
    }

    if (request.method() === 'DELETE' && index !== -1) {
      facilities.splice(index, 1)
      await route.fulfill({
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: { id } }),
      })
      return
    }

    await route.fulfill({ status: 404, body: 'Facility not found' })
  })

  return facilities
}

const blockExternalMapTiles = async (page) => {
  await page.route('https://*.tile.openstreetmap.org/**', (route) => route.abort())
}

test('redirects unauthenticated visitors to the login page', async ({ page }) => {
  await page.route('**/api/auth/me', (route) => route.fulfill({
    status: 401,
    contentType: 'application/json',
    body: JSON.stringify({ success: false }),
  }))

  await page.goto('/maps')

  await expect(page).toHaveURL(/\/login$/)
  await expect(page.getByRole('heading', { name: 'Iniciar sesión' })).toBeVisible()
})

test('lets a GIS reader view facilities without edit controls', async ({ page }) => {
  await blockExternalMapTiles(page)
  await mockIdentity(page, { canWrite: false })
  await mockFacilitiesApi(page)

  await page.goto('/maps')

  await expect(page.getByRole('heading', { name: 'Equipamientos públicos' })).toBeVisible()
  await expect(page.getByText('Tu rol permite consultar la capa, pero no editar equipamientos.')).toBeVisible()
  await expect(page.getByLabel('Nombre')).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Ubicar en el mapa' })).toHaveCount(0)
})

test('creates, reloads, edits, and deletes a municipal facility', async ({ page }) => {
  await blockExternalMapTiles(page)
  await mockIdentity(page, { canWrite: true })
  const facilities = await mockFacilitiesApi(page)
  page.on('dialog', (dialog) => dialog.accept())

  await page.goto('/maps')
  await expect(page.getByRole('heading', { name: 'Equipamientos públicos' })).toBeVisible()
  await page.getByLabel('Nombre').fill('Biblioteca de prueba')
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
  await expect(page.getByText('Equipamiento guardado en PostGIS.')).toBeVisible()
  expect(facilities).toHaveLength(1)

  await page.reload()
  const facilityMarker = page.locator('.leaflet-marker-icon')
  await expect(facilityMarker).toHaveCount(1)
  await facilityMarker.click()
  await expect(page.getByText('Editando equipamiento #1')).toBeVisible()

  await page.getByLabel('Nombre').fill('Biblioteca central')
  const [updateResponse] = await Promise.all([
    page.waitForResponse((response) => (
      response.url().endsWith('/api/public-facilities/1') &&
      response.request().method() === 'PUT'
    )),
    page.getByRole('button', { name: 'Guardar cambios' }).click(),
  ])
  expect(updateResponse.status()).toBe(200)
  await expect(page.getByText('Equipamiento actualizado.')).toBeVisible()
  expect(facilities[0].properties.name).toBe('Biblioteca central')

  const [deleteResponse] = await Promise.all([
    page.waitForResponse((response) => (
      response.url().endsWith('/api/public-facilities/1') &&
      response.request().method() === 'DELETE'
    )),
    page.locator('.municipal-facility-editor').getByRole('button', {
      name: 'Eliminar',
      exact: true,
    }).click(),
  ])
  expect(deleteResponse.status()).toBe(200)
  await expect(page.getByText('Equipamiento eliminado.')).toBeVisible()
  expect(facilities).toHaveLength(0)

})
