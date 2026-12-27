import {
  VALID, answerItem, button, enterLab, expect, expectAccessible, expectCounts, expectNoOverflow, explainWell,
  finishTransfer, heading, radio, runTrial, test,
} from './helpers'

// Playwright's WebKit screenshots inject a style that the site's CSP blocks, so WebKit runs without them.
const shots = process.env.SHOT_DIR

test('judge run @essential', async ({ page }, info) => {
  const shot = async (name: string) => {
    if (shots && info.project.name !== 'webkit') await page.screenshot({ path: `${shots}/${info.project.name}-${name}.png`, fullPage: true })
  }
  await page.goto('/#demo')
  await expect(heading(page, 'Which is greater?')).toBeVisible()
  await expect(page.getByText(/Mira/)).toHaveCount(0)
  await expect(button(page, 'Lock in my answer')).toBeInViewport({ ratio: 1 })
  await shot('1-entry')
  await page.evaluate(() => document.fonts.ready) // Opening the page again mid-download would cancel a font request.
  await enterLab(page)
  await runTrial(page, 6, 'equal', 'It is a tie, and Jo missed it')
  await expect(page.locator('.result [data-marker="joint"] circle')).toHaveAttribute('cx', '170')
  await expect(page.locator('.vote').nth(0)).toHaveText(/Mira choseEqual/)
  await shot('2-tie')
  await runTrial(page, 7, 'right', 'You split them')
  await expect(page.locator('.vote').nth(0)).toContainText('two fourths')
  await expect(page.locator('.vote').nth(1)).toContainText('three sevenths')
  const boxes = await page.locator('.result [data-strip]').evaluateAll((strips) =>
    strips.map((strip) => [...strip.querySelectorAll('rect')].reduce((sum, r) => sum + r.getBoundingClientRect().width, 0)),
  )
  expect(Math.abs((boxes[0] as number) - (boxes[1] as number))).toBeLessThan(0.5 + (boxes[0] as number) * 0.02)
  await shot('3-split')
  await explainWell(page)
  await finishTransfer(page)
  await expectCounts(page, 3, 3)
  await expect(page.getByText('No hints opened. No guided solution.')).toBeVisible()
  await shot('4-report')
  await expectNoOverflow(page)
})

test('skeptical learner keeps separate facts', async ({ page }) => {
  await enterLab(page, 'two fourths')
  await runTrial(page, 5, 'left', 'They still agree')
  await runTrial(page, 9, 'right', 'They chose opposite sides')
  await expect(page.getByText(/Is there a smaller bottom number/)).toBeVisible()
  await button(page, 'Show a hint').click()
  await button(page, 'Show the second hint').click()
  await expect(page.locator('.hints li')).toHaveCount(2)
  await runTrial(page, 7, 'left', 'You split them')
  await expect(page.getByText(/Your prediction missed/)).toBeVisible()
  await page.getByRole('button', { name: 'Before', exact: true }).click()
  await expect(page.locator('.result [data-strip="left"] rect')).toHaveCount(5)
  await button(page, 'After my change').click()
  await expect(page.locator('.result [data-strip="left"] rect')).toHaveCount(7)
  await button(page, 'Explain why it changed').click()
  await radio(page, /compared the bottom numbers/).check()
  await button(page, 'Check my reason').click()
  await expect(heading(page, 'That reason has a gap')).toBeFocused()
  await button(page, 'Try another reason').click()
  await radio(page, /renamed both in fourteenths/).check()
  await button(page, 'Check my reason').click()
  await page.goto('/#report')
  await expect(page.getByText('I found the smallest change that makes the rules choose opposite sides.')).toBeVisible()
  await expect(page.getByText('Correct first predictions: 2 of 3. Two hints opened. No guided solution.')).toBeVisible()
  await expect(page.locator('.attempts li').nth(0)).toContainText('First choice (has a gap)')
  await expect(page.locator('.attempts li').nth(1)).toContainText('Retry 1 (holds up)')
  await expect(page.getByText(/which was not correct/)).toBeVisible()
  await expect(page.getByText('0 of 3 answers saved.')).toBeVisible()
})

test('guided solution is labeled and does not block progress', async ({ page }) => {
  await enterLab(page)
  await expect(button(page, 'Show a guided solution')).toHaveCount(0)
  await runTrial(page, 5, 'left', 'They still agree')
  await button(page, 'Show a guided solution').click()
  await expect(heading(page, 'Worked example')).toBeVisible()
  await explainWell(page)
  await page.goto('/#report')
  await expect(page.getByText('No hints opened. Guided solution shown.')).toBeVisible()
  await expect(page.locator('.trials tbody tr')).toHaveCount(1)
})

