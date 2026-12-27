import { BODY_LIMIT } from '../src/shared/api'

const HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
}

export const json = (body: unknown, status = 200, extra: Record<string, string> = {}): Response =>
  new Response(JSON.stringify(body), { status, headers: { ...HEADERS, ...extra } })

/** An expected failure with a message that is safe to show to anyone. */
export class Problem extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly headers: Record<string, string> = {},
  ) {
    super(message)
  }
}

export const problemResponse = ({ status, code, message, headers }: Problem): Response =>
  json({ error: { code, message } }, status, headers)

/** Browsers always send Origin with these requests, so a missing or foreign one is refused. */
export function requireSameOrigin(request: Request): void {
  if (request.headers.get('Origin') !== new URL(request.url).origin) {
    throw new Problem(403, 'wrong_origin', 'This request has to come from SplitProof.')
  }
}

async function readLimited(request: Request): Promise<string> {
  const tooBig = new Problem(413, 'too_large', 'That request is too large.')
  if (Number(request.headers.get('Content-Length') ?? 0) > BODY_LIMIT) throw tooBig
  if (!request.body) return ''
  const reader = request.body.getReader()
  const chunks: Uint8Array[] = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > BODY_LIMIT) {
      await reader.cancel()
      throw tooBig
    }
    chunks.push(value)
  }
  const bytes = new Uint8Array(size)
  let offset = 0
  for (const chunk of chunks) {
    bytes.set(chunk, offset)
    offset += chunk.byteLength
  }
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
}

export async function readBody<T>(request: Request, parse: (value: unknown) => T | null): Promise<T> {
  const invalid = new Problem(400, 'bad_request', 'Something in that request was not right.')
  if (!/^application\/json\s*(;|$)/i.test(request.headers.get('Content-Type') ?? '')) throw invalid
  let value: unknown
  try {
    value = JSON.parse(await readLimited(request))
  } catch (error) {
    throw error instanceof Problem ? error : invalid
  }
  const parsed = parse(value)
  if (parsed === null) throw invalid
  return parsed
}
