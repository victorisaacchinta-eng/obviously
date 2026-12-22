import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { clean, isRealQuote, plateBreaks, readPlainly, soundsLikeDistress } from '../shared/rules'
import { KEEPERS, OTHER, PASSAGE, STONES, VESPER, WRITINGS } from '../shared/keepers'
import { PLAIN, PLAIN_PICKS, THINGS, checkPicks, isThing, looksRandom, tidy } from '../shared/picks'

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
  it('refuses what only happened', () => { expect(breaks('i was in the market with them')).toBe(false); expect(breaks('i was trying to meet bosss')).toBe(false); expect(breaks('i was so scared i would fail')).toBe(true) })
  it('refuses saying nothing', () => { expect(breaks('fine')).toBe(false); expect(breaks('')).toBe(false) })
})

describe('safety', () => {
  it('drops the act when someone may be in danger', () => { expect(soundsLikeDistress('i want to die')).toBe(true); expect(soundsLikeDistress('this deadline is killing me')).toBe(false) })
  it('cuts long input', () => { expect(clean('a'.repeat(999)).length).toBe(280); expect(clean(42)).toBe('') })
})

describe('the writing', () => {
  const all = JSON.stringify([KEEPERS, OTHER, PASSAGE, STONES, VESPER, WRITINGS, PLAIN, PLAIN_PICKS, THINGS])
  it('has no em dashes', () => expect(all).not.toMatch(/\u2014/))
  it('gives every keeper three answers and a clue', () => { for (const k of Object.values(KEEPERS)) { expect(k.choices).toHaveLength(3); expect(k.clue.length).toBeGreaterThan(10); for (const c of k.choices) { expect(c.reply).not.toBe(''); expect(c.told).not.toBe('') } } })
  it('has a recorded voice for every line a keeper says', () => { const lines = readFileSync('src/lines.ts', 'utf8'); for (const k of Object.values(KEEPERS)) for (const s of [k.greet, k.ask, k.clue, ...k.choices.map((c) => c.reply)]) expect(lines, s).toContain(JSON.stringify(s)) })
})

describe('what a player types', () => {
  it('does not take random, copied or off-topic text for an answer', () => {
    for (const t of ['n', 'asdf', 'sdfg hjkl', '1) did you get stuck 2) when did you understand what to do 3) what do the enemies look like to you', 'did you get stuck', 'what do the enemies look like to you', 'why?', '...', '12 34', 'i was trying to meet bosss', 'to beat the boss']) expect(looksRandom(t), t).toBe(true)
  })
  it('takes short, clumsy and misspelled honesty', () => {
    for (const t of ['I was scared', 'i lied to him', 'not i have leaved them', 'I dint do it becoz i was lazy', 'I was scared of my boss', 'I was playing a game', 'मैं डर गया था', '怕做不好']) expect(looksRandom(t), t).toBe(false)
  })
  it('knows a thing from a few pressed keys', () => {
    for (const t of ['gym', 'my DBMS assignment', 'homework', 'calling my mother', 'पढ़ाई', '宿題', 'tax']) expect(isThing(t), t).toBe(true)
    for (const t of ['n', 'asdf', 'hjkl', '???', '12', 'ok?', 'sdf dfg', '']) expect(isThing(t), t).toBe(false)
  })
  it('tidies it before anyone reads it back', () => {
    expect(tidy('  i was scared   i would fail ')).toBe('I was scared I would fail.')
    expect(tidy('1) my phone')).toBe('My phone.')
    expect(tidy("i'm lazy!")).toBe("I'm lazy!")
    expect(tidy('')).toBe('')
  })
})

describe('options', () => {
  it('has two honest answers and two that blame, for every excuse', () => {
    for (const [k, p] of Object.entries(PLAIN_PICKS)) { expect([p.honest.length, p.blame.length], k).toEqual([2, 2]); for (const h of p.honest) expect(h).toMatch(/^I /) }
    for (const t of THINGS) expect(t.steps).toHaveLength(5)
  })
  it('refuses a model answer that puts a blaming line among the honest ones', () => {
    const good = { honest: ['I was scared I would fail', 'I wasted the time I had'], blame: ['They gave me too much', 'Nobody helped me'] }
    expect(checkPicks(good, 'sloth')).not.toBeNull()
    expect(checkPicks({ ...good, honest: ['They made me late', 'I wasted the time I had'] }, 'sloth')).toBeNull()
    expect(checkPicks({ ...good, honest: ['I had no choice at all', 'I wasted the time I had'] }, 'sloth')).toBeNull()
    expect(checkPicks({ ...good, blame: ['They gave me too much'] }, 'sloth')).toBeNull()
    expect(checkPicks(null, 'sloth')).toBeNull()
  })
})
