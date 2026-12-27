import { CODE_ALPHABET, CODE_LENGTH } from '../src/shared/api'

const hex = (buffer: ArrayBuffer) => [...new Uint8Array(buffer)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
const encode = (text: string) => new TextEncoder().encode(text)

export const randomKey = (): string => hex(crypto.getRandomValues(new Uint8Array(24)).buffer)

export function randomCode(): string {
  // Values past the last full cycle are thrown away, so every character is equally likely.
  const limit = 256 - (256 % CODE_ALPHABET.length)
  let code = ''
  while (code.length < CODE_LENGTH) {
    for (const byte of crypto.getRandomValues(new Uint8Array(16))) {
      if (byte < limit && code.length < CODE_LENGTH) code += CODE_ALPHABET[byte % CODE_ALPHABET.length]
    }
  }
  return code
}

export const isKey = (value: string | null): value is string => value !== null && /^[0-9a-f]{48}$/.test(value)

export const hashKey = async (key: string): Promise<string> => hex(await crypto.subtle.digest('SHA-256', encode(key)))

/** A keyed hash of the address and the date, so it cannot be reversed or linked across days. */
export async function visitorHash(secret: string, address: string, now: number): Promise<string> {
  const day = new Date(now).toISOString().slice(0, 10)
  const key = await crypto.subtle.importKey('raw', encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  return hex(await crypto.subtle.sign('HMAC', key, encode(`${day}|${address}`))).slice(0, 32)
}
