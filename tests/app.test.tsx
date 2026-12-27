import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, test } from 'vitest'
import { App, parseRoute } from '../src/App'
import { NumberLine } from '../src/ui/NumberLine'
import { WorkedExample } from '../src/ui/Lab'

const user = userEvent.setup()
const click = (name: string | RegExp) => user.click(screen.getByRole('button', { name }))
const pick = (name: string | RegExp) => user.click(screen.getByRole('radio', { name }))
const route = async (hash: string) => {
  await act(async () => {
    window.location.hash = hash
    window.dispatchEvent(new HashChangeEvent('hashchange'))
  })
}

beforeEach(() => {
  Object.defineProperty(globalThis, '__BUILD_ID__', { value: 'test', configurable: true })
})

async function enterLab() {
  render(<App />)
  await pick('three fifths')
  await pick('Sure')
  await click('Lock in my answer')
  await click(/No, it/)
  await click('Design a test')
  await screen.findByRole('heading', { name: /break one of their rules/ })
}

test('routes accept only known names', () => {
  expect(parseRoute('')).toBe('demo')
  expect(parseRoute('#/lab')).toBe('lab')
  for (const hash of ['#constructor', '#lab?k=7', '#<img>', '#%E0%A4%A']) expect(parseRoute(hash)).toBe('unknown')
})

test('nothing about the players is present before the first commit', async () => {
  const { container } = render(<App />)
  expect(container.textContent).not.toMatch(/Mira|Jo\b|right\./)
  expect(container.querySelector('[data-marker]')).toBeNull()
  await click('Lock in my answer')
  expect(screen.getAllByRole('alert')).toHaveLength(2)
  expect(container.textContent).not.toMatch(/Mira/)
})

test('a wrong first choice is handled kindly and does not change the players', async () => {
  render(<App />)
  await pick('two fourths')
  await pick('Guessing')
  await click('Lock in my answer')
  expect(screen.getByRole('heading', { level: 1 })).toHaveFocus()
  expect(screen.getByText(/strips show what happened/)).toBeInTheDocument()
  const votes = within(screen.getByRole('list', { name: 'What each player chose' }))
  expect(votes.getAllByText('three fifths')).toHaveLength(2)
})

test('the lab shows results only after a prediction and hides them on edit', async () => {
  await enterLab()
  const main = screen.getByRole('main')
  await pick('6')
  expect(main.querySelector('[data-marker]')).toBeNull()
  expect(main.textContent).not.toMatch(/one half|tie, and|Worked example/)
  await click('Test my prediction')
  expect(screen.getByRole('alert')).toHaveTextContent('Make a prediction first')
  await pick('Equal')
  await click('Test my prediction')
  expect(screen.getByRole('heading', { name: 'It is a tie, and Jo missed it' })).toHaveFocus()
  expect(main.querySelector('[data-marker="joint"]')).not.toBeNull()
  await pick('7')
  expect(main.querySelector('[data-marker]')).toBeNull()
  expect(screen.getByRole('radio', { name: 'Equal' })).not.toBeChecked()
  expect(screen.getByRole('table')).toBeInTheDocument()
})

test.each([
  [5, 'three fifths', 'They still agree'],
  [6, 'Equal', 'It is a tie, and Jo missed it'],
  [7, 'two fourths', 'You split them'],
  [8, 'two fourths', 'They chose opposite sides'],
  [9, 'two fourths', 'They chose opposite sides'],
])('lab setting %i gives the right feedback', async (k, prediction, heading) => {
  await enterLab()
  await pick(String(k))
  await pick(prediction)
  await click('Test my prediction')
  expect(screen.getByRole('heading', { name: heading })).toBeInTheDocument()
  expect(screen.getByText(/Your prediction matched/)).toBeInTheDocument()
})

test('locked, unknown and empty pages explain what to do', async () => {
  render(<App />)
  await route('lab')
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('This step is not open yet')
  await route('nope')
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('That link does not match a page')
  await route('report')
  expect(screen.getByText(/Nothing is recorded yet/)).toBeInTheDocument()
})

test('visiting the guide or the first page keeps the run, and reset needs confirmation', async () => {
  await enterLab()
  await pick('8')
  await route('guide')
  expect(screen.queryByText(/5\/11|five elevenths/)).toBeNull()
  await route('lab')
  expect(screen.getByRole('radio', { name: '8' })).toBeChecked()
  await route('demo')
  expect(screen.getByRole('button', { name: 'Resume my run' })).toBeInTheDocument()
  await user.click(screen.getAllByRole('button', { name: 'Start over' })[0] as HTMLElement)
  await click('Keep my answers')
  await click('Resume my run')
  expect(screen.getByRole('radio', { name: '8' })).toBeChecked()
  await click('Start over')
  await click('Clear everything')
  expect(await screen.findByRole('heading', { name: 'Which is greater?' })).toBeInTheDocument()
  expect(screen.getByRole('radio', { name: 'three fifths' })).not.toBeChecked()
})

const choices: [RegExp, RegExp][] = [
  [/compared the bottom numbers/, /size of one piece/],
  [/compared each with one half/, /That fits/],
  [/counted the missing pieces/, /ignores their size/],
  [/renamed both in fourteenths/, /That fits/],
  [/looked at the two wholes/, /does not change the whole/],
]
test.each(choices)('explanation %s has its own feedback', async (option, feedback) => {
  await enterLab()
  await pick('7')
  await pick('two fourths')
  await click('Test my prediction')
  await click('Explain why it changed')
  await pick(option)
  expect(screen.queryByText(feedback)).toBeNull()
  await click('Check my reason')
  expect(screen.getByText(feedback)).toBeInTheDocument()
})

test('strips are equal wholes with correct partitions, and generated steps are labeled', () => {
  const { container, unmount } = render(<NumberLine left={{ n: 3, d: 7 }} right={{ n: 2, d: 4 }} />)
  const rects = (side: string) => [...container.querySelectorAll(`[data-strip="${side}"] rect`)]
  const total = (side: string) => rects(side).reduce((sum, rect) => sum + Number(rect.getAttribute('width')), 0)
  expect(rects('left')).toHaveLength(7)
  expect(container.querySelectorAll('.part-left')).toHaveLength(3)
  expect(total('left')).toBeCloseTo(total('right'))
  unmount()
  render(<WorkedExample lab="A" />)
  expect(screen.getByRole('heading', { name: 'Worked example' })).toBeInTheDocument()
  expect(screen.getAllByRole('listitem')).toHaveLength(3)
  expect(screen.getByText(/don’t count as your tests/)).toBeInTheDocument()
})
