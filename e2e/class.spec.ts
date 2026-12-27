import type { BrowserContext, Page } from '@playwright/test'
import { button, enterLab, expect, expectAccessible, expectNoOverflow, explainWell, finishTransfer, heading, radio, runTrial, test, type Pick } from './helpers'

const shots = process.env.SHOT_DIR
const shot = async (page: Page, name: string) => {
  if (shots) await page.screenshot({ path: `${shots}/${name}.png`, fullPage: true })
}

async function startClass(page: Page): Promise<string> {
  await page.goto('/#class')
  await button(page, 'Start a class').click()
  await expect(heading(page, 'Class vote')).toBeVisible()
  return (await page.locator('.code').innerText()).trim()
}
async function vote(page: Page, pick: Pick, reason: RegExp) {
  await expect(heading(page, 'Which is greater?')).toBeVisible({ timeout: 20_000 })
  await page.locator('.radio-cards').getByRole('radio').nth({ left: 0, equal: 1, right: 2 }[pick]).check()
  await radio(page, 'Sure').check()
  await button(page, 'Next: my reason').click()
  await radio(page, reason).check()
  await button(page, 'Send my answer').click()
  await expect(heading(page, 'Answer sent')).toBeFocused()
}
async function join(context: BrowserContext, code: string): Promise<Page> {
  const page = await context.newPage()
  await page.goto(`/#join=${code}`)
  await button(page, 'Join').click()
  await expect(heading(page, 'Which is greater?')).toBeVisible()
  return page
}

test('one teacher and six learners vote twice', async ({ page, browser, baseURL }) => {
  test.setTimeout(120_000)
  const code = await startClass(page)
  await expect(page.getByRole('img', { name: /QR code/ })).toBeVisible()
  await expect(button(page, 'Show results')).toBeDisabled()
  await expectAccessible(page)
  await shot(page, 'class-open')
  const bodies: string[] = []
  page.on('response', async (response) => {
    if (response.url().endsWith('/state')) bodies.push(await response.text().catch(() => ''))
  })

  const contexts = await Promise.all(Array.from({ length: 6 }, () => browser.newContext({ baseURL })))
  const learners = await Promise.all(contexts.map((context) => join(context, code)))
  const [first] = learners as [Page]
  const reasons = [/fifty-sixths/, /fifty-sixths/, /fifty-sixths/, /tops, then bottoms/, /tops, then bottoms/, /missing pieces/]
  for (const [i, learner] of learners.entries()) await vote(learner, i === 5 ? 'equal' : 'left', reasons[i] as RegExp)
  await expectAccessible(first)
  await shot(first, 'class-learner-wait')

  await expect(page.locator('.received')).toContainText('6 of 6', { timeout: 20_000 })
  expect(bodies.join()).not.toMatch(/digits|units|gap/)
  await button(first, 'Change my answer').click()
  await vote(first, 'left', /tops, then bottoms/)

  await button(page, 'Show results').click()
  await expect(heading(page, 'What the class chose')).toBeFocused()
  await expect(page.locator('.key-split')).toContainText('2 selected a valid reason and 3 did not.')
  await expect(page.locator('.discuss')).toContainText('Some of you looked at the larger numbers.')
  await expect(heading(first, 'Look at the class board')).toBeVisible({ timeout: 20_000 })
  await expect(first.locator('main')).not.toContainText(/selected a valid reason/)
  await expectAccessible(page)
  await shot(page, 'class-results')

  await page.reload()
  await expect(heading(page, 'What the class chose')).toBeVisible()
  await button(page, 'Vote again').click()
  await expect(heading(page, 'Second vote').first()).toBeVisible()
  for (const learner of learners) await vote(learner, 'left', /fifty-sixths/)
  await expect(page.locator('.received')).toContainText('6 of 6', { timeout: 20_000 })
  await button(page, 'Show results').click()
  await expect(page.locator('.key-split')).toHaveCount(2)
  await expect(page.locator('.key-split').last()).toContainText('6 selected a valid reason.')
  await expectNoOverflow(page)
  await shot(page, 'class-two-votes')

  await button(page, 'End class').click()
  await button(page, 'End class and delete votes').click()
  await expect(page.getByText('The class has ended, and its votes are deleted.')).toBeVisible()
  expect(await page.evaluate(() => sessionStorage.length)).toBe(0)
  await expect(heading(first, 'This class is not open')).toBeVisible({ timeout: 20_000 })
  await Promise.all(contexts.map((context) => context.close()))
})

