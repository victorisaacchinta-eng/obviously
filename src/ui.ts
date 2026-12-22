const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
/** The test robot reads faster than people do. */
export const pace = { k: 1 }
export const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms * pace.k))

/** What each control is called. Hints are written with {names} in them, so a key is only ever named here. */
const KEYS: Record<string, string> = { hold: '<kbd>E</kbd>', strike: '<kbd>J</kbd> or click to strike', later: '<kbd>L</kbd> for later', speak: '<kbd>E</kbd> to speak', walk: '<kbd>W</kbd> to walk', look: 'Move the mouse to look', menu: '<kbd>Esc</kbd>' }

export interface AskOptions { kicker?: string; question: string; prefix?: string; placeholder?: string; skip?: string | null; button?: string; help?: string }

export class UI {
  private token = 0
  owner = ''
  /** Plays the recording for a line and returns how long it runs, in seconds. */
  voice: (text: string, id?: string) => number = () => 0
  private meterLabel = ''
  words(t: string) { return t.replace(/\{(\w+)\}/g, (_, k: string) => KEYS[k] ?? k) }
  show(id: string, on: boolean) { $(id).classList.toggle('on', on) }

  /** One line of narration. Later lines replace earlier ones. */
  async say(text: string, ms = 3600, who = '', id?: string) {
    const my = ++this.token, el = $('line')
    el.classList.remove('on'); await wait(180)
    if (my !== this.token) return
    el.replaceChildren()
    if (who) { const b = document.createElement('b'); b.textContent = who; el.append(b) }
    el.append(document.createTextNode(text)); el.classList.add('on'); ms = Math.max(ms, this.voice(text, id) * 1000 + 700)
    await wait(ms); if (my === this.token) el.classList.remove('on')
  }
  hush() { this.token++; $('line').classList.remove('on') }
  hint(html: string) { const h = $('hint'); if (h.dataset.v === html) return; h.dataset.v = html; if (html) h.innerHTML = this.words(html); h.classList.toggle('on', html !== '') }
  /** The prompt nobody can miss: low and central, where the eyes are in a fight. 'stop' also dims the world. */
  call(html: string, level: 'soft' | 'loud' | 'stop' = 'soft') { const c = $('call'); document.body.classList.toggle('stopped', level === 'stop' && html !== ''); if (c.dataset.v === html && c.dataset.l === level) return; c.dataset.v = html; c.dataset.l = level; if (html) c.innerHTML = this.words(html); c.className = html ? `on ${level}` : '' }
  /** Words that stand beside someone in the world, where the player is already looking. x and y are fractions of the screen. */
  mark(html: string, x = 0.5, y = 0.5, hot = false) { const m = $('mark'); if (m.dataset.v !== html) { m.dataset.v = html; if (html) m.innerHTML = this.words(html) } m.className = html ? (hot ? 'on hot' : 'on') : ''; if (html) { m.style.left = `${Math.max(0.16, Math.min(0.84, x)) * 100}%`; m.style.top = `${Math.max(0.24, Math.min(0.8, y)) * 100}%` } }
  /** A small mark that rises from where something happened. x and y are fractions of the screen. */
  pop(text: string, x: number, y: number) { const p = document.createElement('p'); p.className = 'pop'; p.textContent = text; p.style.left = `${x * 100}%`; p.style.top = `${y * 100}%`; document.body.append(p); setTimeout(() => p.remove(), 1500) }
  /** How many are left, as flames. */
  count(label: string, n: number | null) { const c = $('count'), was = Number(c.dataset.n ?? 0); c.classList.toggle('on', n !== null); if (n === null) { c.dataset.n = '0'; return } if (was === n && c.dataset.t === label) return; c.dataset.n = String(n); c.dataset.t = label; c.innerHTML = `<span>${label}</span>` + Array.from({ length: n }, (_, i) => `<i class="${i >= was && was > 0 ? 'new' : ''}"></i>`).join('') + `<b>${n}</b>` }
  meter(label: string, v: number | null, text = '') {
    const m = $('meter'); m.classList.toggle('on', v !== null); if (v === null) return
    if (label !== this.meterLabel) { this.meterLabel = label; $('mlabel').textContent = label }
    $('mfill').style.transform = `scaleX(${Math.max(0, Math.min(1, v))})`; $('mtext').textContent = text; m.classList.toggle('low', v < 0.28 && label !== 'Gold')
  }
  async fade(on: boolean, ms = 900, white = false) { const f = $('fade'); f.style.background = white ? '#ffe9cb' : '#05070a'; f.style.transitionDuration = `${ms}ms`; f.classList.toggle('on', on); await wait(ms) }
  async title(name: string, line: string) {
    $('rname').textContent = name; $('rline').textContent = line; this.show('realm', true); setTimeout(() => this.voice(line), 900); await wait(5000); this.show('realm', false)
  }
  flash(kind: 'hurt' | 'light' | 'warm') { const f = $('flash'); f.className = ''; void f.offsetWidth; f.className = kind }