test('guesses, reviews and repeated input do not inflate evidence', async ({ page }) => {
  await enterLab(page)
  await radio(page, '7').check()
  await page.getByRole('radiogroup', { name: /Your prediction/ }).getByRole('radio').nth(2).check()
  await button(page, 'Test my prediction').dblclick()
  await page.keyboard.press('Enter')
  await page.keyboard.press('Enter')
  await expect(page.locator('.trials tbody tr')).toHaveCount(1)
  await explainWell(page)

  await answerItem(page, 1, 'right', /counted the missing pieces/)
  await expect(page.getByText(/Right choice|Not this time/)).toHaveCount(0)
  await page.goto('/#report')
  await expect(page.getByText('1 of 3 answers saved.')).toBeVisible()
  await expect(page.locator('.counts')).toHaveCount(0)
  await page.goBack()
  await answerItem(page, 2, 'right', VALID[1])
  await answerItem(page, 3, 'equal', VALID[2])
  await expect(page.locator('.review strong')).toHaveText([
    'Right choice, but the reason does not prove it yet.',
    'The reason is sound, but the choice does not match it.',
    'Right choice, with a reason that proves it.',
  ])
  await button(page, 'Practice this pair again').first().click()
  const practice = page.getByRole('form', { name: 'Practice for item 1' })
  await practice.getByRole('radio').nth(2).check()
  await practice.getByRole('radio', { name: VALID[0] }).check()
  await practice.getByRole('button', { name: 'Check practice' }).dblclick()
  await expect(practice.getByRole('status')).toHaveText(/Right choice, with a reason/)
  await button(page, 'See my evidence').click()
  await expectCounts(page, 2, 1)
  await expect(page.getByText('Practice tries afterwards: 1')).toBeVisible()
  await page.goto('/#lab')
  await expect(page.getByText(/here for review only/)).toBeVisible()
  await expect(button(page, 'Test my prediction')).toHaveCount(0)
  await page.goto('/#explain')
  await expect(button(page, 'Check my reason')).toHaveCount(0)
})

test('mirror practice leaves the fresh results alone', async ({ page }) => {
  await enterLab(page)
  await runTrial(page, 7, 'right', 'You split them')
  await explainWell(page)
  await finishTransfer(page)
  await button(page, 'Try the mirror challenge').click()
  await runTrial(page, 8, 'right', 'They still agree')
  await expect(page.locator('.vote').nth(1)).toContainText('eight tenths')
  await button(page, 'Make the top number smaller').click()
  await runTrial(page, 7, 'right', 'They still agree')
  await runTrial(page, 6, 'equal', 'It is a tie, and Jo missed it')
  await runTrial(page, 4, 'left', 'They chose opposite sides')
  await runTrial(page, 5, 'left', 'You split them again')
  await expectAccessible(page)
  await button(page, 'Back to my evidence').click()
  await expectCounts(page, 3, 3)
  await expect(heading(page, 'Mirror practice')).toBeVisible()
})

test('direct links, refresh, print and reset recover cleanly', async ({ page, context }) => {
  for (const hash of ['lab', 'explain', 'transfer', 'remix']) {
    await page.goto(`/#${hash}`)
    await expect(heading(page, 'This step is not open yet')).toBeVisible()
  }
  await page.goto('/#report')
  await expect(page.getByText(/Nothing is recorded yet/)).toBeVisible()
  await page.goto('/#<script>alert(1)</script>')
  await expect(heading(page, 'That link does not match a page')).toBeVisible()
  await button(page, 'Start the puzzle').click()
  await enterLab(page)
  await runTrial(page, 6, 'equal', 'It is a tie, and Jo missed it')

  const other = await context.newPage()
  await other.goto('/#report')
  await expect(other.getByText(/Nothing is recorded yet/)).toBeVisible()
  await other.close()

  await page.emulateMedia({ media: 'print' })
  await page.goto('/#report')
  await expect(page.locator('.steps')).toBeHidden()
  await expect(heading(page, 'My experiment')).toBeVisible()
  // Browsers drop backgrounds when printing, so the bar has to be a border.
  await expect(page.locator('.report .fraction-bar').first()).toHaveCSS('border-top-style', 'solid')
  await page.emulateMedia({ media: 'screen' })

  await page.goto('/#demo')
  await expect(heading(page, 'You have a run in progress')).toBeVisible()
  await page.getByRole('main').getByRole('button', { name: 'Start over' }).click()
  await page.keyboard.press('Escape')
  await button(page, 'Resume my run').click()
  await expect(page.locator('.trials tbody tr')).toHaveCount(1)
  await button(page, 'Start over').click()
  await button(page, 'Clear everything').click()
  await expect(heading(page, 'Which is greater?')).toBeFocused()
  await expect(radio(page, 'three fifths')).not.toBeChecked()
  await enterLab(page)
  await expect(page.locator('.trials')).toHaveCount(0)
  await page.reload()
  await expect(heading(page, 'This step is not open yet')).toBeVisible()
})

