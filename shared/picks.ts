import type { RealmId } from './rules.js'

// Choosing is easier than typing. At the last guard the player gets plain sentences about the thing
// they said they keep putting off. The model may write them, but which kind each one is, and what
// that kind does, is decided here.

/** honest: what is true and mine. blame: another excuse, dressed as an answer. */
export interface Picks { honest: string[]; blame: string[] }
export type AllPicks = Record<RealmId, Picks>

/** What each realm is really about, in words anyone can follow. */
export const PLAIN: Record<RealmId, { excuse: string; lesson: string; truth: string; simple: string; example: string }> = {
  sloth: { excuse: 'Later', lesson: 'What you leave for later comes back bigger.', truth: 'What is the real reason you did not start?', simple: 'What did you do, or not do?', example: 'I was scared I would do it badly.' },
  greed: { excuse: 'I wanted something else more', lesson: 'While you hold on to what you want, someone else has to wait.', truth: 'What is the real reason you chose something else?', simple: 'Why was that easier for you?', example: 'I chose my phone because I did not want to think.' },
  wrath: { excuse: 'It is their fault', lesson: 'Every time you hit back, there is one more.', truth: 'What was your own part in it?', simple: 'What did you do wrong yourself?', example: 'I got angry because I knew I was late.' },
}

/** Used when the model is slow, wrong or down, so nobody ever waits and nobody is ever stuck. */
export const PLAIN_PICKS: AllPicks = {
  sloth: { honest: ['I was scared I would do it badly', 'I had the time and I wasted it'], blame: ['It was too hard for anyone', 'Nobody reminded me'] },
  greed: { honest: ['I wanted the easy thing, not the right one', 'I was hiding from it and I knew it'], blame: ['My friends kept calling me', 'Everyone else was relaxing too'] },
  wrath: { honest: ['I got angry because I knew it was my fault', 'I shouted at someone who did nothing wrong'], blame: ['They should have helped me', 'They made me angry first'] },
}

/** Things people put off, ready to pick, each already cut into five small steps. */
export const THINGS: { say: string; name: string; steps: string[] }[] = [
  { say: 'Homework or work', name: 'your work', steps: ['Read the first page', 'Write one bad line', 'Mend that line', 'Finish the smallest part', 'Hand it in'] },
  { say: 'A message I need to answer', name: 'answering a message', steps: ['Read it once more', 'Write one true line', 'Say you are sorry', 'Read it aloud', 'Send it'] },
  { say: 'Taking care of my body', name: 'taking care of yourself', steps: ['Stand up', 'Drink some water', 'Walk for ten minutes', 'Put out the light', 'Lie down and sleep'] },
]

const words = (s: string) => s.trim().split(/\s+/).filter(Boolean)
const BLAMING = /\b(they|them|their|he|she|his|her|everyone|nobody|no one|people|made me|had to|too hard|because of (?!me))\b/i

/** Cleans up a sentence before anyone has to read it back: one capital, one full stop, "I" as a letter. */
export function tidy(raw: string): string {
  let s = raw.replace(/\s+/g, ' ').replace(/^\s*(?:\d+\s*[).:-]|[-*•])\s*/, '').trim().replace(/\bi\b/g, 'I').replace(/\bi'(m|ve|d|ll)\b/gi, (_, x: string) => `I'${x.toLowerCase()}`)
  if (!s) return ''
  s = s[0].toUpperCase() + s.slice(1)
  return /[.!?…”"]$/.test(s) ? s : `${s}.`
}

/** Letters that lie next to each other on the keyboard: asdf, qwer, hjkl. Or no vowel at all. */
const mashed = (w: string) => { const s = w.toLowerCase().replace(/[^a-z]/g, ''); return s.length > 0 && (!/[aeiouy]/.test(s) || /(.)\1\1/.test(s) || (s.length > 2 && ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'].some((r) => r.includes(s) || [...r].reverse().join('').includes(s)))) }
/** Whether a few words name something: "gym" does, "n" and "asdf" do not. */
export const isThing = (raw: string) => { const s = raw.trim(), w = words(s); return (s.match(/\p{L}/gu)?.length ?? 0) > (/^[\x00-\x7f]*$/.test(s) ? 2 : 0) && !/\?\s*$|\n|^\s*\d+\s*[).]/.test(s) && !(w.every((x) => /^[\x00-\x7f]+$/.test(x)) && w.every(mashed)) }

/** About the fight on the screen, not about their own life: "i was trying to meet bosss". A boss at work is "my boss", and stays welcome. */
export const aboutTheGame = (raw: string) => /\b(meet|met|beat|fight|fought|reach|kill|find|see|face|get to|go to|going to|hit|defeat|finish)\w*\s+(the\s+|this\s+|last\s+|final\s+|next\s+|that\s+)*(bos+|guards?|levels?|enem(y|ies)|masks?|stones?|gate|realm|game)\b/i.test(raw)
/** Text that is not an answer: keys mashed, one letter, a question, a list pasted from somewhere else. */
export function looksRandom(raw: string): boolean {
  const s = raw.trim(), w = words(s)
  if (/[\u3040-\u30ff\u3400-\u9fff\u0e00-\u0e7f]/.test(s)) return s.length < 4 // languages that do not put spaces between words
  if (w.length < 2 || !/[\p{L}]/u.test(s)) return true
  if (aboutTheGame(s)) return true
  if (/\?\s*$/.test(s) || /^\s*\d+\s*[).]/.test(s) || /\n/.test(raw.trim())) return true
  if (/^(what|when|why|who|where|how|did|do|does|is|are|can|will)\s+(you|the|do|did|they|it)\b/i.test(s)) return true
  if (w.every((x) => /^[a-z']+$/i.test(x)) && w.every(mashed)) return true
  return false
}

const okLine = (v: unknown, max = 64): v is string => typeof v === 'string' && v.trim().length > 3 && v.length <= max && words(v).length >= 2 && !/[\n—]/.test(v)
/** Keeps a model's options only if they do what their kind says they do. */
export function checkPicks(v: unknown, realm: RealmId): Picks | null {
  const p = v as Partial<Picks> | null; if (!p || typeof p !== 'object') return null
  const clean = (a: unknown, n: number, f: (s: string) => boolean) => (Array.isArray(a) ? a.filter((x): x is string => okLine(x)).map((x) => x.trim().replace(/[.]+$/, '')).filter(f).slice(0, n) : [])
  const honest = clean(p.honest, 2, (s) => /^I\b/.test(s) && !/\b(made me|their fault|his fault|her fault|had no choice|nobody|no one)\b/i.test(s)), blame = clean(p.blame, 2, (s) => !/^I (chose|was scared|was afraid|lied|knew)\b/i.test(s) && (BLAMING.test(s) || !/^I\b/.test(s)))
  void realm; return honest.length === 2 && blame.length === 2 ? { honest, blame } : null
}