test.describe('when something goes wrong', () => {
  test.use({ expected: /status of (4|5)\d\d|ERR_FAILED|\/api\/|^failed: .*ClassPage/ })

  test('wrong, blocked and slow requests are explained @essential', async ({ page }) => {
    await page.goto('/#join=CDF346')
    await button(page, 'Join').click()
    await expect(page.getByRole('alert')).toContainText('That class is not open.')
    await expect(page.getByLabel('Class code')).toBeFocused()
    await page.route('**/api/**', (route) => route.abort())
    await button(page, 'Join').click()
    await expect(page.getByRole('alert')).toContainText('can’t reach the class')
    await page.unroute('**/api/**')
    await page.route('**/api/**', (route) =>
      route.fulfill({ status: 429, headers: { 'Retry-After': '30' }, json: { error: { code: 'slow_down', message: 'Please try again later.' } } }))
    await button(page, 'Join').click()
    await expect(page.getByRole('alert')).toContainText('Please try again later.')
    await expectAccessible(page)
    await page.goto('/#class')
    await button(page, 'See a sample class').click()
    await expect(page.locator('.key-split')).toContainText('11 selected a valid reason and 7 did not.')
  })

  for (const [name, respond] of [
    ['blocked', undefined], ['failing', { status: 500, body: '<html>' }], ['limited', { status: 429, body: '{}' }],
  ] as const) {
    test(`the lesson finishes when the server is ${name}`, async ({ page }) => {
      await page.route('**/api/**', (route) => (respond ? route.fulfill(respond) : route.abort()))
      await enterLab(page)
      await runTrial(page, 7, 'right', 'You split them')
      await explainWell(page)
      await finishTransfer(page)
    })
  }

  test('the class screen can be opened again after a failed download', async ({ page }) => {
    await page.goto('/')
    await page.route('**/assets/ClassPage*', (route) => route.abort())
    await page.getByRole('link', { name: 'Class' }).click()
    await expect(page.getByRole('alert')).toContainText('Your lesson still works.')
    await expectAccessible(page)
    await page.unroute('**/assets/ClassPage*')
    await button(page, 'Try again').click()
    await expect(button(page, 'Start a class')).toBeVisible()
  })
})

test('the sample class runs in the browser alone @essential', async ({ page }, info) => {
  const requests: string[] = []
  page.on('request', (request) => requests.push(new URL(request.url()).pathname))
  await page.goto('/#sample')
  await expect(page.getByText('Sample data, not real students')).toBeVisible()
  await button(page, 'Vote again').click()
  await expect(page.locator('.round')).toHaveCount(2)
  await expect(page.getByText('Sample data, not real students')).toBeVisible()
  await expectNoOverflow(page)
  await expectAccessible(page)
  if (info.project.name !== 'webkit') await shot(page, `${info.project.name}-sample`)
  expect(requests.filter((path) => path.startsWith('/api'))).toEqual([])
  await page.emulateMedia({ media: 'print' })
  await expect(page.getByText('Sample data, not real students')).toBeVisible()
  await expect(button(page, 'Print this board')).toBeHidden()
})

for (const width of [320, 390, 768, 1440]) {
  test(`class screens fit at ${width} pixels @layout`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    for (const hash of ['class', 'sample', 'join=CDF346']) {
      await page.goto(`/#${hash}`)
      await expect(page.locator('main h1')).not.toHaveText('Sample class')
      await expect(page.locator('main button').first()).toBeVisible()
      if (hash === 'class') await radio(page, 'My own pair').check()
      await expectNoOverflow(page)
      const small = await page.locator('main button:visible, main select:visible, main input[type=text]:visible, main label.radio-option:visible, header a:visible').evaluateAll((items) =>
        items.filter((item) => item.getBoundingClientRect().height < 43.5 || item.getBoundingClientRect().width < 43.5).map((i) => i.outerHTML))
      expect(small).toEqual([])
      await shot(page, `${hash.replace(/=.*/, '')}-${width}`)
    }
    await page.evaluate(() => (document.documentElement.style.fontSize = '200%'))
    await expectNoOverflow(page)
  })
}
