// The recorded score. Dread is the bed. The big theme is only let in when it is earned.
export type Cue = 'hook' | 'wail' | 'unlit' | 'behind' | 'face' | 'shore' | 'war' | 'dawn'
interface Layer { src: AudioBufferSourceNode; gain: GainNode; tone: BiquadFilterNode; cue: Cue; to: number }
export class Score {
  private bufs = new Map<Cue, Promise<AudioBuffer | null>>(); private live = new Map<Cue, Layer>(); private want = new Map<Cue, number>()
  constructor(private ctx: AudioContext, private out: AudioNode) {}
  load(c: Cue) { let p = this.bufs.get(c); if (!p) { p = fetch(`/a/${c}.m4a`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject())).then((b) => this.ctx.decodeAudioData(b)).catch(() => null); this.bufs.set(c, p) } return p }
  /** Bring one cue to a level. rate below 1 makes it slower, lower and stranger. */
  async set(c: Cue, level: number, o: { fade?: number; tone?: number; rate?: number; from?: number } = {}) {
    this.want.set(c, level); const fade = o.fade ?? 5; let l = this.live.get(c); const t = this.ctx.currentTime
    if (!l) { if (level <= 0) return; const b = await this.load(c); if (!b || !this.want.get(c) || this.live.has(c)) return; const src = this.ctx.createBufferSource(), tone = this.ctx.createBiquadFilter(), gain = this.ctx.createGain(); src.buffer = this.loop(b); src.loop = true; src.playbackRate.value = o.rate ?? 1; tone.type = 'lowpass'; tone.frequency.value = o.tone ?? 20000; tone.Q.value = 0.4; gain.gain.value = 0; src.connect(tone).connect(gain).connect(this.out); src.start(0, o.from ?? 0); l = { src, tone, gain, cue: c, to: 0 }; this.live.set(c, l) }
    l.to = level; const n = this.ctx.currentTime; l.gain.gain.cancelScheduledValues(n); l.gain.gain.setTargetAtTime(level, n, fade / 3); if (o.tone) l.tone.frequency.setTargetAtTime(o.tone, n, fade / 3); if (o.rate) l.src.playbackRate.setTargetAtTime(o.rate, n, fade / 3)
    if (level <= 0) { const k = l; setTimeout(() => { if (k.to <= 0) { k.src.stop(); this.live.delete(k.cue) } }, fade * 1400 + 200) } void t
  }
  /** Only these cues, at these levels. Everything else leaves. */
  only(m: Partial<Record<Cue, number>>, o: Parameters<Score['set']>[2] = {}) { for (const c of new Set([...this.live.keys(), ...this.want.keys()])) if (!(c in m)) void this.set(c, 0, { fade: o.fade }); for (const c in m) void this.set(c as Cue, m[c as Cue]!, o) }
  /** Hollywood's oldest trick: take everything away. */
  hush(seconds: number) { const n = this.ctx.currentTime; for (const l of this.live.values()) { l.gain.gain.cancelScheduledValues(n); l.gain.gain.setTargetAtTime(0, n, 0.04); l.gain.gain.setTargetAtTime(l.to, n + seconds, 1.4) } }
  /** The four notes, on their own. Whoever has heard them twice knows what comes next. */
  async sting(c: 'hook' | 'wail', level = 0.6, rate = 1) { const b = await this.load(c); if (!b) return; const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = level; s.connect(g).connect(this.out); s.start() }
  private looped = new WeakMap<AudioBuffer, AudioBuffer>()
  /** Fold the last five seconds over the first five, so the loop has no seam. */
  private loop(b: AudioBuffer) { const d = this.looped.get(b); if (d) return d; const f = Math.floor(b.sampleRate * 5), n = b.length - f, o = this.ctx.createBuffer(b.numberOfChannels, n, b.sampleRate); for (let c = 0; c < b.numberOfChannels; c++) { const s = b.getChannelData(c), q = o.getChannelData(c); q.set(s.subarray(0, n)); for (let i = 0; i < f; i++) { const a = i / f; q[i] = s[i] * Math.sqrt(a) + s[n + i] * Math.sqrt(1 - a) } } this.looped.set(b, o); return o }
}
/** Recorded voices and efforts. Missing files are simply silent. */
export class Voices {
  private bufs = new Map<string, Promise<AudioBuffer | null>>(); private last = new Map<string, number>(); private now: { s: AudioBufferSourceNode; g: GainNode } | null = null; index: Record<string, number> = {}; private ready: Promise<void>
  constructor(private ctx: AudioContext, private dry: AudioNode, private wet: AudioNode) { this.ready = fetch('/v/index.json').then((r) => (r.ok ? r.json() : {})).then((j) => { this.index = j as Record<string, number> }).catch(() => {}) }
  private get(id: string) { let p = this.bufs.get(id); if (!p) { p = fetch(`/v/${id}.m4a`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject())).then((b) => this.ctx.decodeAudioData(b)).catch(() => null); this.bufs.set(id, p) } return p }
  has(id: string) { return id in this.index }
  length(id: string) { return this.index[id] ?? 0 }
  preload(prefix: string) { void this.ready.then(() => { for (const k in this.index) if (k.startsWith(prefix)) void this.get(k) }) }
  async say(id: string, room = 0.35, level = 1) { this.stop(); if (!this.has(id)) return; const b = await this.get(id); if (!b) return; this.stop(); const s = this.ctx.createBufferSource(), g = this.ctx.createGain(), w = this.ctx.createGain(); s.buffer = b; g.gain.value = level; w.gain.value = room; s.connect(g); g.connect(this.dry); g.connect(w).connect(this.wet); s.start(); this.now = { s, g } }
  stop() { if (!this.now) return; const { s, g } = this.now; this.now = null; g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.06); s.stop(this.ctx.currentTime + 0.4) }
  /** One of several takes, never the same one twice in a row, never at quite the same pitch. */
  async effort(kind: string, level = 0.8) { const n = Object.keys(this.index).filter((k) => k.startsWith(kind + '-')).length; if (!n) return; let i = Math.floor(Math.random() * n); if (n > 1 && i === this.last.get(kind)) i = (i + 1) % n; this.last.set(kind, i); const b = await this.get(`${kind}-${i + 1}`); if (!b) return; const s = this.ctx.createBufferSource(), g = this.ctx.createGain(), w = this.ctx.createGain(); s.buffer = b; s.playbackRate.value = 0.95 + Math.random() * 0.1; g.gain.value = level * (0.85 + Math.random() * 0.3); w.gain.value = 0.3; s.connect(g); g.connect(this.dry); g.connect(w).connect(this.wet); s.start() }
}
