import ROLL from '../shared/credits.json'
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
/** The test robot reads faster than people do. */
export const pace = { k: 1 }
/** Time as the player feels it. It stands still while the game is paused. */
let lost = 0, frozenAt = 0
const clock = () => (frozenAt || performance.now()) - lost
export const frozen = () => frozenAt > 0
export function freeze(on: boolean) { if (on && !frozenAt) frozenAt = performance.now(); else if (!on && frozenAt) { lost += performance.now() - frozenAt; frozenAt = 0 } }
/** Starting a realm again: everything that was waiting before this moment waits for ever, so the old run of it can never speak again. */
export const life = { n: 0 }
export const wait = (ms: number) => new Promise<void>((r) => { const my = life.n, end = clock() + ms * pace.k, go = () => { if (my !== life.n) return; const left = end - clock(); if (left < 1) r(); else setTimeout(go, frozenAt ? 90 : left) }; setTimeout(go, ms * pace.k) })

/** What each control is called. Hints are written with {names} in them, so a key is only ever named here. */
const KEYS: Record<string, string> = { hold: '<kbd>E</kbd>', hit: '<kbd class="click"><svg viewBox="0 0 20 28" aria-label="Left click"><path d="M9.4 1.5A8 8 0 0 0 2 9.5V12h7.4z" fill="currentColor"/><rect x="1.5" y="1.5" width="17" height="25" rx="8.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M2 12.6h16M10 2v10.6" stroke="currentColor" stroke-width="1.4"/></svg></kbd>', rmb: '<kbd class="click"><svg viewBox="0 0 20 28" aria-label="Right click"><path d="M10.6 1.5A8 8 0 0 1 18 9.5V12h-7.4z" fill="currentColor"/><rect x="1.5" y="1.5" width="17" height="25" rx="8.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M2 12.6h16M10 2v10.6" stroke="currentColor" stroke-width="1.4"/></svg></kbd>' }
KEYS.block = `${KEYS.rmb}right click`

/** What each meter means, beside the meter, every time. */
const NOTE: Record<string, string> = { Warmth: 'Break stones and share your light to stay warm', Gold: 'It is heavy, and it breaks the bridge behind you', 'Your strength': 'It falls when you are hit' }

export interface AskOptions { kicker?: string; question: string; options: string[]; own?: string; placeholder?: string; skip?: string | null; button?: string; help?: string; open?: boolean }
/** i is the option that was picked, -1 for the player's own words, -2 for nothing at all. */
export interface Answer { text: string; i: number }

export class UI {
  private token = 0
  owner = ''
  /** Plays the recording for a line and returns how long it runs, in seconds. */
  voice: (text: string, id?: string) => number = () => 0
  private meterLabel = ''
  words(t: string) { return t.replace(/\{(\w+)\}/g, (_, k: string) => KEYS[k] ?? k) }
  show(id: string, on: boolean) { $(id).classList.toggle('on', on) }

