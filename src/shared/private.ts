export type PrivateKind = 'email' | 'web' | 'phone' | 'name' | 'handle'

const EMAIL = /\S+\s*(?:@|\(at\)|\[at\])\s*\S+\s*(?:\.|\(dot\)|\[dot\])\s*\S+/i
const WEB = /https?:|www\.|\b[a-z0-9-]+\.(?:com|org|net|edu|gov|io|co|in|uk|app|dev|me|info)\b/i
const PHONE = /(?:\+|\()?\d(?:[\s().-]*\d){6,}/
const NAME = /\b(?:my (?:full )?name is|my name['’]?s|i am called|mera naam|i live (?:at|in|on)|my (?:address|school|teacher|birthday|roll number|student id) is|i go to (?:[\p{L}.'’-]+ ){0,4}(?:school|academy|college|nursery))\b/iu
const HANDLE = /(?:^|\s)@[a-z0-9_.]{3,}/i

/**
 * Looks for personal details before anything is checked or sent.
 * It catches common patterns only. It cannot spot every name, so nothing may rely on it alone.
 */
export function findPrivate(text: string): PrivateKind | null {
  const clean = text.normalize('NFKC').replace(/[\u00ad\u200b-\u200f\u2060-\u2064\ufeff]/g, '')
  if (EMAIL.test(clean)) return 'email'
  if (WEB.test(clean)) return 'web'
  if (HANDLE.test(clean)) return 'handle'
  if (NAME.test(clean)) return 'name'
  return PHONE.test(clean.replace(/(?<!\d)\d?\.\d+/g, ' ')) ? 'phone' : null
}
