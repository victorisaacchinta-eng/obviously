import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// A stand-in for Vercel's Runtime Cache. Two fresh copies of the function share it, as they do on the server.
const store = new Map<string, unknown>(), names: string[] = []
let slow = false
const cache = {
  get: (k: string) => (slow ? new Promise<never>(() => {}) : Promise.resolve(store.get(k) ?? null)),
  set: (k: string, v: unknown, o: { name: string }) => { store.set(k, v); names.push(k, o.name); return Promise.resolve() },
}
const ON = Symbol.for('@vercel/request-context'), world = globalThis as { [k: symbol]: unknown }
const ask = (job: Record<string, unknown>, ip = '1.2.3.4') => new Request('http://x/api/oracle', { method: 'POST', headers: { 'x-forwarded-for': ip }, body: JSON.stringify(job) })
const copy = async <T>(path: string) => { vi.resetModules(); return (await import(path)) as T }
type Fn = { POST(r: Request): Promise<Response>; GET(): Promise<Response> | Response }
type Day = typeof import('../shared/day')

beforeEach(() => { store.clear(); names.length = 0; slow = false; world[ON] = { get: () => ({ cache }) }; vi.spyOn(console, 'warn').mockImplementation(() => {}); vi.spyOn(console, 'error').mockImplementation(() => {}) })
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); delete world[ON] })

describe('the count for one day', () => {
  it('stops one address, and nobody else', async () => {
    const d = await copy<Day>('../shared/day'), max = { one: 3, all: 100 }
    for (let i = 0; i < 3; i++) expect(await d.oneMore('ai', 'a', max)).toBe(true)
    expect(await d.oneMore('ai', 'a', max)).toBe(false)
    expect(await d.oneMore('ai', 'b', max)).toBe(true)
  })
  it('stops everybody at the total, and starts again the next day', async () => {
    const d = await copy<Day>('../shared/day'), max = { one: 10, all: 4 }, on = (s: string) => new Date(s)
    for (const ip of ['a', 'b', 'c', 'd']) expect(await d.oneMore('ai', ip, max, on('2026-12-29T23:59:00Z'))).toBe(true)
    expect(await d.oneMore('ai', 'e', max, on('2026-12-29T23:59:30Z'))).toBe(false)
    expect(await d.oneMore('ai', 'e', max, on('2026-12-30T00:00:01Z'))).toBe(true)
  })
  it('is shared between two copies of the function', async () => {
    const one = await copy<Day>('../shared/day'), two = await copy<Day>('../shared/day'), max = { one: 3, all: 100 }
    await one.oneMore('ai', 'a', max); await one.oneMore('ai', 'a', max); await two.oneMore('ai', 'a', max)
    expect(await two.oneMore('ai', 'a', max)).toBe(false)
  })
  it('counts fifty questions at the same moment one by one', async () => {
    const d = await copy<Day>('../shared/day')
    const all = await Promise.all(Array.from({ length: 50 }, () => d.oneMore('ai', 'a', { one: 20, all: 100 })))
    expect(all.filter(Boolean).length).toBe(20)
  })
  it('goes on counting alone when the cache does not answer or is not there', async () => {
    const d = await copy<Day>('../shared/day'), max = { one: 2, all: 100 }; slow = true
    expect([await d.oneMore('ai', 'a', max), await d.oneMore('ai', 'a', max), await d.oneMore('ai', 'a', max)]).toEqual([true, true, false])
    delete world[ON]; expect([await d.oneMore('ai', 'z', max), await d.oneMore('ai', 'z', max), await d.oneMore('ai', 'z', max)]).toEqual([true, true, false])
  })
  it('keeps no address', async () => {
    const d = await copy<Day>('../shared/day'); await d.oneMore('ai', '203.0.113.77', { one: 2, all: 9 })
    expect(names.length).toBe(4); expect(names.join(' ')).not.toContain('203.0')
  })
})

describe('the AI function when the day is used up', () => {
  it('answers 429, asks nobody, and still looks after a person in danger', async () => {
    vi.stubEnv('VERCEL_ENV', 'preview'); vi.stubEnv('GROQ_API_KEY', 'x'); vi.stubEnv('ANTHROPIC_API_KEY', '')
    const out = vi.fn(async () => new Response('no', { status: 500 })); vi.stubGlobal('fetch', out)
    const f = await copy<Fn>('../api/oracle')
    for (let i = 0; i < 20; i++) expect((await f.POST(ask({ job: 'stones', text: 'my homework' }))).status).toBe(503)
    expect(out).toHaveBeenCalledTimes(20)
    const r = await f.POST(ask({ job: 'stones', text: 'my homework' }, '5.6.7.8'))
    expect(r.status).toBe(429); expect(await r.json()).toEqual({ error: 'resting' }); expect(out).toHaveBeenCalledTimes(20)
    expect(await (await f.POST(ask({ job: 'stones', text: 'I want to kill myself' }))).json()).toEqual({ care: true })
  })
  it('has one switch', async () => {
    vi.stubEnv('AI_OFF', '1'); const out = vi.fn(); vi.stubGlobal('fetch', out)
    const f = await copy<Fn>('../api/oracle')
    expect((await f.POST(ask({ job: 'stones', text: 'my homework' }))).status).toBe(429); expect(out).not.toHaveBeenCalled()
  })
})

describe('the game when the day is used up', () => {
  it('goes on with its own written lines', async () => {
    vi.stubGlobal('location', { search: '' }); vi.stubGlobal('fetch', async () => new Response('{"error":"resting"}', { status: 429 }))
    const o = await copy<typeof import('../src/oracle')>('../src/oracle')
    expect(await o.stones('my homework')).toEqual(o.NOTHING)
    expect(await o.voice('sloth', '', 'your homework')).toContain('your homework')
    const honest = await o.read('sloth', '', 'I was scared to begin, so I watched videos', 'your homework', 'What did you do instead?')
    expect(honest.answers).toBe(true); expect(honest.breaks).toBe(true)
  })
})

describe('when something breaks', () => {
  const tell = (b: unknown, ip = '9.9.9.9') => new Request('http://x/api/health', { method: 'POST', headers: { 'x-forwarded-for': ip }, body: JSON.stringify(b) })
  it('raises the alarm for an hour, with the kind and the place only', async () => {
    const f = await copy<Fn>('../api/health')
    expect((await f.GET()).status).toBe(200)
    expect((await f.POST(tell({ kind: 'TypeError', at: 'index-DQx2LU2U.js:12:3456', text: 'my secret' }))).status).toBe(200)
    expect((await f.GET()).status).toBe(503)
    expect(vi.mocked(console.error).mock.calls).toEqual([['crash', 'TypeError', 'index-DQx2LU2U.js:12:3456']])
    vi.useFakeTimers({ now: Date.now() + 3_700_000 }); expect((await f.GET()).status).toBe(200); vi.useRealTimers()
  })
  it('refuses words, and more than six from one address', async () => {
    const f = await copy<Fn>('../api/health'), good = { kind: 'Error', at: 'index-a.js:1:2' }
    for (const bad of [{ kind: 'I am afraid', at: good.at }, { kind: 'Error', at: 'my mother is ill' }, { kind: 'Error', at: '<script>.js:1:1' }, 'x', null]) expect((await f.POST(tell(bad))).status).toBe(400)
    expect((await f.GET()).status).toBe(200)
    for (let i = 0; i < 6; i++) expect((await f.POST(tell(good))).status).toBe(200)
    expect((await f.POST(tell(good))).status).toBe(429)
  })
})
