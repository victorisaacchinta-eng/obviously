// What you hear besides the score and the voices. The sounds are recorded, see bank.ts. If that file does not arrive, the ones made in code below play instead.
import { Bank } from './bank.js'
import { Score, Voices } from './score.js'

type Mood = 'shore' | 'sloth' | 'greed' | 'wrath' | 'self' | 'dawn'

const CHORDS: Record<Mood, number[][]> = {
  shore: [[45, 52, 57, 60], [41, 48, 57, 60], [43, 50, 55, 59], [45, 52, 57, 64]],
  sloth: [[45, 52, 59, 60], [41, 48, 55, 60], [38, 45, 53, 57], [40, 47, 55, 59]],
  greed: [[38, 50, 57, 62], [41, 53, 57, 65], [36, 48, 55, 64], [38, 50, 57, 66]],
  wrath: [[33, 45, 48, 52], [34, 46, 50, 53], [33, 45, 51, 52], [32, 44, 50, 53]],
  self: [[33, 45, 52, 57], [33, 45, 51, 57], [33, 44, 52, 56], [33, 45, 52, 60]],
  dawn: [[48, 55, 60, 64], [53, 57, 60, 65], [55, 59, 62, 67], [48, 55, 64, 72]],
}
type Floor = 'stone' | 'snow' | 'marble' | 'earth' | 'water' | 'hall'
/** How long each place answers in seconds, and how loud. The open shore hardly answers at all. */
const ROOM: Record<Floor, [number, number]> = { stone: [1.3, 0.16], snow: [4.4, 0.42], marble: [3.4, 0.36], earth: [1, 0.12], water: [5, 0.45], hall: [3.6, 0.36] }
const BREEZE: Record<Mood, number> = { shore: 0.055, sloth: 0.1, greed: 0.025, wrath: 0.06, self: 0.012, dawn: 0.02 }
const hz = (m: number) => 440 * 2 ** ((m - 69) / 12)

export class Sound {
  private ctx?: AudioContext
  private out!: GainNode
  private wet!: ConvolverNode
  private windGain!: GainNode
  private windTone!: BiquadFilterNode
  private noise!: AudioBuffer
  private mood: Mood = 'shore'
  private step = 0
  recorded = false
  private next = 0
  muted = false
  score!: Score; voices!: Voices; private duck!: GainNode; private bank?: Bank

