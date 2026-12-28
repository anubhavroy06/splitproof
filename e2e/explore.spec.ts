import type { Page } from '@playwright/test'
import { button, enterLab, expect, expectAccessible, expectNoOverflow, heading, radio, runTrial, test } from './helpers'

const shots = process.env.SHOT_DIR
const shot = async (page: Page, name: string) => {
  if (shots) await page.screenshot({ path: `${shots}/${name}.png`, fullPage: true })
}

/** Fixes the random source, so each run knows which rule the player uses. */
async function chooseRule(page: Page, index: number) {
  await page.addInitScript((value) => {
    crypto.getRandomValues = ((array: Uint32Array) => array.fill(value)) as typeof crypto.getRandomValues
  }, Math.floor(((index + 0.5) / 4) * 2 ** 32))
}
async function ask(page: Page, left: [number, number], right: [number, number]) {
  for (const [side, [n, d]] of [['Left', left], ['Right', right]] as const) {
    await page.getByLabel(`${side} bottom number`).selectOption(String(d))
    await page.getByLabel(`${side} top number`).selectOption(String(n))
  }
  await button(page, 'Ask the player').click()
}

for (const { hash, name, tie, split, other } of [
  { hash: 'lab-c', name: 'Sam', tie: 4, split: 5, other: 6 },
  { hash: 'lab-d', name: 'Ravi', tie: 3, split: 4, other: 5 },
]) {
  test(`${name}’s rule breaks`, async ({ page }) => {
    await page.goto(`/#${hash}`)
    await expect(heading(page, 'This step is not open yet')).toBeVisible()
    await enterLab(page)
    await runTrial(page, 7, 'right', 'You split them')
    await page.goto('/#rules')
    await expectAccessible(page)
    await shot(page, `rules-${name}`)
    await button(page, `Test ${name}’s rule`).click()
    await expect(heading(page, `Can you break ${name}’s rule?`)).toBeFocused()
    await runTrial(page, tie, 'equal', `It is a tie, and ${name} missed it`)
    await runTrial(page, other, 'right', 'They chose opposite sides')
    await runTrial(page, split, 'right', 'You split them')
    await expect(page.locator('.vote').nth(1)).toContainText(`${name} chose`)
    await expectAccessible(page)
    await shot(page, `lab-${name}`)
    await button(page, 'Back to the three rules').click()
    await expect(page.getByText('You broke it')).toHaveCount(2)
    await page.goto('/#report')
    await expect(heading(page, `Testing ${name}’s rule`)).toBeVisible()
  })
}

test('a teacher can open every lab from the guide', async ({ page }) => {
  await page.goto('/#guide')
  await button(page, 'Open all three rule labs').click()
  await button(page, 'Test Sam’s rule').click()
  await runTrial(page, 3, 'left', 'They still agree')
  await button(page, 'Show a guided solution').click()
  await expect(page.locator('.worked-steps li')).toHaveCount(3)
  await expect(page.locator('.worked-steps li').last()).toContainText('Sam picks')
})

test('mystery player: marks, an unhelpful test, and a settled case @essential', async ({ page }, info) => {
  await chooseRule(page, 2)
  await page.goto('/#mystery')
  await expect(heading(page, 'Mystery Player').first()).toBeVisible()
  if (info.project.name !== 'webkit') await shot(page, `${info.project.name}-mystery-start`)
  await ask(page, [1, 2], [5, 8])
  await expect(page.locator('.says')).toContainText('one half')
  await expect(page.locator('.answer h3')).toBeFocused()
  await ask(page, [2, 3], [5, 7])
  await expect(page.getByText(/All your remaining suspects would say the same thing/)).toBeVisible()
  await page.getByRole('checkbox', { name: /Fewer missing pieces/ }).check()
  await button(page, 'Check my marks').click()
  await expect(page.locator('.board-status').first()).toContainText('it is still a suspect')
  await page.getByRole('checkbox', { name: /Fewer missing pieces/ }).uncheck()
  await page.getByRole('checkbox', { name: /True size/ }).check()
  await page.getByRole('checkbox', { name: /Larger numbers/ }).check()
  await button(page, 'Check my marks').click()
  await expect(page.locator('.board-status').first()).toContainText('2 suspects are left')
  await ask(page, [5, 6], [7, 9])
  await ask(page, [5, 8], [4, 7])
  await expect(page.locator('.says')).toContainText('They are equal')
  await expect(page.locator('main')).not.toContainText(/uses Fewer|player uses/)
  await button(page, 'Name the rule').click()
  await expect(page.getByRole('alert')).toHaveCount(2)
  await radio(page, 'True size').check()
  await radio(page, /^Test 2/).check()
  await button(page, 'Name the rule').click()
  await expect(page.locator('.board-status').last()).toContainText('Look at test 1')
  await radio(page, 'Fewer missing pieces').check()
  await button(page, 'Name the rule').click()
  await expect(page.locator('.board-status').last()).toContainText(/find the test that settled it/)
  if (info.project.name !== 'webkit') await shot(page, `${info.project.name}-mystery-mid`)
  await radio(page, /^Test 4/).check()
  await button(page, 'Name the rule').click()
  await expect(heading(page, 'Case solved')).toBeFocused()
  await expect(page.locator('main')).toContainText('The mystery player uses Fewer missing pieces')
  await expect(page.locator('main')).toContainText('You used 4 tests')
  await expectNoOverflow(page)
  await expectAccessible(page)
  await button(page, 'Play again').click()
  await expect(heading(page, 'Mystery Player').first()).toBeFocused()
  await expect(page.locator('.mystery-tests')).toHaveCount(0)
})

