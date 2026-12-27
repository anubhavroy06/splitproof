import AxeBuilder from '@axe-core/playwright'
import { expect, test as base, type Page } from '@playwright/test'

/** Fails any test that logs an error, breaks CSP, or contacts another origin. */
export const test = base.extend<{ watch: undefined; expected: RegExp | null }>({
  /** Problems that a test causes on purpose, such as a blocked request. */
  expected: [null, { option: true }],
  watch: [
    async ({ page, baseURL, expected }, use) => {
      const problems: string[] = []
      const origin = new URL(baseURL as string).origin
      page.on('pageerror', (error) => problems.push(`page error: ${error.message}`))
      page.on('console', (message) => {
        if (message.type() === 'error') problems.push(`console: ${message.text()}`)
      })
      page.on('requestfailed', (request) => problems.push(`failed: ${request.url()}`))
      page.on('request', (request) => {
        if (new URL(request.url()).origin !== origin) problems.push(`foreign origin: ${request.url()}`)
      })
      await use(undefined)
      expect(problems.filter((problem) => !expected?.test(problem))).toEqual([])
    },
    { auto: true },
  ],
})
export { expect }

export type Pick = 'left' | 'right' | 'equal'

export const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name })
export const radio = (page: Page, name: string | RegExp) => page.getByRole('radio', { name, exact: true })
export const heading = (page: Page, name: string | RegExp) => page.getByRole('heading', { name })

export async function enterLab(page: Page, choice = 'three fifths') {
  await page.goto('/#demo')
  await expect(heading(page, 'Which is greater?')).toBeVisible()
  await radio(page, choice).check()
  await radio(page, 'Unsure').check()
  await button(page, 'Lock in my answer').click()
  await expect(page.getByRole('list', { name: 'What each player chose' }).getByText('three fifths')).toHaveCount(2)
  await button(page, 'No, it doesn’t').click()
  await button(page, 'Design a test').click()
  await expect(heading(page, 'Can you break one of their rules?')).toBeVisible()
}

export async function runTrial(page: Page, k: number, prediction: Pick, result: string) {
  await radio(page, String(k)).check()
  await expect(page.locator('.result [data-marker]')).toHaveCount(0)
  const set = page.getByRole('radiogroup', { name: /Your prediction/ })
  await set.getByRole('radio').nth({ left: 0, equal: 1, right: 2 }[prediction]).check()
  await button(page, 'Test my prediction').click()
  await expect(page.locator('.result h2')).toHaveText(result)
  await expect(page.locator('.result h2')).toBeFocused()
}

export async function explainWell(page: Page) {
  await button(page, 'Explain why it changed').click()
  await radio(page, /compared each with one half/).check()
  await button(page, 'Check my reason').click()
  await expect(heading(page, 'That reason works')).toBeVisible()
  await button(page, 'Try fresh fractions').click()
}

export async function answerItem(
  page: Page, number: number, pick: Pick, reason: RegExp,
  words = (current: Page) => button(current, 'Skip').click(),
) {
  await expect(heading(page, `On your own: ${number} of 3`)).toBeVisible()
  await expect(page.locator('[data-marker]')).toHaveCount(0)
  await page
    .getByRole('radiogroup', { name: 'Which is greater?' })
    .getByRole('radio')
    .nth({ left: 0, equal: 1, right: 2 }[pick])
    .check()
  await radio(page, 'Sure').check()
  await button(page, 'Lock my choice').click()
  if (number === 2) {
    await expect(page.getByText(/fifty-sixths/)).toHaveCount(0)
    await words(page)
  }
  await radio(page, reason).check()
  await button(page, 'Save my reason').click()
}

export const VALID = [/compared each with one half/, /renamed both in fifty-sixths/, /simplified both fractions/] as const

export async function finishTransfer(page: Page) {
  await answerItem(page, 1, 'right', VALID[0])
  await answerItem(page, 2, 'left', VALID[1])
  await answerItem(page, 3, 'equal', VALID[2])
  await expect(heading(page, 'Your three answers')).toBeVisible()
  await button(page, 'See my evidence').click()
  await expect(heading(page, 'My evidence')).toBeVisible()
}

export async function expectCounts(page: Page, correct: number, justified: number, completed = 3) {
  const counts = page.locator('.counts dd')
  await expect(counts.nth(0)).toHaveText(`${correct} of ${completed}`)
  await expect(counts.nth(1)).toHaveText(`${justified} of ${completed}`)
}

export async function expectAccessible(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.map(({ id, impact, nodes }) => `${impact} ${id}: ${nodes[0]?.html}`)).toEqual([])
}

export async function expectNoOverflow(page: Page) {
  const excess = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(excess).toBeLessThanOrEqual(0)
  // A sentence laid out as a grid puts each fraction on its own line.
  const broken = await page.locator('main p:visible').evaluateAll((items) =>
    items
      .filter((item) => getComputedStyle(item).display === 'grid' && item.childElementCount > 0)
      .filter((item) => [...item.childNodes].some((node) => node.nodeType === 3 && node.nodeValue?.trim()))
      .map((item) => item.outerHTML),
  )
  expect(broken).toEqual([])
}