  /** True while the game has the camera and the player may hurry it along. */
  cut = false; private resting: (() => void)[] = []; private since = 0
  skip() { if (!this.cut || frozen() || performance.now() - this.since < 350) return false; for (const f of this.resting.splice(0)) f(); this.since = performance.now(); return true }
  private rest(ms: number) { this.since = performance.now(); return new Promise<void>((r) => { this.resting.push(r); void wait(ms).then(r) }) }
  /** Takes a question or a card off the screen without answering it. */
  private closing: (() => void) | null = null
  /** An empty screen, as if nothing had been said yet. */
  reset() { this.closing?.(); this.closing = null; this.resting = []; this.hush(); this.hint(''); this.call(''); this.mark(''); this.goal(''); this.places([]); this.count('', null); this.meter('', null); this.owner = ''; this.bars(false); this.thinking(false); for (const id of ['ask', 'choose', 'card', 'care', 'realm']) this.show(id, false) }
  /** One line of narration. Later lines replace earlier ones. */
  async say(text: string, ms = 3600, who = '', id?: string) {
    const my = ++this.token, el = $('line')
    el.classList.remove('on'); await wait(180)
    if (my !== this.token) return
    el.replaceChildren()
    if (who) { const b = document.createElement('b'); b.textContent = who; el.append(b) }
    el.append(document.createTextNode(text)); el.classList.add('on'); ms = Math.max(ms, this.voice(text, id) * 1000 + 450)
    await this.rest(ms); if (my === this.token) el.classList.remove('on')
  }
  hush() { this.token++; $('line').classList.remove('on') }
  /** A small sound when something new is asked of you. Not more than one a second. */
  tap: () => void = () => {}; private tapped = 0
  private nudge(was: string | undefined, now: string) { if (!now || was || performance.now() - this.tapped < 1000) return; this.tapped = performance.now(); this.tap() }
  hint(html: string) { const h = $('hint'); if (h.dataset.v === html) return; this.nudge(h.dataset.v, html); h.dataset.v = html; if (html) h.innerHTML = this.words(html); h.classList.toggle('on', html !== '') }
  /** The prompt nobody can miss: low and central, where the eyes are in a fight. 'stop' also dims the world. */
  call(html: string, level: 'soft' | 'loud' | 'stop' = 'soft') { const c = $('call'); document.body.classList.toggle('stopped', level === 'stop' && html !== ''); if (c.dataset.v === html && c.dataset.l === level) return; this.nudge(c.dataset.v, html); c.dataset.v = html; c.dataset.l = level; if (html) this.show('realm', false); if (html) c.innerHTML = this.words(html); c.className = html ? `on ${level}` : '' }
  /** What the big line says now. */
  get said() { return $('call').dataset.v ?? '' }
  /** Words that stand beside someone in the world, where the player is already looking. x and y are fractions of the screen. */
  mark(html: string, x = 0.5, y = 0.5, hot = false, tiny = false) { const m = $('mark'); if (m.dataset.v !== html) { if (!tiny) this.nudge(m.dataset.v, html); m.dataset.v = html; if (html) m.innerHTML = this.words(html) } m.className = html ? (hot ? 'on hot' : tiny ? 'on tiny' : 'on') : ''; if (html) { m.style.left = `${Math.max(0.16, Math.min(0.84, x)) * 100}%`; m.style.top = `${Math.max(0.24, Math.min(0.8, y)) * 100}%` } }
  /** The one line that says what to do now. */
  goal(text: string) { const g = $('goal'); if (g.dataset.v === text) return; g.dataset.v = text; g.classList.toggle('on', text !== ''); if (!text) return; $('goaltext').textContent = text; g.classList.remove('new'); void g.offsetWidth; g.classList.add('new') }
  /** How far along the whole story is, always under the goal. */
  beaten(n: number) { [...$('beaten').querySelectorAll('i')].forEach((e, i) => e.classList.toggle('done', i < n)); $('beatenn').textContent = `${n} of 3` }
  /** Names on places, and an arrow for a place that is out of sight. */
  places(list: { label: string; d: number; x: number; y: number; turn: number | null }[]) { const box = $('places'); while (box.children.length < 3) { const e = document.createElement('p'); e.append(document.createElement('i'), document.createElement('b'), document.createElement('span')); box.append(e) }
    [...box.children].forEach((c, i) => { const e = c as HTMLElement, q = list[i]; e.className = q ? (q.turn !== null ? (q.turn === 0 ? 'on off right' : 'on off') : 'on') : ''; if (!q) return; e.style.transform = `translate(${q.x.toFixed(1)}px, ${q.y.toFixed(1)}px) translate(${q.turn === 0 ? '-100%' : q.turn === Math.PI ? '0%' : '-50%'}, -50%)`; const [a, b, m] = e.children as unknown as HTMLElement[]; a.style.rotate = q.turn === null ? '90deg' : `${q.turn}rad`; if (b.textContent !== q.label) b.textContent = q.label; const t = `${q.d} m`; if (m.textContent !== t) m.textContent = t }) }
  /** A small mark that rises from where something happened. x and y are fractions of the screen. */
  pop(text: string, x: number, y: number, cls = '') { const p = document.createElement('p'); p.className = `pop ${cls}`; p.textContent = text; p.style.left = `${x * 100}%`; p.style.top = `${y * 100}%`; document.body.append(p); setTimeout(() => p.remove(), 1500) }
  /** What the last guard has left. It only falls when a blow of his is stopped, and it shakes its head at a sword. */
  foe(label: string, left: number | null, total = 1, note = '') { const f = $('foe'); f.classList.toggle('on', left !== null); if (left === null) return; if ($('foename').textContent !== label) { $('foename').textContent = label; const n = $('foenote'); n.textContent = note; n.style.animation = 'none'; void n.offsetWidth; n.style.animation = '' } const bar = $('foebar'); if (bar.children.length !== total) bar.replaceChildren(...Array.from({ length: total }, () => document.createElement('i'))); [...bar.children].forEach((e, i) => e.classList.toggle('gone', i >= left)) }
  foeNo() { const f = $('foe'); f.classList.remove('no'); void f.offsetWidth; f.classList.add('no') }
  /** The player's own bar, when something is taken from it. */
  ouch() { const m = $('meter'); m.classList.remove('ouch'); void m.offsetWidth; m.classList.add('ouch') }
  /** How many are left, as flames. */
  count(label: string, n: number | null) { const c = $('count'), was = Number(c.dataset.n ?? 0); c.classList.toggle('on', n !== null); if (n === null) { c.dataset.n = '0'; return } if (was === n && c.dataset.t === label) return; c.dataset.n = String(n); c.dataset.t = label; c.innerHTML = `<span>${label}</span>` + Array.from({ length: n }, (_, i) => `<i class="${i >= was && was > 0 ? 'new' : ''}"></i>`).join('') + `<b>${n}</b>` }
  meter(label: string, v: number | null, text = '') {
    const m = $('meter'); m.classList.toggle('on', v !== null); if (v === null) return
    const key = label.split(':')[0]; if (label !== this.meterLabel) { this.meterLabel = label; $('mlabel').textContent = label }
    $('mfill').style.transform = `scaleX(${Math.max(0, Math.min(1, v))})`; $('mtext').textContent = text || NOTE[key] ? `${text ? `${text}. ` : ''}${NOTE[key] ?? ''}` : ''; m.classList.toggle('low', v < 0.28 && key !== 'Gold' && key !== 'You carry')
  }
  async fade(on: boolean, ms = 900, white = false) { const f = $('fade'); f.style.background = white ? '#ffe9cb' : '#05070a'; f.style.transitionDuration = `${ms}ms`; f.classList.toggle('on', on); await wait(ms) }
  async title(name: string, line: string) {
    $('rname').textContent = name; $('rline').textContent = line; this.show('realm', true); setTimeout(() => this.voice(line), 500); await this.rest(3400); this.show('realm', false)
  }
  flash(kind: 'hurt' | 'light' | 'warm') { const f = $('flash'); f.className = ''; void f.offsetWidth; f.className = kind }

