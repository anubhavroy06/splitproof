const EMAIL = /\S+@\S+\.\S+/
const WEB = /https?:|www\.|\b[a-z0-9-]+\.(?:com|org|net|edu|gov|io|co|in|uk|app|dev|me|info)\b/i
const PHONE = /(?:\+|\()?\d(?:[\s().-]*\d){6,}/

/** Looks for contact details before anything is sent. It cannot spot names. */
export function findPrivate(text: string): 'email' | 'web' | 'phone' | null {
  if (EMAIL.test(text)) return 'email'
  if (WEB.test(text)) return 'web'
  return PHONE.test(text.replace(/(?<!\d)\d?\.\d+/g, ' ')) ? 'phone' : null
}
