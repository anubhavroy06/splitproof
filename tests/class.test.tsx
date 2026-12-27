import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'
import { joinCode, parseRoute } from '../src/App'
import { ClassPage, SampleBoard } from '../src/class/ClassPage'
import { nextDelay } from '../src/class/useClass'
import { classReasons, discussion, keySplit, presetFor, summarize } from '../src/content/class'
import { SAMPLE_PAIR, SAMPLE_ROUNDS } from '../src/content/sample'
import { TRANSFER_ITEMS } from '../src/content/lesson'
import type { Pair, RoundResult } from '../src/shared/api'

afterEach(() => {
  sessionStorage.clear()
  vi.unstubAllGlobals()
})

const total = ({ tallies }: RoundResult) => tallies.reduce((sum, { count }) => sum + count, 0)

test('the sample has 24 answers in each vote and says so', async () => {
  expect(SAMPLE_ROUNDS.map(total)).toEqual([24, 24])
  for (const { tallies } of SAMPLE_ROUNDS) {
    for (const { sure, count, reason } of tallies) {
      expect(sure).toBeLessThanOrEqual(count)
      expect(classReasons(SAMPLE_PAIR).map(({ id }) => id)).toContain(reason)
    }
  }
  const user = userEvent.setup()
  const fetching = vi.fn()
  vi.stubGlobal('fetch', fetching)
  render(<SampleBoard go={() => {}} />)
  expect(screen.getByText('Sample data, not real students')).toBeInTheDocument()
  expect(screen.getByText(/18 chose/)).toHaveTextContent('11 selected a valid reason and 7 did not.')
  await user.click(screen.getByRole('button', { name: 'Vote again' }))
  expect(screen.getByText('Sample data, not real students')).toBeInTheDocument()
  expect(within(screen.getByRole('region', { name: 'Second vote' })).getByText(/20 chose/)).toHaveTextContent('15 selected a valid reason and 5 did not.')
  expect(fetching).not.toHaveBeenCalled()
})

test('a teacher pair never calls a general method proof', () => {
  const pair: Pair = [{ n: 1, d: 2 }, { n: 2, d: 3 }]
  expect(presetFor(pair)).toBeUndefined()
  const result: RoundResult = { round: 1, tallies: [
    { pick: 'right', reason: 'half', count: 3, sure: 1 }, { pick: 'right', reason: 'digits', count: 2, sure: 2 },
    { pick: 'left', reason: 'gap', count: 4, sure: 0 },
  ] }
  expect(keySplit(pair, result)).toBe('5 chose 2/3. 3 selected a method that can work and 2 did not.')
  expect(discussion(pair, result)).toMatch(/counted missing pieces.*1\/2 and 5\/8/)
  expect(summarize(pair, result).map(({ side, count, correct }) => [side, count, correct])).toEqual([
    ['left', 4, false], ['equal', 0, false], ['right', 5, true],
  ])
  for (const { text } of classReasons(pair)) expect(text).not.toMatch(/prove|always|never/i)
})

test('the split and the question suit every mix of answers', () => {
  const pair = TRANSFER_ITEMS[2]?.pair as Pair
  const only = (reason: 'equiv' | 'unsure' | 'digits', pick: 'equal' | 'left' = 'equal'): RoundResult =>
    ({ round: 1, tallies: [{ pick, reason, count: 5, sure: 0 }] })
  expect(keySplit(pair, only('equiv'))).toBe('5 chose “equal”. 5 selected a valid reason.')
  expect(keySplit(pair, only('digits', 'left'))).toBe('Nobody chose “equal” this time.')
  expect(discussion(pair, only('equiv'))).toMatch(/second way/)
  expect(discussion(pair, only('unsure'))).toMatch(/Which pieces are bigger/)
  expect(discussion(pair, only('digits', 'left'))).toMatch(/4\/9 and 3\/5/)
})

test('join links are read strictly', () => {
  expect([parseRoute('#join=CDF346'), joinCode('#join=cdf346')]).toEqual(['join', 'CDF346'])
  for (const hash of ['#join=', '#join=CDF34', '#join=CDF34O', '#join=CDF346&x=1', '#join=<b>346', '#join=CDF346/']) {
    expect([hash, parseRoute(hash)]).toEqual([hash, 'unknown'])
  }
})

test('checks slow down after errors and respect the server', () => {
  expect([0, 1, 2, 3, 4, 9].map((failures) => nextDelay(failures, 0))).toEqual([5, 10, 20, 40, 60, 60])
  expect(nextDelay(1, 45)).toBe(45)
})

test('a class that cannot start explains why and keeps the sample open', async () => {
  const user = userEvent.setup()
  vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('offline') }))
  const go = vi.fn()
  render(<ClassPage route="class" code="" go={go} />)
  await user.click(screen.getByRole('button', { name: 'Start a class' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('can’t reach the class')
  await user.click(screen.getByRole('button', { name: 'See a sample class' }))
  expect(go).toHaveBeenCalledWith('sample')
  await user.type(screen.getByLabelText('Class code'), 'abc')
  await user.click(screen.getByRole('button', { name: 'Join' }))
  expect(screen.getByText(/A class code has 6/)).toBeInTheDocument()
  expect(sessionStorage).toHaveLength(0)
})
