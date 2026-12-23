// Recorded sounds, all of them in one file. SOUNDS.md says where every recording comes from.
import INDEX from '../shared/sounds.json'
const AT = INDEX as unknown as Record<string, [start: number, length: number][]>
export interface Hit { rate?: number; level?: number; far?: number }
export class Bank {
  private all: AudioBuffer | null = null; private last = new Map<string, number>(); private loops = new Map<string, GainNode>(); private room: ConvolverNode; private send: GainNode
  constructor(private ctx: AudioContext, private out: AudioNode) {
    this.room = ctx.createConvolver(); this.send = ctx.createGain(); this.send.gain.value = 0; this.room.connect(this.send).connect(out)
    void fetch('/s/sounds.m4a').then((r) => (r.ok ? r.arrayBuffer() : Promise.reject())).then((b) => ctx.decodeAudioData(b)).then((b) => { this.all = b }).catch(() => { /* the sounds made in code take over */ })
  }
  has(n: string) { return !!this.all && n in AT }
  /** How long this place answers, in seconds, and how loud. */
  place(len: number, amount: number) {
    const c = this.ctx, n = Math.floor(c.sampleRate * len), b = c.createBuffer(2, n, c.sampleRate); for (let k = 0; k < 2; k++) { const x = b.getChannelData(k); let low = 0; for (let i = 0; i < n; i++) { const u = i / n; low += (Math.random() * 2 - 1 - low) * (0.75 - 0.6 * u); x[i] = low * (1 - u) ** 3.2 } } // the longer it hangs, the duller it gets
    this.room.buffer = b; this.send.gain.setTargetAtTime(amount, c.currentTime, 0.1)
  }
  /** Never the same version twice in a row, never at quite the same pitch or loudness. far: metres away, which makes it quieter and duller. */
  play(n: string, { rate = 1, level = 1, far = 0 }: Hit = {}) {
    const v = AT[n]; if (!this.all || !v) return; let i = Math.floor(Math.random() * v.length); if (v.length > 1 && i === this.last.get(n)) i = (i + 1) % v.length; this.last.set(n, i)
    const c = this.ctx, s = c.createBufferSource(), g = c.createGain(), r = rate * (0.955 + Math.random() * 0.09); s.buffer = this.all; s.playbackRate.value = r; g.gain.value = (level * (0.86 + Math.random() * 0.28)) / (1 + far / 7); let end: AudioNode = s
    if (far > 3) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = Math.max(700, 9000 / (1 + far / 6)); s.connect(f); end = f }
    end.connect(g); g.connect(this.out); g.connect(this.room); s.start(0, v[i][0], v[i][1]); s.onended = () => g.disconnect()
  }
  /** A sound that goes on for as long as the place does. */
  hold(n: string, level: number, soft = 0.8) {
    if (!this.has(n)) return; let g = this.loops.get(n); const c = this.ctx
    if (!g) { const s = c.createBufferSource(), [a, l] = AT[n][0]; g = c.createGain(); g.gain.value = 0; s.buffer = this.all; s.loop = true; s.loopStart = a; s.loopEnd = a + l; s.connect(g).connect(this.out); s.start(0, a); this.loops.set(n, g) }
    g.gain.setTargetAtTime(level, c.currentTime, soft)
  }
}
