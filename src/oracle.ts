import { PLAIN_PICKS, looksRandom, type AllPicks } from '../shared/picks.js'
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
export interface Stones { name: string; steps: string[]; picks: AllPicks }
export const NOTHING: Stones = { name: 'the thing you put off', steps: ['Look at it', 'Do two minutes', 'Do the hard part', 'Do the last part', 'Tell someone'], picks: PLAIN_PICKS }
/** Everything the game needs to know about the thing: what to call it, five steps, and the options for later. */
export async function stones(text: string | null, plain: Stones = NOTHING): Promise<Stones> {
  const d = text ? await post<Omit<Stones, 'picks'> & { picks?: Partial<AllPicks> }>({ job: 'stones', text }, 14000) : null
  return d?.name ? { name: d.name, steps: d.steps, picks: { ...PLAIN_PICKS, ...d.picks } } : plain
}
const SAID: Record<RealmId, (thing: string) => string> = {
  sloth: (t) => `You can do it later. You always say that about ${t}, and nothing bad has happened yet.`,
  greed: (t) => `You wanted something nicer than ${t}. Everyone does. The others can wait.`,
  wrath: (t) => `It was never your fault about ${t}. It was them. Say it, and you can rest.`,
}
/** What The Other says to defend one excuse, from what the player keeps putting off and what they did behind that door. */
export async function voice(realm: RealmId, facts: string, thing: string) {
  const d = await post<{ line: string }>({ job: 'voice', realm, facts, thing }, 12000)
  return d?.line ?? SAID[realm](thing)
}
export type Heard = Reading & { breaks: boolean; answers: boolean }
/** Reads what the player typed. Random or copied text is not an answer, whoever is listening. */
export async function read(realm: RealmId, facts: string, text: string, thing: string, question: string): Promise<Heard> {
  if (looksRandom(text)) return { named: false, owned: false, blamed: false, quote: '', reply: '', breaks: false, answers: false }
  const d = await post<Heard>({ job: 'read', realm, facts, text, thing, question }, 11000); if (d) return d
  const r = readPlainly(text), breaks = plateBreaks(r); return { ...r, breaks, answers: true, reply: '' }
}
