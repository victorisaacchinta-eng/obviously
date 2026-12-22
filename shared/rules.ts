// The rules of the game that do not depend on rendering or on a model.
// AI reads what the player wrote. This file decides what happens.

export type RealmId = 'sloth' | 'greed' | 'wrath'

export interface Reading {
  named: boolean   // the player says what they actually did
  owned: boolean   // the player takes it as their own
  blamed: boolean  // the player hands it to someone or something else
  quote: string    // the exact words that show it
  reply: string    // one line spoken by The Other
}

export const MAX_TEXT = 280

export const clean = (value: unknown, max = MAX_TEXT): string =>
  typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : ''

const flat = (s: string) =>
  s.toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/[^\p{L}\p{N}' ]+/gu, ' ').replace(/\s+/g, ' ').trim()

/** A quote only counts if the player really wrote it. */
export function isRealQuote(quote: string, source: string): boolean {
  const q = flat(quote)
  return q.length > 1 && flat(source).includes(q)
}

/** A plate of armour breaks only on an answer that names it, owns it and blames nobody. */
export function plateBreaks(r: Pick<Reading, 'named' | 'owned' | 'blamed'>): boolean {
  return r.named && r.owned && !r.blamed
}

const DISTRESS =
  /\b(kill(ing)? myself|end(ing)? my life|suicid\w*|self[- ]?harm\w*|hurt(ing)? myself|cut(ting)? myself|want to die|wanna die|better off dead|don'?t want to (live|be alive|exist)|no reason to live)\b/i

/** Runs before any model and again after it. If this is true the character is dropped. */
export const soundsLikeDistress = (text: string): boolean => DISTRESS.test(text.replace(/[\u2018\u2019]/g, "'"))

/** Reading without a model, used only when every provider is down. */
export function readPlainly(answer: string): Reading {
  const t = ` ${flat(answer)} `
  const words = t.trim().split(' ').filter(Boolean).length
  const first = /\b(i|i'm|i've|i'd|my|me)\b/.test(t)
  const blamed = /\b(because (he|she|they|it|everyone|nobody|people)|their fault|his fault|her fault|made me|had no choice|not my fault|everyone does|wasn't my)\b/.test(t)
  const owned = first && /\b(my fault|i chose|i choose|i was afraid|i was scared|i'm afraid|i'm scared|i was wrong|i wanted|i avoid\w*|i let|i hid|i lied|i knew|i know|i could have|i should have|i didn't|i did|i put|i kept|i hit|i took|i ignored|i chose|i picked|i pretended|i waited|i wasted|i gave up|sorry)\b/.test(t) || first && /\bi('m| am| was| got| felt| feel) (just |so |too |very |really |a bit |being )*(scared|afraid|lazy|wrong|careless|selfish|jealous|angry|proud|ashamed|bored|nervous|worried|hiding|avoiding|pretending|late|weak|greedy|rude|unfair|stubborn|not brave|a coward)\b/.test(t)
  return { named: first && words >= 4, owned, blamed, quote: clean(answer), reply: '' }
}
