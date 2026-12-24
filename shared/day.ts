import { createHash } from 'node:crypto'

// Counts for one day: how often one address and how often everybody together may ask for something that uses up quota.
// The numbers live in Vercel's Runtime Cache, outside this copy of the function, so every copy sees the same ones.
// If the cache is slow or away, this copy counts alone. A count never stops the game: a refused question gets the game's own written line.
// An address is never kept, only a short hash of it that is a different one every day.

interface Cache { get(key: string): Promise<unknown>; set(key: string, value: unknown, o: { ttl: number; name: string }): Promise<void> }
interface Context { cache?: Cache; waitUntil?: (p: Promise<unknown>) => void }
const context = (): Context => (globalThis as { [k: symbol]: { get?: () => Context } })[Symbol.for('@vercel/request-context')]?.get?.() ?? {}
const quick = <T>(p: Promise<T>) => Promise.race([p, new Promise<null>((r) => setTimeout(r, 400, null))]).catch(() => null)
const short = (s: string) => createHash('sha256').update(s).digest('hex').slice(0, 24)
const name = (key: string) => `${process.env.VERCEL_ENV ?? 'local'} ${key}`

const here = new Map<string, number>()
export interface Limits { one: number; all: number }

/** One more of `what` from this address today? Counts it if yes. */
export async function oneMore(what: string, ip: string, max: Limits, now = new Date()): Promise<boolean> {
  const c = context(), day = now.toISOString().slice(0, 10), who = ip.includes(':') ? ip.split(':').slice(0, 4).join(':') : ip
  const keys = [short(name(`${what} ${day} ${who}`)), short(name(`${what} ${day} all`))]
  const seen = c.cache ? await Promise.all(keys.map((k) => quick(c.cache!.get(k)))) : []
  // From here to the last line nothing waits, so many questions at the same moment are still counted one by one.
  const n = keys.map((k, i) => Math.max(Number(seen[i]) || 0, here.get(k) ?? 0))
  if (n[0]! >= max.one || n[1]! >= max.all) return false
  if (here.size > 5000) { const all = here.get(keys[1]!) ?? 0; here.clear(); here.set(keys[1]!, all) }
  keys.forEach((k, i) => here.set(k, n[i]! + 1))
  if (c.cache) { const w = Promise.all(keys.map((k, i) => c.cache!.set(k, n[i]! + 1, { ttl: 90_000, name: `${what} today` }))).catch(() => {}); if (c.waitUntil) c.waitUntil(w); else await w }
  return true
}

/** A small note that every copy of the function can read, for two hours. */
export async function note(key: string, value: number): Promise<void> { await context().cache?.set(short(name(key)), value, { ttl: 7200, name: key }).catch(() => {}) }
export async function noted(key: string): Promise<number> { const c = context().cache; return c ? Number(await quick(c.get(short(name(key))))) || 0 : 0 }
/** Are the counts shared between the copies right now? */
export const together = () => Boolean(context().cache)