test('keyboard only run', async ({ page }) => {
  const tabTo = async (matches: (text: string) => boolean) => {
    for (let i = 0; i < 40; i++) {
      await page.keyboard.press('Tab')
      const text = await page.evaluate(() => {
        const element = document.activeElement as HTMLInputElement
        return element.type === 'radio' ? `radio ${element.closest('fieldset')?.querySelector('legend')?.textContent}` : element.textContent
      })
      if (matches(text ?? '')) return
    }
    throw new Error('Target was not reachable by Tab')
  }
  const group = (legend: string) => tabTo((text) => text.startsWith('radio') && text.includes(legend))
  const press = async (label: string) => {
    await tabTo((text) => text === label)
    await page.keyboard.press('Enter')
  }
  // Space selects the first option. Each arrow press moves the selection.
  const select = async (index: number) => {
    await page.keyboard.press('Space')
    for (let i = 0; i < index; i++) await page.keyboard.press('ArrowRight')
  }
  await page.goto('/')
  await expect(heading(page, 'Which is greater?')).toBeVisible()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('link', { name: 'Skip to the activity' })).toBeFocused()
  await page.keyboard.press('Enter')
  await group('Choose the greater')
  await select(0)
  await group('How sure')
  await select(2)
  await press('Lock in my answer')
  await expect(heading(page, 'They both got it right.')).toBeFocused()
  await press('No, it doesn’t')
  await expect(heading(page, 'Same answer, different rules')).toBeFocused()
  await press('Design a test')
  await expect(heading(page, 'Can you break one of their rules?')).toBeFocused()
  await group('Bottom number')
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')
  await group('Your prediction')
  await select(2)
  await page.keyboard.press('Enter')
  await expect(heading(page, 'You split them')).toBeFocused()
  await press('Explain why it changed')
  await group('Choose a reason')
  await select(1)
  await press('Check my reason')
  await press('Try fresh fractions')
  for (const [pick, reason] of [[2, 2], [0, 0], [1, 1]] as const) {
    await group('Which is greater')
    await select(pick)
    await group('How sure')
    await select(0)
    await press('Lock my choice')
    if (reason === 0) await press('I said it aloud')
    await group('Which argument')
    await select(reason)
    await press('Save my reason')
  }
  await press('See my evidence')
  await expectCounts(page, 3, 3)
})

test('no automated accessibility findings on each screen', async ({ page }) => {
  await page.goto('/')
  await expectAccessible(page)
  await enterLab(page)
  await button(page, 'Test my prediction').click()
  await expectAccessible(page)
  await runTrial(page, 6, 'equal', 'It is a tie, and Jo missed it')
  await expectAccessible(page)
  await runTrial(page, 7, 'right', 'You split them')
  await expectAccessible(page)
  await button(page, 'Explain why it changed').click()
  await expectAccessible(page)
  await page.goBack()
  await page.goForward()
  await radio(page, /compared each with one half/).check()
  await button(page, 'Check my reason').click()
  await button(page, 'Try fresh fractions').click()
  await expectAccessible(page)
  await finishTransfer(page)
  await expectAccessible(page)
  await page.goBack()
  await expectAccessible(page)
  await page.goto('/#guide')
  await expectAccessible(page)
})

test('the full activity works after the network drops', async ({ page, context }) => {
  await page.goto('/', { waitUntil: 'networkidle' })
  await context.setOffline(true)
  await enterLab(page)
  await runTrial(page, 7, 'right', 'You split them')
  await explainWell(page)
  await finishTransfer(page)
  await expectCounts(page, 3, 3)
  await context.setOffline(false)
  const stored = await page.evaluate(() => [document.cookie, localStorage.length, sessionStorage.length])
  expect(stored).toEqual(['', 0, 0])
})

for (const [name, width, height] of [
  ['tablet', 768, 1024], ['tablet-landscape', 1024, 768], ['narrow', 320, 640], ['landscape', 844, 390], ['zoom-200', 720, 450],
] as const) {
  test(`layout holds at ${name} @layout`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const check = async (stage: string) => {
      await expectNoOverflow(page)
      const small = await page.locator('main button:visible, main label:visible').evaluateAll((items) =>
        items.filter((item) => item.getBoundingClientRect().height < 43.5 || item.getBoundingClientRect().width < 43.5).map((i) => i.textContent),
      )
      expect(small).toEqual([])
      if (shots) await page.screenshot({ path: `${shots}/${name}-${stage}.png`, fullPage: true })
    }
    await page.goto('/')
    await check('entry')
    await enterLab(page)
    await runTrial(page, 7, 'right', 'You split them')
    await check('split')
    await button(page, 'Explain why it changed').click()
    await check('explain')
    await radio(page, /renamed both in fourteenths/).check()
    await button(page, 'Check my reason').click()
    await button(page, 'Try fresh fractions').click()
    await finishTransfer(page)
    await check('report')
  })
}