  /** For a sound that only one place needs. */
  get context(): [AudioContext, AudioNode] | null { return this.ctx ? [this.ctx, this.out] : null }
  start() {
    if (this.ctx) { void this.ctx.resume(); return }
    const c = (this.ctx = new AudioContext())
    this.out = c.createGain(); this.out.gain.value = this.muted ? 0 : 0.8 * this.level
    const lim = c.createDynamicsCompressor(); this.out.connect(lim).connect(c.destination)
    this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate)
    const d = this.noise.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    // a long stone hall
    const len = c.sampleRate * 4.5, ir = c.createBuffer(2, len, c.sampleRate)
    for (let ch = 0; ch < 2; ch++) {
      const x = ir.getChannelData(ch)
      for (let i = 0; i < len; i++) x[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3.2
    }
    this.wet = c.createConvolver(); this.wet.buffer = ir
    const w = c.createGain(); w.gain.value = 0.55; this.wet.connect(w).connect(this.out)
    this.duck = c.createGain(); this.duck.gain.value = 1; this.duck.connect(this.out); this.score = new Score(c, this.duck); this.voices = new Voices(c, this.out, this.wet); this.bank = new Bank(c, this.out); this.bank.place(...ROOM[this._floor])
    const n = c.createBufferSource(); n.buffer = this.noise; n.loop = true
    this.windTone = c.createBiquadFilter(); this.windTone.type = 'bandpass'; this.windTone.frequency.value = 420; this.windTone.Q.value = 0.8
    this.windGain = c.createGain(); this.windGain.gain.value = 0.05
    n.connect(this.windTone).connect(this.windGain).connect(this.out); n.start()
    const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 0.09; lg.gain.value = 190
    lfo.connect(lg).connect(this.windTone.frequency); lfo.start()
    this.next = c.currentTime + 0.1
    setInterval(() => this.tick(), 400)
  }
  /** Lean the music back while someone speaks. */
  speak(id: string, room?: number, level?: number) { if (!this.ctx || !this.voices.has(id)) return 0; const n = this.voices.length(id), t = this.ctx.currentTime; this.duck.gain.cancelScheduledValues(t); this.duck.gain.setTargetAtTime(0.5, t, 0.25); this.duck.gain.setTargetAtTime(1, t + n, 0.9); void this.voices.say(id, room, level); return n }
  effort(kind: string, level?: number) { if (this.ctx) void this.voices.effort(kind, level) }
  /** The whole hall holds its breath while the game is paused. */
  hold(on: boolean) { if (this.ctx) void (on ? this.ctx.suspend() : this.ctx.resume()) }
  /** How loud everything is, from 0 to 1. */
  level = 1
  volume(v: number) { this.level = v; if (this.ctx) this.out.gain.setTargetAtTime(this.muted ? 0 : 0.8 * v, this.ctx.currentTime, 0.05) }
  toggle() { this.muted = !this.muted; this.volume(this.level); return this.muted }
  setMood(m: Mood) {
    this.mood = m; this.step = 0
    if (!this.ctx) return
    if (!this.bank?.has('wind')) this.windGain.gain.setTargetAtTime(BREEZE[m], this.ctx.currentTime, 2)
  }
  private tick() {
    const c = this.ctx!; if (this.recorded) return
    if (c.state !== 'running') { this.next = c.currentTime + 0.1; return }
    if (this.next < c.currentTime) this.next = c.currentTime + 0.05
    while (this.next < c.currentTime + 1) {
      const chord = CHORDS[this.mood][this.step++ % 4], len = this.mood === 'wrath' ? 5 : 7
      chord.forEach((m, i) => this.voice(hz(m), this.next + i * 0.12, len + 1.5, i === 0 ? 0.075 : 0.036))
      if (this.mood === 'wrath') for (let b = 0; b < 5; b++) this.thump(this.next + b, 48, 0.32)
      if (this.mood === 'self') { this.thump(this.next, 42, 0.22); this.thump(this.next + 0.35, 40, 0.16) }
      this.next += len
    }
  }
  /** A soft, choir-like voice: two detuned saws through vowel filters. */
  private voice(f: number, t: number, len: number, g: number) {
    const c = this.ctx!, amp = c.createGain()
    amp.gain.setValueAtTime(0, t); amp.gain.linearRampToValueAtTime(g, t + 2.2); amp.gain.setValueAtTime(g, t + len - 2.6); amp.gain.linearRampToValueAtTime(0, t + len)
    const low = c.createBiquadFilter(); low.type = 'lowpass'; low.frequency.value = Math.min(1500, f * 4.5); low.Q.value = 0.6
    for (const det of [-7, 6]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = det; o.connect(low); o.start(t); o.stop(t + len) }
    low.connect(amp); amp.connect(this.out); amp.connect(this.wet)
  }
  private thump(t: number, f: number, g: number) {
    const c = this.ctx!, o = c.createOscillator(), a = c.createGain()
    o.frequency.setValueAtTime(f * 2.2, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.12)
    a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(0.001, t + 0.5)
    o.connect(a); a.connect(this.out); a.connect(this.wet); o.start(t); o.stop(t + 0.55)
  }
  private burst(f: number, len: number, g: number, q = 1, type: BiquadFilterType = 'bandpass') {
    const c = this.ctx!, t = c.currentTime, s = c.createBufferSource(), b = c.createBiquadFilter(), a = c.createGain()
    s.buffer = this.noise; b.type = type; b.frequency.value = f; b.Q.value = q
    a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(0.001, t + len)
    s.connect(b).connect(a); a.connect(this.out); a.connect(this.wet); s.start(t, Math.random()); s.stop(t + len)
  }
  private ring(f: number, len: number, g: number, type: OscillatorType = 'sine', delay = 0) {
    const c = this.ctx!, t = c.currentTime + delay, o = c.createOscillator(), a = c.createGain()
    o.type = type; o.frequency.value = f; a.gain.setValueAtTime(0.0001, t); a.gain.exponentialRampToValueAtTime(g, t + 0.008); a.gain.exponentialRampToValueAtTime(0.0001, t + len)
    o.connect(a); a.connect(this.out); a.connect(this.wet); o.start(t); o.stop(t + len + 0.05)
  }
  /** What is under his feet, and what the place sounds like behind the music. */
  private _floor: Floor = 'stone'; private rest = 3; private flare = 0; private blow = 0
  get floor() { return this._floor }
  set floor(f: Floor) { if (f !== this._floor) { this._floor = f; this.bank?.place(...ROOM[f]) } }
  private foot() {
    const r = Math.random()
    if (this.floor === 'snow') { this.burst(1100 + r * 500, 0.16, 0.045, 0.7); this.burst(420, 0.1, 0.035, 0.8) }
    else if (this.floor === 'marble') { this.burst(620 + r * 160, 0.05, 0.05); this.burst(2900, 0.022, 0.02) }
    else if (this.floor === 'earth') { this.burst(170 + r * 60, 0.1, 0.075); this.burst(900, 0.06, 0.012, 0.6) }
    else if (this.floor === 'water') { this.burst(800 + r * 600, 0.2, 0.04, 0.8); this.burst(260, 0.09, 0.04) }
    else { this.burst(280 + r * 130, 0.07, 0.05); this.burst(1900, 0.025, 0.012) }
  }
  private swell(f: number, len: number, g: number, q = 0.6) {
    const c = this.ctx!, t = c.currentTime, s = c.createBufferSource(), b = c.createBiquadFilter(), a = c.createGain(); s.buffer = this.noise; s.loop = true; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q
    a.gain.setValueAtTime(0.0001, t); a.gain.linearRampToValueAtTime(g, t + len * 0.45); a.gain.linearRampToValueAtTime(0.0001, t + len); s.connect(b).connect(a); a.connect(this.out); a.connect(this.wet); s.start(t, Math.random()); s.stop(t + len)
  }
  /** Surf on the shore, sleepers in the snow, coins somewhere in the gold, embers in the field, drops over still water. */
  ambient(dt: number, lamp = 0) {
    if (!this.ctx || this.ctx.state !== 'running') return; const r = Math.random, b = this.bank; this.rest -= dt; this.flare = Math.max(0, this.flare - dt / 5); this.blow = Math.max(0, this.blow - dt)
    if (b?.has('wind')) { this.windGain.gain.value = 0; b.hold('wind', BREEZE[this.mood] / 0.07 + (this.blow > 0 ? 1.6 : 0), this.blow > 0 ? 0.5 : 1.6); b.hold('embers', lamp * (0.7 + 1.6 * this.flare)) } // the small flame he carries
    if (this.rest > 0) return
    if (b?.has('surf')) {
      const [n, a, z] = { snow: ['amb_snow', 4, 6], marble: ['amb_gold', 2.5, 4.5], earth: ['amb_field', 0.5, 1.6], water: ['amb_water', 1.2, 3.4], hall: ['amb_hall', 6, 7], stone: ['surf', 3.4, 3] }[this._floor] as [string, number, number]; this.rest = a + r() * z; b.play(n, { far: n === 'surf' ? 0 : 2 + r() * 12, rate: 0.92 + r() * 0.16 }); return
    }
    if (this.floor === 'snow') { this.rest = 2.6 + r() * 3.4; if (r() < 0.6) { this.swell(340 + r() * 120, 2.2, 0.03, 1.4) } else this.ring(74 + r() * 26, 0.7, 0.014, 'sawtooth') }
    else if (this.floor === 'marble') { this.rest = 1.6 + r() * 3.6; for (let i = 0, n = 2 + r() * 4; i < n; i++) this.ring(2300 + r() * 1900, 0.2, 0.0055, 'sine', i * (0.06 + r() * 0.06)) }
    else if (this.floor === 'earth') { this.rest = 0.1 + r() * 0.55; this.burst(1500 + r() * 2600, 0.03, 0.01 + r() * 0.02, 2) }
    else if (this.floor === 'water') { this.rest = 0.9 + r() * 2.8; this.ring(820 + r() * 760, 0.16, 0.02); this.ring(1500 + r() * 500, 0.1, 0.006, 'sine', 0.05) }
    else if (this.floor === 'hall') { this.rest = 5 + r() * 6; if (r() < 0.5) this.ring(110, 5, 0.014); else this.ring(62 + r() * 14, 0.9, 0.016, 'sawtooth') }
    else { this.rest = 4 + r() * 3; this.swell(300 + r() * 160, 4.2, 0.045, 0.5) }
  }
  /** One long breath of wind. */
  gust(s: number) { if (this.ctx?.state !== 'running') return; if (this.bank?.has('wind')) this.blow = s; else this.swell(330, s * 1.6, 0.11, 0.7) }
  /** Everything stops. Not a pause in the music: silence. */
  still(s: number) { if (!this.ctx || this.muted) return; const g = this.out.gain, t = this.ctx.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(0.0001, t, 0.05); g.setTargetAtTime(0.8 * this.level, t + s, 0.12) }
  play(name: 'step' | 'swing' | 'stone' | 'break' | 'later' | 'coin' | 'drop' | 'crack' | 'guard' | 'hurt' | 'split' | 'fade' | 'bell' | 'plate' | 'light' | 'jump' | 'thunder' | 'rise' | 'warn' | 'wick' | 'puff' | 'nudge' | 'click' | 'talk', n = 0) {
    if (!this.ctx || this.ctx.state !== 'running') return
    const key = name === 'step' ? `step_${this._floor === 'hall' ? 'stone' : this._floor}` : name; if (name === 'light') this.flare = 1
    if (this.bank?.has(key)) { this.bank.play(key, { rate: name === 'coin' ? 2 ** ((n % 12) / 30) : name === 'drop' ? 1 - (n % 20) * 0.008 : 1 }); return }
    const t = this.ctx.currentTime
    switch (name) {
      case 'step': this.foot(); break
      case 'thunder': this.burst(90, 3.2, 0.5, 0.4, 'lowpass'); this.thump(t, 34, 0.5); break
      case 'rise': this.burst(180, 1.3, 0.3, 0.6); this.thump(t, 44, 0.5); break
      case 'warn': this.burst(520, 0.5, 0.1, 4); this.ring(98, 0.7, 0.12, 'sawtooth'); break
      case 'wick': this.burst(2600, 0.07, 0.05, 1.2); this.burst(620, 0.5, 0.055, 0.5); this.burst(240, 0.35, 0.05, 0.6); break
      case 'puff': this.burst(420, 0.32, 0.05, 0.5, 'lowpass'); break
      case 'jump': this.burst(500, 0.12, 0.04); break
      case 'swing': this.burst(1500, 0.14, 0.07, 2); break
      case 'stone': this.burst(900, 0.16, 0.28); this.thump(t, 70, 0.4); break
      case 'break': this.burst(420, 0.9, 0.42, 0.5); this.thump(t, 46, 0.7); break
      case 'later': this.ring(660, 1.6, 0.07); this.ring(495, 1.9, 0.07, 'sine', 0.12); this.ring(330, 2.4, 0.06, 'sine', 0.26); break
      case 'coin': this.ring(880 * 2 ** ((n % 12) / 12), 0.5, 0.06, 'triangle'); this.ring(1760 * 2 ** ((n % 12) / 12), 0.4, 0.025); break
      case 'drop': this.ring(300 - n * 4, 0.7, 0.07, 'triangle'); break
      case 'crack': this.burst(1800, 0.25, 0.2, 0.7); this.burst(300, 0.6, 0.25, 0.5); break
      case 'guard': this.ring(210, 0.9, 0.14, 'triangle'); this.ring(337, 0.7, 0.07, 'square'); this.burst(2600, 0.08, 0.14); break
      case 'hurt': this.thump(t, 55, 0.6); this.burst(240, 0.3, 0.22); break
      case 'split': this.burst(700, 0.5, 0.22, 3); this.ring(139, 1.2, 0.1, 'sawtooth'); break
      case 'fade': this.burst(1200, 1.4, 0.05, 0.6); this.ring(392, 2, 0.05); break
      case 'bell': this.ring(110, 6, 0.2); this.ring(220.7, 5, 0.1); this.ring(329, 4, 0.06); this.ring(554, 2.4, 0.04); break
      case 'plate': this.burst(3000, 0.5, 0.3, 0.6); this.ring(174, 3, 0.16, 'triangle'); this.thump(t, 40, 0.8); break
      case 'light': this.ring(523, 2.2, 0.07); this.ring(659, 2.4, 0.06, 'sine', 0.1); this.ring(784, 2.8, 0.06, 'sine', 0.2); break
    }
  }
}
