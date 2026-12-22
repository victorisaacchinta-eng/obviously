import { QUESTIONS } from '../shared/questions.js'
import { plateBreaks, readPlainly, soundsLikeDistress, type Reading, type RealmId } from '../shared/rules.js'

// The game's only link to a model. If it is slow, wrong or down, the written lines below take over,
// so every player can always finish.
export class Care extends Error {}
const off = new URLSearchParams(location.search).has('noai')
async function post<T>(body: Record<string, unknown>, ms: number): Promise<T | null> {
  if (soundsLikeDistress(`${body.text ?? ''} ${body.answer ?? ''}`)) throw new Care()
  if (off) return null
  try {
    const r = await fetch('/api/oracle', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(ms) })
    if (!r.ok) return null; const d = (await r.json()) as T & { care?: boolean }; if (d.care) throw new Care(); return d
  } catch (e) { if (e instanceof Care) throw e; return null }
}
export interface Stones { name: string; steps: string[] }
export async function stones(text: string | null): Promise<Stones> {
  const plain = { name: 'the thing you put off', steps: ['Look at it', 'Open it', 'Do two minutes', 'Do the hard part', 'Tell someone'] }
  return (text && (await post<Stones>({ job: 'stones', text }, 9000))) || plain
}
export async function choose(realm: RealmId, facts: string, text: string | null, turn: number) {
  const bank = QUESTIONS[realm], d = text ? await post<{ id: string }>({ job: 'choose', realm, facts, text }, 9000) : null
  return bank.find((q) => q.id === d?.id) ?? bank[turn % bank.length]
}
const SAID: Record<RealmId, (x: string) => string> = {
  sloth: (x) => `"${x}." That is fair. Nobody could start on a day like this one. Stay where it is quiet.`,
  greed: (x) => `"${x}." Of course. You earned it. Whoever fell behind should have walked faster.`,
  wrath: (x) => `"${x}." You had to. They made you. Good men are always made to do it.`,
}
export async function voice(realm: RealmId, facts: string, text: string, answer: string) {
  const d = text ? await post<{ quote: string; line: string }>({ job: 'voice', realm, facts, text, answer }, 12000) : null
  return d?.line ?? SAID[realm](text ? text.replace(/[."]+$/g, '') : 'I would rather not say')
}
export async function read(realm: RealmId, facts: string, text: string, excuse: string): Promise<Reading & { breaks: boolean }> {
  const d = await post<Reading & { breaks: boolean }>({ job: 'read', realm, facts, text, answer: excuse }, 11000); if (d) return d
  const r = readPlainly(text), breaks = plateBreaks(r); return { ...r, breaks, reply: breaks ? 'You were not supposed to say that out loud.' : 'Yes. Exactly. None of it was you.' }
}