  /** A question with plain answers to choose from. Typing is there for anyone who wants it, and saying nothing is always allowed. */
  ask(o: AskOptions): Promise<Answer> {
    this.hush(); return new Promise((resolve) => {
      const box = $<HTMLTextAreaElement>('answer'), form = $<HTMLFormElement>('askform'), skip = $<HTMLButtonElement>('skip'), row = $('options'), own = (on: boolean) => { form.classList.toggle('own', on); if (on) setTimeout(() => box.focus({ preventScroll: true }), 60) }
      $('kicker').textContent = o.kicker ?? ''; $('question').textContent = o.question; $('help').textContent = o.help ?? ''
      box.value = ''; box.placeholder = o.placeholder ?? 'Type one short sentence'; box.setAttribute('aria-label', o.question); $('send').textContent = o.button ?? 'Say it'; skip.hidden = o.skip === null; skip.textContent = o.skip ?? "I'd rather not say"
      const shut = () => { removeEventListener('keydown', key, true); form.onsubmit = (e) => e.preventDefault(); skip.onclick = null; box.onkeydown = null; box.blur(); this.show('ask', false) }, end = (text: string, i: number) => { this.closing = null; shut(); resolve({ text, i }) }; this.closing = shut
      const t0 = performance.now(), pick = (i: number) => { if (performance.now() - t0 < 450) return; if (i < o.options.length) end(o.options[i], i); else own(true) }, all = // a click that was meant for the fight must not answer the question
         [...o.options, o.own ?? 'Write my own']
      row.replaceChildren(...all.map((t, i) => { const q = document.createElement('button'), k = document.createElement('kbd'); q.type = 'button'; k.textContent = String(i + 1); if (i === o.options.length) q.className = 'mine'; q.append(k, t); q.onclick = () => pick(i); return q }))
      const key = (e: KeyboardEvent) => { if (frozen() || form.classList.contains('own')) return; const i = Number(e.code.slice(-1)) - 1; if (/^(Digit|Numpad)[1-9]$/.test(e.code) && i < all.length) { e.preventDefault(); e.stopPropagation(); pick(i) } }; addEventListener('keydown', key, true)
      $('back').onclick = () => own(false); $('back').hidden = !o.options.length
      form.onsubmit = (e) => { e.preventDefault(); const v = box.value.trim(); if (v) end(v, -1); else box.focus() }
      box.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); form.requestSubmit() } }
      skip.onclick = () => end('', -2); own(!!o.open || !o.options.length); this.show('ask', true)
    })
  }
  /** The story so far, in plain words, on an empty screen. Lines are set as text first, so nothing a player typed can be markup. */
  async card(small: string, big: string, lines: string[], ms: number) { $('cardsmall').textContent = small; $('cardbig').textContent = big; $('cardlines').replaceChildren(...lines.map((t) => { const p = document.createElement('p'); p.textContent = t; if (/\{\w+\}/.test(t)) p.innerHTML = this.words(p.innerHTML); return p })); this.show('card', true); await wait(1200); await new Promise<void>((r) => { const shut = () => { this.closing = null; removeEventListener('keydown', go); removeEventListener('pointerdown', go) }, go = (e: Event) => { if (frozen() || (e as KeyboardEvent).code === 'Escape' || (e.target as HTMLElement)?.closest?.('#menu, #mute')) return; shut(); r() }; this.closing = shut; addEventListener('keydown', go); addEventListener('pointerdown', go); void wait(ms).then(() => { shut(); r() }) }); this.show('card', false); await wait(500) }
  /** A question asked face to face. Three answers, no right one. Keys 1 to 3, or tap. */
  choose(who: string, text: string, options: string[]): Promise<number> {
    this.hush(); return new Promise((resolve) => {
      const box = $('choose'); box.replaceChildren(); const b = document.createElement('b'), p = document.createElement('p'), row = document.createElement('div'); b.textContent = who; p.textContent = text; box.append(b, p, row)
      const t0 = performance.now(), shut = () => { this.closing = null; removeEventListener('keydown', key, true); this.show('choose', false) }, end = (i: number) => { if (performance.now() - t0 < 450) return; shut(); resolve(i) }, key = (e: KeyboardEvent) => { if (frozen()) return; const i = ['Digit1', 'Digit2', 'Digit3'].indexOf(e.code); if (i >= 0 && i < options.length) { e.preventDefault(); e.stopPropagation(); end(i) } }
      options.forEach((o, i) => { const q = document.createElement('button'), k = document.createElement('kbd'); q.type = 'button'; k.textContent = String(i + 1); q.append(k, o); q.onclick = () => end(i); row.append(q) }); this.closing = shut; addEventListener('keydown', key, true); this.show('choose', true)
    })
  }
  /** Black bars slide in when the game takes the camera for a moment. */
  bars(on: boolean) { document.body.classList.toggle('film', on) }
  thinking(on: boolean) { this.show('think', on) }

  care(): Promise<void> {
    this.hush(); this.show('ask', false); this.show('care', true)
    return new Promise((r) => { $('careback').onclick = () => { this.show('care', false); r() } })
  }
  /** The plain list, for anyone who wants to read it or skipped it. met is who the player talked to, and is only given once the game is over. */
  credits(met: string[] | null) {
    const box = $('creditlist'), add = (tag: string, cls: string, text: string, to: HTMLElement = box) => { const e = document.createElement(tag); if (cls) e.className = cls; e.textContent = text; to.append(e); return e }, was = document.activeElement as HTMLElement | null
    box.replaceChildren(); add('p', 'big', ROLL.by); add('p', 'role', `${ROLL.byline}. ${ROLL.studio} presents.`)
    for (const r of [...ROLL.rows, ROLL.leans] as { role: string; names: string[]; note?: string; terms?: string; links?: string[]; hidden?: boolean }[]) { if (r.hidden) continue; const d = add('div', 'one', ''); add('h3', '', r.role, d); const p = add('div', '', '', d); add('b', '', r.names.join(', '), p); if (r.note) add('p', '', r.note, p); if (r.terms) add('p', 'terms', r.terms, p); if (r.links) { const l = add('p', 'links', '', p); for (const u of r.links) { const a = add('a', '', u.replace(/^https:\/\/(www\.)?/, ''), l) as HTMLAnchorElement; a.href = u; a.target = '_blank'; a.rel = 'noopener' } } }
    if (met) { const d = add('div', 'one', ''); add('h3', '', 'You met', d); const p = add('div', '', '', d); if (met.length) add('b', '', met.join(', '), p); add('b', '', 'The Other: you', p); add('p', '', 'The lamp was carried by you.', p) }
    add('p', 'made', ROLL.made); this.show('creditpage', true); box.scrollTop = 0; const shut = () => { this.show('creditpage', false); removeEventListener('keydown', key, true); was?.focus({ preventScroll: true }) }, key = (e: KeyboardEvent) => { if (e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); shut() } }; addEventListener('keydown', key, true); $('creditback').onclick = shut; $('creditback').focus({ preventScroll: true })
  }
  end(o: { thing: string; rows: { excuse: string; did: string; truth: string }[]; all: boolean; note: string; step: string }, again: () => void) {
    $('lead').textContent = `You kept putting off ${o.thing}.`; $('sub').textContent = o.all ? 'These were your excuses, and this is what you finally admitted.' : 'These were your excuses. You have not told the truth about all of them yet.'
    $('note').textContent = o.note; $('endline').textContent = o.step
    const list = $('ledger'); list.replaceChildren(), row(list, 'head', 'The excuse', 'What you did', 'What you admitted')
    for (const r of o.rows) row(list, r.truth ? '' : 'kept', r.excuse, r.did, r.truth || 'You did not say it. The mask stayed on.')
    this.show('end', true); $('again').onclick = again
  }
}
function row(list: HTMLElement, cls: string, a: string, b: string, c: string) { const d = document.createElement('div'); d.className = cls; for (const [tag, k, t] of [['h3', '', a], ['p', 'was', b], ['p', 'is', c]] as const) { const e = document.createElement(tag); e.className = k; e.textContent = t; d.append(e) } list.append(d) }