test('mystery player: the guided solution works for every rule and keeps the rule hidden', async ({ page }) => {
  const seen: string[] = []
  for (const [index, name] of ['True size', 'Larger numbers', 'Fewer missing pieces', 'Smaller bottom number'].entries()) {
    const fresh = await page.context().newPage()
    await chooseRule(fresh, index)
    await fresh.goto('/#mystery')
    seen.push((await fresh.locator('main').innerHTML()).replace(/_r_\w+_/g, ''))
    expect(fresh.url()).not.toMatch(/size|larger|gap|bottom/)
    await ask(fresh, [2, 3], [2, 3])
    await button(fresh, 'Show a guided solution').click()
    await expect(heading(fresh, 'Two pairs that separate every rule')).toBeVisible()
    await expectAccessible(fresh)
    await radio(fresh, name).check()
    for (const number of [2, 3]) {
      await radio(fresh, new RegExp(`^Test ${number}`)).check()
      await button(fresh, 'Name the rule').click()
      if (await heading(fresh, 'Case solved').isVisible()) break
    }
    await expect(heading(fresh, 'Case solved')).toBeVisible()
    await expect(fresh.locator('main')).toContainText('including 2 from the guided solution')
    await fresh.close()
  }
  expect(new Set(seen).size).toBe(1)
})

for (const width of [320, 375, 390, 768, 1024, 1280, 1440]) {
  test(`new screens fit at ${width} pixels @layout`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await chooseRule(page, 0)
    await page.goto('/#mystery')
    await ask(page, [5, 8], [4, 7])
    await button(page, 'Hint: what to test next').click()
    await expect(page.locator('.test-hint')).not.toContainText('One pair that separates')
    await button(page, 'Show me a pair').click()
    await expect(page.locator('.test-hint')).toContainText('One pair that separates')
    await button(page, 'Show a guided solution').click()
    await expectNoOverflow(page)
    const small = await page.locator('main button:visible, main select:visible, main label:visible, header a:visible').evaluateAll((items) =>
      items.filter((item) => item.getBoundingClientRect().height < 43.5 || item.getBoundingClientRect().width < 43.5).map((i) => i.outerHTML),
    )
    expect(small).toEqual([])
    await shot(page, `mystery-${width}`)
    await page.goto('/#practice')
    await page.getByRole('radio', { name: 'Equal' }).check()
    await button(page, 'Lock my choice').click()
    await button(page, 'Prove it step by step').click()
    await page.getByRole('radio', { name: 'Make equal-sized pieces' }).check()
    await expectNoOverflow(page)
    await shot(page, `practice-${width}`)
    await page.goto('/#guide')
    await button(page, 'Open all three rule labs').click()
    await expectNoOverflow(page)
    await shot(page, `rules-${width}`)
    await page.evaluate(() => (document.documentElement.style.fontSize = '200%'))
    await expectNoOverflow(page)
    for (const path of ['demo', 'lab', 'mystery', 'challenge', 'class']) {
      await page.goto(`/#${path}`)
      await expect(page.locator('main h1')).toBeVisible()
      await expectNoOverflow(page)
    }
  })
}

test('the first screen leads to every other activity and gives away no answer', async ({ page }) => {
  await page.goto('/#demo')
  await expect(page.locator('main')).not.toContainText(/Mira|Jo\b/)
  for (const [name, title] of [
    ['Unmask a hidden rule', 'Mystery Player'],
    ['Stump a friend', 'Challenge a friend'],
    ['Vote together', 'Class'],
  ] as const) {
    await page.goto('/#demo')
    await page.getByRole('link', { name }).click()
    await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible()
  }
})

test('paper pieces fly only when a rule breaks and motion is welcome', async ({ page }) => {
  await enterLab(page)
  await runTrial(page, 6, 'equal', 'It is a tie, and Jo missed it')
  await expect(page.locator('.burst')).toHaveCount(0)
  await button(page, 'Try another change').click()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await runTrial(page, 7, 'right', 'You split them')
  await expect(page.locator('.burst')).toHaveCount(1)
  await expect(page.locator('.burst i').first()).toBeHidden()
})
