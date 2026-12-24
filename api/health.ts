import { note, noted, oneMore, together } from '../shared/day.js'

// GET: is everything well? A small job on GitHub asks this twice an hour and I get a mail when the answer is no.
// POST: the game tells me that something in it broke. Only the kind of error and the place in my own code are taken.
// Anything else is refused, so nothing a player wrote can end up in a log.
const KIND = /^[A-Za-z]{3,40}$/, PLACE = /^[\w-]{1,60}\.js:\d{1,6}:\d{1,7}$/
const json = (body: unknown, status: number) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } })

export async function POST(request: Request): Promise<Response> {
  if (Number(request.headers.get('content-length') ?? 0) > 400) return json({ error: 'too long' }, 400)
  let kind = '', at = ''
  try { const b = (await request.json()) as Record<string, unknown>; kind = String(b.kind); at = String(b.at) } catch { return json({ error: 'bad request' }, 400) }
  if (!KIND.test(kind) || !PLACE.test(at)) return json({ error: 'bad request' }, 400)
  if (!(await oneMore('crash', request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown', { one: 6, all: 200 }))) return json({ error: 'enough' }, 429)
  console.error('crash', kind, at)
  await note('last crash', Date.now())
  return json({ ok: true }, 200)
}

export async function GET(): Promise<Response> {
  const well = together() && Date.now() - (await noted('last crash')) > 3_600_000
  return json({ ok: well }, well ? 200 : 503)
}
