import { act, render, renderHook, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'
import { joinCode, parseRoute } from '../src/App'
import { ClassPage, SampleBoard } from '../src/class/ClassPage'
import { nextDelay, pollSeconds, useClass } from '../src/class/useClass'
import { classReasons, discussion, keySplit, presetFor, summarize } from '../src/content/class'
import { SAMPLE_PAIR, SAMPLE_ROUNDS } from '../src/content/sample'
import { TRANSFER_ITEMS } from '../src/content/lesson'
import { MIN_SURE, type LearnerState, type Pair, type RoundResult, type TeacherState } from '../src/shared/api'

afterEach(() => {
  sessionStorage.clear()
  vi.unstubAllGlobals()
})

const total = ({ tallies }: RoundResult) => tallies.reduce((sum, { count }) => sum + count, 0)

test('the sample has 24 answers in each vote and says so', async () => {
  expect(SAMPLE_ROUNDS.map(total)).toEqual([24, 24])
  for (const { tallies } of SAMPLE_ROUNDS) {
    for (const { sure, count, reason } of tallies) {
      if (count < MIN_SURE) expect(sure).toBeNull()
      else expect(sure).toBeLessThanOrEqual(count)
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
  expect([0, 1, 2, 3, 4, 9].map((failures) => nextDelay(5, failures, 0, 0))).toEqual([5, 10, 20, 40, 60, 60])
  expect(nextDelay(5, 1, 45, 0)).toBe(45)
  expect([nextDelay(12, 0, 0, 0), nextDelay(12, 0, 0, 1)]).toEqual([12, 15])
})

const learnerAt = (round: number, status: 'open' | 'shown' = 'open'): LearnerState => ({ role: 'learner', pair: [{ n: 5, d: 8 }, { n: 4, d: 7 }], round, status, mine: null })
const teacherAt = (status: 'open' | 'shown'): TeacherState => ({ role: 'teacher', pair: learnerAt(1).pair, round: 1, firstRound: 1, status, joined: 5, received: 5, results: [] })

test('each screen asks only as often as it needs to', () => {
  expect([null, teacherAt('open'), teacherAt('shown'), learnerAt(1), learnerAt(1, 'shown')].map((state) => pollSeconds(state))).toEqual([5, 5, 20, 12, 12])
  expect(pollSeconds(teacherAt('open'), true)).toBe(60)
})

test('an older reply never replaces a newer screen, and a hidden tab stops asking', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  const replies = [learnerAt(2), learnerAt(1, 'shown'), learnerAt(2, 'shown')]
  const fetcher = vi.fn(async () => Response.json(replies.shift() ?? learnerAt(3)))
  vi.stubGlobal('fetch', fetcher)
  const session = { role: 'learner', code: 'CDF346', key: 'k' } as const
  const { result, unmount } = renderHook(() => useClass<LearnerState>(session, true))
  await waitFor(() => expect(result.current.state?.round).toBe(2))
  await act(() => vi.advanceTimersByTimeAsync(15_100))
  expect(fetcher).toHaveBeenCalledTimes(2)
  expect(result.current.state).toMatchObject({ round: 2, status: 'open' })
  await act(() => vi.advanceTimersByTimeAsync(15_100))
  expect(result.current.state).toMatchObject({ round: 2, status: 'shown' })
  const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
  const before = fetcher.mock.calls.length
  await act(() => vi.advanceTimersByTimeAsync(120_000))
  expect(fetcher).toHaveBeenCalledTimes(before)
  hidden.mockReturnValue(false)
  await act(async () => void document.dispatchEvent(new Event('visibilitychange')))
  await waitFor(() => expect(result.current.state?.round).toBe(3))
  unmount()
  const last = fetcher.mock.calls.length
  await vi.advanceTimersByTimeAsync(120_000)
  expect(fetcher).toHaveBeenCalledTimes(last)
  hidden.mockRestore()
  vi.useRealTimers()
})

test('one half is not credited on a pair it cannot settle', () => {
  const kind = (pair: Pair) => classReasons(pair).find(({ id }) => id === 'half')?.kind
  expect(kind([{ n: 3, d: 4 }, { n: 5, d: 6 }])).toBe('partial')
  expect(kind([{ n: 1, d: 3 }, { n: 5, d: 6 }])).toBe('works')
  expect(discussion([{ n: 3, d: 4 }, { n: 5, d: 6 }], { round: 1, tallies: [{ pick: 'right', reason: 'half', count: 5, sure: 2 }] })).toMatch(/same side/)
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
