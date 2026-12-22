const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
export const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

export interface AskOptions { kicker?: string; question: string; prefix?: string; placeholder?: string; skip?: string | null; button?: string }

export class UI {
  private token = 0
  owner = ''
  /** Plays the recording for a line and returns how long it runs, in seconds. */
  voice: (text: string, id?: string) => number = () => 0
  private meterLabel = ''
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
  hint(html: string) { const h = $('hint'); if (h.dataset.v === html) return; h.dataset.v = html; if (html) h.innerHTML = html; h.classList.toggle('on', html !== '') }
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
      $('kicker').textContent = o.kicker ?? ''; $('question').textContent = o.question; $('prefix').textContent = o.prefix ?? ''
      box.value = ''; box.placeholder = o.placeholder ?? ''; box.setAttribute('aria-label', `${o.question} ${o.prefix ?? ''}`)
      $('send').textContent = o.button ?? 'Say it'
      skip.hidden = o.skip === null; skip.textContent = o.skip ?? "I'd rather not say"
      this.show('ask', true); setTimeout(() => box.focus({ preventScroll: true }), 350)
      const end = (v: string | null) => { form.onsubmit = null; skip.onclick = null; box.onkeydown = null; box.blur(); this.show('ask', false); resolve(v) }
      form.onsubmit = (e) => { e.preventDefault(); const v = box.value.trim(); if (v) end(v); else box.focus() }
      box.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); form.requestSubmit() } }
      skip.onclick = () => end(null)
    })
  }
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
