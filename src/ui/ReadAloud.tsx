import { useCallback, useEffect, useState, type RefObject } from 'react'

const SKIP = 'button, select, textarea, input, svg, [aria-hidden="true"], .no-read, details:not([open]) > :not(summary)'
const BLOCK = 'H1,H2,H3,P,LI,LEGEND,LABEL,FIGCAPTION,CAPTION,TR,DT,DD,SUMMARY,BLOCKQUOTE,DIV,SECTION'.split(',')

/** The words on screen, in order. Fractions already carry their spoken names. */
export function spokenText(root: Element): string[] {
  const parts: string[] = []
  let line = ''
  const flush = () => {
    const text = line.replace(/\s+/g, ' ').trim()
    if (/[\p{L}\d]/u.test(text)) parts.push(text)
    line = ''
  }
  const walk = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) line += node.nodeValue
    if (!(node instanceof Element) || node.matches(SKIP)) return
    const block = BLOCK.includes(node.tagName)
    if (block) flush()
    if (node.tagName === 'TD' || node.tagName === 'TH') line += ', '
    if (node.classList.contains('fraction')) line += ' '
    node.childNodes.forEach(walk)
    if (node.classList.contains('fraction')) line += ' '
    if (block) flush()
  }
  walk(root)
  return parts.map((part) => part.replace(/ ([.,?!:;])/g, '$1').replace(/^, /, ''))
}

/** Voices that run on this device, so nothing on screen is sent to a speech service. */
function localVoice(): SpeechSynthesisVoice | null {
  const voices = window.speechSynthesis.getVoices().filter((voice) => voice.localService && /^en\b/i.test(voice.lang.replace('_', '-')))
  return voices.find((voice) => voice.default) ?? voices[0] ?? null
}

export function ReadAloud({ target, screen }: { target: RefObject<HTMLElement | null>; screen: string }) {
  const [voice, setVoice] = useState<SpeechSynthesisVoice | null>(null)
  const [reading, setReading] = useState(false)
  const available = 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window

  const stop = useCallback(() => {
    window.speechSynthesis.cancel()
    setReading(false)
  }, [])

  useEffect(() => {
    if (!available) return
    const speech = window.speechSynthesis
    const load = () => setVoice(localVoice())
    load()
    speech.addEventListener?.('voiceschanged', load)
    return () => {
      speech.removeEventListener?.('voiceschanged', load)
      speech.cancel()
    }
  }, [available])

  useEffect(() => {
    if (!reading) return
    // The screen may change after any press, so old words must not carry on over it.
    const area = target.current
    const press = (event: Event) => {
      if ((event.target as Element).closest('button, a')) stop()
    }
    area?.addEventListener('click', press)
    area?.addEventListener('submit', stop)
    return () => {
      area?.removeEventListener('click', press)
      area?.removeEventListener('submit', stop)
      window.speechSynthesis.cancel()
      setReading(false)
    }
  }, [reading, screen, stop, target])

  if (!available || !voice) return null

  const start = () => {
    if (!target.current) return
    window.speechSynthesis.cancel()
    const lines = spokenText(target.current)
    lines.forEach((text, index) => {
      const speech = new SpeechSynthesisUtterance(text)
      speech.voice = voice
      speech.lang = voice.lang
      speech.rate = 0.95
      if (index === lines.length - 1) speech.onend = () => setReading(false)
      speech.onerror = () => setReading(false)
      window.speechSynthesis.speak(speech)
    })
    setReading(lines.length > 0)
  }

  return (
    <div className="read-aloud">
      <button type="button" className="link-button" onClick={reading ? stop : start}>
        {reading ? 'Stop reading' : 'Read aloud'}
      </button>
    </div>
  )
}
