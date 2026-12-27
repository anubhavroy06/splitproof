import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'
import { REASON_TASKS } from '../src/shared/api'
import { CheckReasoning } from '../src/ui/CheckReasoning'

afterEach(() => vi.unstubAllGlobals())

const reply = (feedback: string) => Response.json({ version: 2, source: 'model', feedback, claim: null })
async function open(start: string, model?: boolean) {
  const user = userEvent.setup()
  render(<CheckReasoning pair={REASON_TASKS.t2} task="t2" start={start} model={model} />)
  await user.click(screen.getByRole('button', { name: 'Check my explanation' }))
  const check = () => user.click(screen.getByRole('button', { name: 'Check my number steps' }))
  const ask = () => user.click(screen.getByRole('button', { name: 'Send my words for feedback' }))
  return { user, check, ask, field: screen.getByRole('textbox') }
}

test('this release makes no request at all, not even to ask whether a model is on', async () => {
  const fetcher = vi.fn()
  vi.stubGlobal('fetch', fetcher)
  const { check } = await open('both are over half')
  await check()
  expect(screen.getByText(/no number step to check/)).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /Send my words/ })).toBeNull()
  expect(fetcher).not.toHaveBeenCalled()
})

test.each([
  ['5/8 < 4/7', /does not match the amounts/], ['4/7 = 0.57', /close, but not exactly equal/], ['1/0 = 1', /divides by zero/], ['5/8 = 30/56', /Work that step out again/],
  ['Jo says 5/8 = 1/2', /what someone else says/], ['my name is Asha', /names and places/],
])('says something fitting about %s', async (text, message) => {
  const { check } = await open(text)
  await check()
  expect(screen.getByText(message)).toBeInTheDocument()
})

test('a late reply never appears under changed words', async () => {
  const answers: ((response: Response) => void)[] = []
  vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>((resolve) => answers.push(resolve))))
  const { user, check, ask, field } = await open('both are missing 3', true)
  await check()
  await ask()
  await user.type(field, ' pieces')
  answers[0]?.(reply('missing_count'))
  await check()
  await ask()
  answers[1]?.(reply('half'))
  await waitFor(() => expect(screen.getByText(/comparing with one half/)).toBeInTheDocument())
  expect(screen.queryByText(/counting missing pieces/)).toBeNull()
  await user.click(screen.getByRole('button', { name: 'That’s not what I meant' }))
  expect(screen.queryByText(/comparing with one half/)).toBeNull()
})

test('sends only after a separate choice, and treats a strange reply as no reply', async () => {
  const fetcher = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(async () => Response.json({ version: 2, source: 'model', feedback: 'half', claim: null, html: '<b>hi</b>' }))
  vi.stubGlobal('fetch', fetcher)
  const { check, ask } = await open('both are missing 3', true)
  await check()
  expect(fetcher).not.toHaveBeenCalled()
  await ask()
  await waitFor(() => expect(screen.getByText(/feedback is resting/)).toBeInTheDocument())
  expect(JSON.parse(String(fetcher.mock.calls[0]?.[1].body))).toEqual({ version: 2, task: 't2', text: 'both are missing 3' })
})
