import type { Page } from '@playwright/test'
import { VALID, answerItem, button, enterLab, expect, expectAccessible, expectNoOverflow, explainWell, heading, runTrial, test } from './helpers'

const field = (page: Page) => page.getByRole('textbox', { name: 'My explanation' })

async function openCheck(page: Page) {
  await enterLab(page)
  await runTrial(page, 7, 'right', 'You split them')
  await explainWell(page)
  await answerItem(page, 1, 'right', VALID[0])
  await answerItem(page, 2, 'left', VALID[1], async () => {
    await page.getByRole('textbox').fill('both are missing 3 <b>x</b>')
    await button(page, 'Save my words').click()
  })
  await expect(button(page, 'Check my explanation')).toHaveCount(0)
  await answerItem(page, 3, 'equal', VALID[2])
  await expect(heading(page, 'Your three answers')).toBeVisible()
  await button(page, 'Check my explanation').click()
  await expect(field(page)).toBeFocused()
  await expect(field(page)).toHaveValue('both are missing 3 <b>x</b>')
}

const health = (page: Page, ai: boolean) =>
  page.route('**/api/health', (route) => route.fulfill({ json: { buildId: 'x', ai, classes: true } }))

test.describe('explanation check', () => {
  test.use({ expected: /status of (4|5)\d\d|ERR_FAILED|\/api\// })

  test('checks number steps on the device when AI is off or unreachable', async ({ page }) => {
    const sent: string[] = []
    page.on('request', (request) => request.url().endsWith('/api/reason') && sent.push(request.url()))
    await page.route('**/api/**', (route) => route.abort())
    await openCheck(page)
    await expect(page.getByText(/Nothing is sent/)).toBeVisible()
    await button(page, 'Check my number steps').click()
    await expect(page.getByText(/no number step to check/)).toBeVisible()
    await field(page).fill('5/8 = 30/56 so it is bigger')
    await button(page, 'Check my number steps').click()
    await expect(page.getByText('Check this step:')).toBeVisible()
    await expectAccessible(page)
    await page.setViewportSize({ width: 320, height: 700 })
    await expectNoOverflow(page)
    await field(page).fill('5/8 = 35/56')
    await button(page, 'Check my number steps').click()
    await expect(page.getByText(/It cannot judge the rest/)).toBeVisible()
    expect(sent).toEqual([])
  })

  test('shows written feedback, takes it back, and stays calm on failure', async ({ page }) => {
    const bodies: unknown[] = []
    let answer: { status?: number; json: unknown } = { json: { feedback: 'gap', step: null } }
    await health(page, true)
    await page.route('**/api/reason', (route) => {
      bodies.push(route.request().postDataJSON())
      return route.fulfill(answer)
    })
    await openCheck(page)
    const check = button(page, 'Check my reasoning')
    await expect(page.getByText(/This sends your words to Cloudflare/)).toBeVisible()
    await field(page).fill('mail me@school.org')
    await check.click()
    await expect(page.getByText(/looks like an email address/)).toBeVisible()
    expect(bodies).toEqual([])
    await field(page).fill('both are missing 3')
    await check.click()
    await expect(page.getByText(/sounds like counting missing pieces/)).toBeVisible()
    expect(bodies).toEqual([{ pair: [{ n: 5, d: 8 }, { n: 4, d: 7 }], text: 'both are missing 3' }])
    await expectAccessible(page)
    await button(page, 'That’s not what I meant').click()
    await expect(page.getByText(/sounds like counting/)).toHaveCount(0)
    answer = { status: 503, json: { error: { code: 'resting', message: 'x' } } }
    await check.click()
    await expect(page.getByText(/feedback is resting/)).toBeVisible()
    answer = { status: 429, json: { error: { code: 'slow_down', message: 'x' } } }
    await check.click()
    await expect(page.getByText(/Take a short break/)).toBeVisible()
    await button(page, 'See my evidence').click()
    await expect(heading(page, 'My evidence')).toBeVisible()
  })
})