for (const [width, size, fonts] of [
  [390, '200%', 'site'],
  [390, '200%', 'fallback'],
  [320, '100%', 'fallback'],
  [768, '200%', 'fallback'],
] as const) {
  test(`the lab fits at ${width} pixels with ${size} text and ${fonts} fonts`, async ({ page }) => {
    if (fonts === 'fallback') await page.route('**/*.woff2', (route) => new Promise<void>(() => void route))
    await page.setViewportSize({ width, height: 844 })
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await page.evaluate((value) => (document.documentElement.style.fontSize = value), size)
    if (fonts === 'site') await page.evaluate(() => document.fonts.ready)
    await expectNoOverflow(page)
    await enterLab(page)
    await runTrial(page, 7, 'right', 'You split them')
    await expectNoOverflow(page)
    await explainWell(page)
    await expectNoOverflow(page)
    await finishTransfer(page)
    await expectNoOverflow(page)
  })
}

test('the learner explains first, and the card shows the exact reasons', async ({ page }) => {
  await enterLab(page)
  await runTrial(page, 7, 'right', 'You split them')
  await explainWell(page)
  await answerItem(page, 1, 'right', /tops, then bottoms/)
  const mine = '<img src=x onerror=alert(1)> 35 pieces beat 32'
  await answerItem(page, 2, 'left', /not sure yet/, async () => {
    await expect(page.locator('main')).not.toContainText('missing')
    await button(page, 'Save my words').click()
    await expect(page.getByRole('alert')).toBeVisible()
    await expect(page.getByRole('textbox')).toBeFocused()
    await expectAccessible(page)
    await page.getByRole('textbox').fill(mine)
    await button(page, 'Save my words').click()
  })
  await answerItem(page, 3, 'left', VALID[2])
  await button(page, 'See my evidence').click()
  await expectCounts(page, 2, 0)
  await expect(page.getByText('Correct answer and valid reason selected')).toBeVisible()
  const rows = page.locator('.picked > li')
  await expect(rows.nth(0)).toContainText('I compared tops, then bottoms.')
  await expect(rows.nth(0)).toContainText('Try your rule on')
  await expect(rows.nth(1)).toContainText('I’m not sure yet.')
  await expect(rows.nth(1)).toContainText('Which pieces are bigger?')
  await expect(rows.nth(1).locator('blockquote')).toHaveText(mine)
  await expect(rows.nth(2)).toContainText('I simplified both fractions.')
  await expect(rows.nth(2)).toContainText('check which side it supports')
  await expect(page.locator('main img')).toHaveCount(0)
  await expectAccessible(page)
})

test('the evidence card prints on one page in grayscale', async ({ page }) => {
  await enterLab(page)
  await runTrial(page, 7, 'right', 'You split them')
  await explainWell(page)
  await answerItem(page, 1, 'right', VALID[0])
  await answerItem(page, 2, 'left', VALID[1], async (current) => {
    await current.getByRole('textbox').fill('Both are over one half. '.repeat(11))
    await button(current, 'Save my words').click()
  })
  await answerItem(page, 3, 'equal', VALID[2])
  await button(page, 'See my evidence').click()
  await expect(heading(page, 'My evidence')).toBeVisible()
  for (const format of ['A4', 'Letter']) {
    const pdf = await page.pdf({ format, preferCSSPageSize: false })
    expect(pdf.toString('latin1').match(/\/Type\s*\/Page\b/g), format).toHaveLength(1)
  }
  await page.emulateMedia({ media: 'print' })
  await page.evaluate(() => (document.documentElement.style.filter = 'grayscale(1)'))
  if (shots) await page.screenshot({ path: `${shots}/card-gray.png`, fullPage: true })
  for (const name of ['3/7', '2/4']) await expect(page.locator('.number-line text', { hasText: name }).first()).toBeVisible()
})

test('choices and focus stay visible with forced colors', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' })
  await page.goto('/')
  await radio(page, 'three fifths').check()
  const faces = page.locator('.radio-cards .radio-face')
  const outline = (index: number) => faces.nth(index).evaluate((face) => getComputedStyle(face).outlineStyle)
  expect(await outline(0)).toBe('solid')
  expect(await outline(2)).toBe('none')
  await enterLab(page)
  await runTrial(page, 7, 'right', 'You split them')
  await expectAccessible(page)
  const fills = await page.locator('.result .part').evaluateAll((parts) => new Set(parts.map((part) => getComputedStyle(part).fill)).size)
  expect(fills).toBeGreaterThan(1)
  if (shots) await page.screenshot({ path: `${shots}/forced.png`, fullPage: true })
})
