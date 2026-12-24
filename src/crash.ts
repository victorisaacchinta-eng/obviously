// If the game breaks on your computer, I get the kind of error and the place in my code. Nothing else: no text of yours, no message, no address of a page.
// At most two per visit, and nothing from a browser extension.
const quiet = import.meta.env.DEV || new URLSearchParams(location.search).has('test')
let left = 2
export function broke(e: unknown) {
  if (quiet || left < 1 || !(e instanceof Error) || e instanceof DOMException) return
  const first = (e.stack ?? '').split('\n').find((l) => /:\d+:\d+/.test(l)) ?? ''
  const at = first.includes(`${location.origin}/assets/`) ? /[\w-]+\.js:\d+:\d+/.exec(first)?.[0] : undefined
  if (!at) return
  left--
  fetch('/api/health', { method: 'POST', keepalive: true, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ kind: /^[A-Za-z]{3,40}$/.test(e.name) ? e.name : 'Error', at }) }).catch(() => {})
}
addEventListener('error', (e) => broke(e.error))
addEventListener('unhandledrejection', (e) => broke(e.reason))
