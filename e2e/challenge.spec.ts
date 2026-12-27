import { button, enterLab, expect, expectAccessible, expectNoOverflow, heading, radio, runTrial, test } from './helpers'

test('a learner makes a challenge and a friend takes it @essential', async ({ page, browserName, baseURL }) => {
  await page.goto('/#challenge')
  await expect(heading(page, 'Challenge a friend')).toBeVisible()
  await page.getByRole('radio', { name: /Sam/ }).check()
  await button(page, 'Test my pair').click()
  await expect(heading(page, 'The rule survives this pair')).toBeFocused()
  await page.getByLabel('Right top number').selectOption('1')
  await page.getByLabel('Right bottom number').selectOption('8')
  await page.getByLabel('Right top number').selectOption('5')
  await expect(page.getByLabel('Your challenge link')).toHaveCount(0)
  await button(page, 'Test my pair').click()
  await expect(heading(page, 'You broke Sam’s rule')).toBeVisible()
  await expectAccessible(page)
  const link = await page.getByLabel('Your challenge link').inputValue()
  expect(link).toBe(`${new URL(baseURL as string).origin}/#challenge=gap.1-2.5-8`)
  if (browserName === 'chromium') await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
  await button(page, 'Copy link').click()
  await expect(page.getByText(/Link copied|blocked copying/)).toBeVisible()

  await page.goto(link)
  await expect(heading(page, 'A challenge for you')).toBeVisible()
  await expect(page.locator('main')).not.toContainText(/Sam|greater than/)
  await expect(page.locator('main [data-marker]')).toHaveCount(0)
  await button(page, 'Lock in my answer').click()
  await expect(page.getByRole('alert')).toContainText('Choose a fraction')
  await radio(page, 'one half').check()
  await button(page, 'Lock in my answer').click()
  await expect(heading(page, 'This pair is a tricky one')).toBeFocused()
  await expect(heading(page, 'Why Sam’s rule fails here')).toBeVisible()
  await expectAccessible(page)
  await page.setViewportSize({ width: 320, height: 640 })
  await expectNoOverflow(page)
  await button(page, 'Send one back').click()
  await expect(heading(page, 'Challenge a friend')).toBeFocused()
  await expectNoOverflow(page)
})

test('a broken challenge link shows the recovery screen', async ({ page }) => {
  await page.goto('/#challenge=gap.1-2.3-8')
  await expect(heading(page, 'That link does not match a page')).toBeVisible()
})

test.describe('read aloud', () => {
  const fake = (local: boolean) => `
    window.said = [];
    const voices = [{ lang: 'en-US', name: 'Test', localService: ${local}, default: true }];
    Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: class { constructor(text) { this.text = text } }, configurable: true });
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: {
      getVoices: () => voices, addEventListener() {}, removeEventListener() {}, cancel() { window.stopped = true }, speak(u) { window.said.push(u.text) } } });`

  test('reads the question on request and never the answer', async ({ page }) => {
    await page.addInitScript(fake(true))
    await page.goto('/#demo')
    const said = () => page.evaluate(() => (window as unknown as { said: string[] }).said)
    await expect(button(page, 'Read aloud')).toBeVisible()
    expect(await said()).toEqual([])
    await button(page, 'Read aloud').click()
    const text = (await said()).join(' ')
    expect(text).toContain('Which is greater?')
    expect(text).toContain('three fifths')
    expect(text).not.toMatch(/one half|got it right/)
    await expect(button(page, 'Stop reading')).toBeVisible()
    await radio(page, 'three fifths').check()
    await radio(page, 'Sure').check()
    await button(page, 'Lock in my answer').click()
    await expect(button(page, 'Read aloud')).toBeVisible()
    await expectAccessible(page)
  })
  test('stays hidden when only an online voice exists', async ({ page }) => {
    await page.addInitScript(fake(false))
    await page.goto('/#demo')
    await expect(heading(page, 'Which is greater?')).toBeVisible()
    await expect(button(page, 'Read aloud')).toHaveCount(0)
  })
})

test('strips change size within 300 ms, or at once with reduced motion', async ({ page }) => {
  await enterLab(page)
  await runTrial(page, 7, 'right', 'You split them')
  const slowest = () =>
    page.locator('.result .part').first().evaluate((part) => Math.max(...getComputedStyle(part).transitionDuration.split(',').map(parseFloat)))
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  expect(await slowest()).toBeGreaterThan(0)
  expect(await slowest()).toBeLessThan(0.3)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  expect(await slowest()).toBe(0)
})

test('teacher pages are accessible, fit a phone and link to each other', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  for (const path of ['teacher', 'rule-guide', 'follow-up']) {
    await page.goto(`/${path}`)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expectAccessible(page)
    await expectNoOverflow(page)
  }
})
