import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { clean, isRealQuote, plateBreaks, readPlainly, soundsLikeDistress } from '../shared/rules'
import { KEEPERS, OTHER, PASSAGE, STONES, VESPER, WRITINGS } from '../shared/keepers'
import { QUESTIONS } from '../shared/questions'

describe('what breaks a plate', () => {
  it('needs a named, owned answer that blames nobody', () => {
    expect(plateBreaks({ named: true, owned: true, blamed: false })).toBe(true)
    expect(plateBreaks({ named: true, owned: true, blamed: true })).toBe(false)
    expect(plateBreaks({ named: true, owned: false, blamed: false })).toBe(false)
    expect(plateBreaks({ named: false, owned: true, blamed: false })).toBe(false)
  })
})

describe('quotes', () => {
  it('only counts words the player really wrote', () => {
    expect(isRealQuote('I put it off', 'Honestly, I put it off all week.')).toBe(true)
    expect(isRealQuote('I am a coward', 'Honestly, I put it off all week.')).toBe(false)
    expect(isRealQuote('', 'anything')).toBe(false)
  })
})

describe('reading without a model', () => {
  const breaks = (s: string) => plateBreaks(readPlainly(s))
  it('accepts owning it', () => { expect(breaks('I put it off because I was afraid it would be bad')).toBe(true); expect(breaks("I didn't want to work so I let it slide")).toBe(true) })
  it('refuses handing it to someone else', () => { expect(breaks('It was their fault, I had no choice')).toBe(false); expect(breaks('Because they gave us too much work')).toBe(false) })
  it('refuses saying nothing', () => { expect(breaks('fine')).toBe(false); expect(breaks('')).toBe(false) })
})

describe('safety', () => {
  it('drops the act when someone may be in danger', () => { expect(soundsLikeDistress('i want to die')).toBe(true); expect(soundsLikeDistress('this deadline is killing me')).toBe(false) })
  it('cuts long input', () => { expect(clean('a'.repeat(999)).length).toBe(280); expect(clean(42)).toBe('') })
})

describe('the writing', () => {
  const all = JSON.stringify([KEEPERS, OTHER, PASSAGE, STONES, VESPER, WRITINGS, QUESTIONS])
  it('has no em dashes', () => expect(all).not.toMatch(/\u2014/))
  it('gives every keeper three answers and a clue', () => { for (const k of Object.values(KEEPERS)) { expect(k.choices).toHaveLength(3); expect(k.clue.length).toBeGreaterThan(10); for (const c of k.choices) { expect(c.reply).not.toBe(''); expect(c.told).not.toBe('') } } })
  it('has a recorded voice for every line a keeper says', () => { const lines = readFileSync('src/lines.ts', 'utf8'); for (const k of Object.values(KEEPERS)) for (const s of [k.greet, k.ask, k.clue, ...k.choices.map((c) => c.reply)]) expect(lines, s).toContain(JSON.stringify(s)) })
})