  ask(o: AskOptions): Promise<string | null> {
    return new Promise((resolve) => {
      const box = $<HTMLTextAreaElement>('answer'), form = $<HTMLFormElement>('askform'), skip = $<HTMLButtonElement>('skip')
      $('kicker').textContent = o.kicker ?? ''; $('question').textContent = o.question; $('prefix').textContent = o.prefix ?? ''; $('help').textContent = o.help ?? ''
      box.value = ''; box.placeholder = o.placeholder ?? ''; box.setAttribute('aria-label', `${o.question} ${o.prefix ?? ''}`)
      $('send').textContent = o.button ?? 'Say it'
      skip.hidden = o.skip === null; skip.textContent = o.skip ?? "I'd rather not say"
      this.show('ask', true); setTimeout(() => box.focus({ preventScroll: true }), 350)
      const end = (v: string | null) => { form.onsubmit = (e) => e.preventDefault(); skip.onclick = null; box.onkeydown = null; box.blur(); this.show('ask', false); resolve(v) }
      form.onsubmit = (e) => { e.preventDefault(); const v = box.value.trim(); if (v) end(v); else box.focus() }
      box.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); form.requestSubmit() } }
      skip.onclick = () => end(null)
    })
  }
  /** A question asked face to face. Three answers, no right one. Keys 1 to 3, or tap. */
  choose(who: string, text: string, options: string[]): Promise<number> {
    this.hush(); return new Promise((resolve) => {
      const box = $('choose'); box.replaceChildren(); const b = document.createElement('b'), p = document.createElement('p'), row = document.createElement('div'); b.textContent = who; p.textContent = text; box.append(b, p, row)
      const end = (i: number) => { removeEventListener('keydown', key, true); this.show('choose', false); resolve(i) }, key = (e: KeyboardEvent) => { const i = ['Digit1', 'Digit2', 'Digit3'].indexOf(e.code); if (i >= 0 && i < options.length) { e.preventDefault(); e.stopPropagation(); end(i) } }
      options.forEach((o, i) => { const q = document.createElement('button'), k = document.createElement('kbd'); q.type = 'button'; k.textContent = String(i + 1); q.append(k, o); q.onclick = () => end(i); row.append(q) }); addEventListener('keydown', key, true); this.show('choose', true)
    })
  }
  /** Black bars slide in when the game takes the camera for a moment. */
  bars(on: boolean) { document.body.classList.toggle('film', on) }
  thinking(on: boolean) { this.show('think', on) }

  care(): Promise<void> {
    this.hush(); this.show('ask', false); this.show('care', true)
    return new Promise((r) => { $('careback').onclick = () => { this.show('care', false); r() } })
  }
  end(rows: { realm: string; excuse: string; truth: string }[], again: () => void, note = '') {
    $('note').textContent = note
    const list = $('ledger'); list.replaceChildren()
    for (const r of rows) {
      const d = document.createElement('div'), n = document.createElement('h3'), a = document.createElement('p'), b = document.createElement('p')
      n.textContent = r.realm; a.className = 'was'; a.textContent = r.excuse; b.className = 'is'; b.textContent = r.truth; d.append(n, a, b); list.append(d)
    }
    this.show('end', true); $('again').onclick = again
  }
}
