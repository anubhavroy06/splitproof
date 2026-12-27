import { test as plain } from '@playwright/test'
import { computeBuildId } from '../scripts/build-id.mjs'
import { expect, heading, test } from './helpers'

const expected = process.env.EXPECTED_BUILD_ID ?? computeBuildId()

plain('serves the expected build with the intended headers', async ({ request }) => {
  const page = await request.get('/', { maxRedirects: 0 })
  expect(page.status()).toBe(200)
  const headers = page.headers()
  expect(headers['content-security-policy']).toContain("default-src 'self'; script-src 'self'; style-src 'self'")
  expect(headers['content-security-policy']).toContain("frame-ancestors 'none'")
  expect(headers['x-content-type-options']).toBe('nosniff')
  expect(headers['referrer-policy']).toBe('no-referrer')
  expect(headers['permissions-policy']).toContain('camera=()')
  expect(headers['cache-control']).toMatch(/no-cache|max-age=0/)
  expect(await (await request.get('/version.json')).json()).toEqual({ project: 'splitproof', buildId: expected })

  const html = await page.text()
  const assets = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((match) => match[1] as string)
  expect(assets.length).toBeGreaterThanOrEqual(2)
  for (const asset of assets) {
    const response = await request.get(asset)
    expect(response.headers()['content-type']).toMatch(asset.endsWith('.js') ? /javascript/ : /css/)
    expect(response.headers()['cache-control']).toContain('immutable')
    expect((await request.get(`${asset}.map`)).status()).toBe(404)
  }
  expect((await request.get('/favicon.svg')).headers()['content-type']).toContain('image/svg+xml')
})

plain('missing and private paths return a real 404', async ({ request }) => {
  for (const path of ['/no-such-page', '/assets/missing.js', '/package.json', '/.git/config', '/wrangler.jsonc']) {
    const response = await request.get(path, { maxRedirects: 0 })
    expect(response.status(), path).toBe(404)
    expect(await response.text()).toContain('There is nothing at this address')
  }
})

test('the guide shows this build and links the teacher pages @essential', async ({ page }) => {
  await page.goto('/#guide')
  await expect(page.getByText(`Build ${expected}`)).toBeVisible()
  await page.evaluate(() => document.fonts.ready) // Leaving mid-download would cancel a font request.
  await page.getByRole('link', { name: '20-minute lesson plan' }).click()
  await expect(heading(page, '20-minute lesson plan')).toBeVisible()
  await expect(page.locator('main')).toHaveCSS('max-width', '672px')
})
