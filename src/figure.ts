import * as THREE from 'three'
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { own, type Own } from './own.js'
import { air, fresh, view, bake, clamp, copyMat, damp, smooth, flame, kit, model, prop, scanned, tex, weather } from './engine.js'

// ---------------------------------------------------------------- the cloak: simulated cloth
const COLS = 40, ROWS = 21, V = THREE.Vector3
interface Cap { a: THREE.Vector3; b: THREE.Vector3; r: number }
class Cloak {
  mesh: THREE.Mesh; private p: Float64Array; private q: Float64Array; private shown: Float32Array; private rest: number[][] = []; private links: { a: Uint16Array; b: Uint16Array; l: Float64Array; ka: Float64Array; kb: Float64Array }; private form: Float64Array; private geo = new THREE.BufferGeometry(); ready = false; wind = new V(0, 0, 0)
  constructor(mat: THREE.Material, private gap: number, private hem: number, private open = false, private wide = 1, private len = 1, under = 0) {
    const n = COLS * ROWS; this.p = new Float64Array(n * 3); this.q = new Float64Array(n * 3); this.shown = new Float32Array(n * 3)
    const uv = new Float32Array(n * 2), ix: number[] = []
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) { const i = r * COLS + c; uv[i * 2] = (c / COLS) * 5; uv[i * 2 + 1] = (r / ROWS) * 2.7; if (r >= under && r < ROWS - 1 && c < COLS - 1) ix.push(i, i + 1, i + COLS, i + 1, i + COLS + 1, i + COLS) }
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.shown, 3).setUsage(THREE.DynamicDrawUsage)); this.geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage)); this.geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); this.geo.setIndex(ix)
    this.mesh = new THREE.Mesh(this.geo, mat); this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true
    const S = (r: number, c: number) => this.shape(r / (ROWS - 1), c / (COLS - 1))
    const link = (a: number, b: number, k: number, x: THREE.Vector3, y: THREE.Vector3) => this.rest.push([a, b, x.distanceTo(y), k])
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const i = r * COLS + c, s = S(r, c)
      if (c < COLS - 1) link(i, i + 1, 1, s, S(r, c + 1)); if (r < ROWS - 1) link(i, i + COLS, 1, s, S(r + 1, c))
      if (c < COLS - 1 && r < ROWS - 1) { link(i, i + COLS + 1, 0.5, s, S(r + 1, c + 1)); link(i + 1, i + COLS, 0.5, S(r, c + 1), S(r + 1, c)) }
      if (!open && c === 0 && r > 2 && r < 13) this.rest.push([i, i + COLS - 1, 0.03, 0.9])
      if (c < COLS - 2) link(i, i + 2, 0.7, s, S(r, c + 2)); if (r < ROWS - 2) link(i, i + COLS * 2, 0.22, s, S(r + 2, c))
    }
    // The same threads in plain number arrays. This loop runs hundreds of thousands of times a second, and lists of lists made it four times slower.
    const PIN = COLS * 3, live = this.rest.filter(([a, b]) => a >= PIN || b >= PIN), m = live.length,
      // threads that share a point never follow each other: then the processor can work on several at once, and the cloak costs half
      turn = (a: number, b: number) => { const ra = Math.floor(a / COLS), ca = a % COLS, dr = Math.floor(b / COLS) - ra, dc = (b % COLS) - ca; return dr === 0 && dc === 1 ? ca % 2 : dr === 1 && dc === 0 ? 2 + (ra % 2) : dr === 1 && dc === 1 ? 4 + (ra % 2) : dr === 1 && dc === -1 ? 6 + (ra % 2) : dr === 0 && dc === 2 ? 8 + ((ca >> 1) % 2) : dr === 2 ? 10 + ((ra >> 1) % 2) : 12 }, k = (this.links = { a: new Uint16Array(m), b: new Uint16Array(m), l: new Float64Array(m), ka: new Float64Array(m), kb: new Float64Array(m) })
    live.sort((x, y) => turn(x[0], x[1]) - turn(y[0], y[1])); live.forEach(([a, b, L, f], i) => { const wa = a < PIN ? 0 : 1, wb = b < PIN ? 0 : 1; k.a[i] = a * 3; k.b[i] = b * 3; k.l[i] = L; k.ka[i] = (f * wa) / (wa + wb); k.kb[i] = (f * wb) / (wa + wb) }); this.rest = []
    this.form = new Float64Array(PIN * 3); for (let r = 0; r < 3; r++) for (let c = 0; c < COLS; c++) { const s = S(r, c); this.form.set([s.x, s.y, s.z], (r * COLS + c) * 3) }
  }
  /** Rest shape around the shoulders. t: neck to hem, u: around the body. */
  shape(t: number, u: number) {
    const a = this.open ? this.gap + u * (Math.PI * 2 - this.gap * 2) : this.gap + u * (Math.PI * 2 - 0.12), over = 1 + (u < 0.08 ? 0.05 : 0)
    const s = Math.min(1, t / 0.12), rx = 0.12 + 0.135 * Math.sin((s * Math.PI) / 2) + Math.max(0, t - 0.12) * this.hem, rz = 0.115 + 0.055 * Math.sin((s * Math.PI) / 2) + Math.max(0, t - 0.12) * this.hem * 1.12
    const fold = 1 + (Math.sin(a * 8) * 0.085 + Math.sin(a * 13 + 1) * 0.03 + Math.sin(a * 3) * 0.04) * Math.min(1, t * 1.8)
    const wd = 1 + (this.wide - 1) * s; return new V(Math.sin(a) * rx * over * fold * wd, -0.075 * (1 - Math.cos((s * Math.PI) / 2)) - Math.max(0, t - 0.12) * 1.5 * this.len, Math.cos(a) * rz * over * fold * wd)
  }
  reset(m: THREE.Matrix4) { const v = new V(); for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) { v.copy(this.shape(r / (ROWS - 1), c / (COLS - 1))).applyMatrix4(m); this.p.set([v.x, v.y, v.z], (r * COLS + c) * 3) } this.q.set(this.p); this.ready = true }
  private lastY = 0; private lastX = 0; private lastZ = 0; /** how much of his own speed the cloth does not feel. Without it a runner drags a board behind him */ carry = 0
  step(m: THREE.Matrix4, caps: Cap[], dt: number, floor: number, time: number, rounds = 7) {
    if (!this.ready) { this.reset(m); this.lastX = m.elements[12]; this.lastY = m.elements[13]; this.lastZ = m.elements[14] }
    if (this.carry) { const dx = (m.elements[12] - this.lastX) * this.carry, dz = (m.elements[14] - this.lastZ) * this.carry; if (Math.abs(dx) + Math.abs(dz) < 0.6) for (let j = COLS * 9; j < COLS * ROWS * 3; j += 3) { this.p[j] += dx; this.q[j] += dx; this.p[j + 2] += dz; this.q[j + 2] += dz } this.lastX = m.elements[12]; this.lastZ = m.elements[14] }
    { const up = (m.elements[13] - this.lastY) * 0.85; this.lastY = m.elements[13]; if (Math.abs(up) > 1e-4 && Math.abs(up) < 0.5) for (let j = 1; j < COLS * ROWS * 3; j += 3) { this.p[j] += up; this.q[j] += up } } // a jump carries the cloth with it, or it would fly over his head
    const p = this.p, q = this.q, n = COLS * ROWS, pinned = COLS * 3, F = this.form, e = m.elements, N = n * 3, P0 = pinned * 3; { const x = F[0], y = F[1], z = F[2]; if (Math.hypot(e[0] * x + e[4] * y + e[8] * z + e[12] - p[0], e[1] * x + e[5] * y + e[9] * z + e[13] - p[1], e[2] * x + e[6] * y + e[10] * z + e[14] - p[2]) > 0.6) this.reset(m) } // a jump, not a step: hang it again instead of dragging it through the air
    for (let i = 0; i < P0; i += 3) { const x = F[i], y = F[i + 1], z = F[i + 2]; p[i] = q[i] = e[0] * x + e[4] * y + e[8] * z + e[12]; p[i + 1] = q[i + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; p[i + 2] = q[i + 2] = e[2] * x + e[6] * y + e[10] * z + e[14] }
    const g = -9.5 * dt * dt, wx = this.wind.x * dt * dt, wz = this.wind.z * dt * dt, t1 = time * 2.1, t2 = time * 0.9
    for (let j = P0; j < N; j += 3) {
      const x = p[j], y = p[j + 1], z = p[j + 2], gust = 0.5 + 0.8 * Math.sin(t1 + x * 3 + z * 2 + y * 2.4) * Math.sin(t2 + z); let dx = (x - q[j]) * 0.965, dy = (y - q[j + 1]) * 0.965, dz = (z - q[j + 2]) * 0.965
      dx = dx < -0.11 ? -0.11 : dx > 0.11 ? 0.11 : dx; dy = dy < -0.11 ? -0.11 : dy > 0.11 ? 0.11 : dy; dz = dz < -0.11 ? -0.11 : dz > 0.11 ? 0.11 : dz
      p[j] = x + dx + wx * gust; p[j + 1] = y + dy + g; p[j + 2] = z + dz + wz * gust; q[j] = x; q[j + 1] = y; q[j + 2] = z
    }
    const { a: A, b: B2, l: L, ka: KA, kb: KB } = this.links, M = A.length, low = floor + 0.03
    for (let k = 0; k < rounds; k++) {
      for (let o = 0; o < M; o++) {
        const i = A[o], j = B2[o], dx = p[j] - p[i], dy = p[j + 1] - p[i + 1], dz = p[j + 2] - p[i + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, f = (d - L[o]) / d, u = f * KA[o], w = f * KB[o]
        if (u !== 0) { p[i] += dx * u; p[i + 1] += dy * u; p[i + 2] += dz * u } if (w !== 0) { p[j] -= dx * w; p[j + 1] -= dy * w; p[j + 2] -= dz * w }
      }
      if (k % 3 === 0 || k === rounds - 1) for (let o = 0; o < caps.length; o++) {
        const { a, b, r } = caps[o], ax = a.x, ay = a.y, az = a.z, bx = b.x - ax, by = b.y - ay, bz = b.z - az, bb = bx * bx + by * by + bz * bz || 1e-6, rr = r * r, lx = (bx < 0 ? bx : 0) - r, hx = (bx > 0 ? bx : 0) + r, ly = (by < 0 ? by : 0) - r, hy = (by > 0 ? by : 0) + r, lz = (bz < 0 ? bz : 0) - r, hz = (bz > 0 ? bz : 0) + r
        for (let j = P0; j < N; j += 3) { const y = p[j + 1] - ay; if (y < ly || y > hy) continue; const x = p[j] - ax; if (x < lx || x > hx) continue; const z = p[j + 2] - az; if (z < lz || z > hz) continue; let t = (x * bx + y * by + z * bz) / bb; t = t < 0 ? 0 : t > 1 ? 1 : t; const ox = x - bx * t, oy = y - by * t, oz = z - bz * t, d2 = ox * ox + oy * oy + oz * oz; if (d2 < rr) { const d = Math.sqrt(d2) || 1e-6, f = (r - d) / d; p[j] += ox * f; p[j + 1] += oy * f; p[j + 2] += oz * f; q[j] += (p[j] - q[j]) * 0.25; q[j + 2] += (p[j + 2] - q[j + 2]) * 0.25 } }
      }
      for (let j = P0; j < N; j += 3) if (p[j + 1] < low) { p[j + 1] = low; q[j] += (p[j] - q[j]) * 0.5; q[j + 2] += (p[j + 2] - q[j + 2]) * 0.5 }
    }
  }
  /** Hands the new shape to the graphics card, with a direction for every point so the light falls right. */
  publish() {
    this.shown.set(this.p); const p = this.p, ix = this.geo.index!.array, at = this.geo.attributes.normal, N = at.array as Float32Array; N.fill(0)
    for (let i = 0; i < ix.length; i += 3) { const a = ix[i] * 3, b = ix[i + 1] * 3, c = ix[i + 2] * 3, ux = p[c] - p[b], uy = p[c + 1] - p[b + 1], uz = p[c + 2] - p[b + 2], vx = p[a] - p[b], vy = p[a + 1] - p[b + 1], vz = p[a + 2] - p[b + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; N[a] += x; N[a + 1] += y; N[a + 2] += z; N[b] += x; N[b + 1] += y; N[b + 2] += z; N[c] += x; N[c + 1] += y; N[c + 2] += z }
    for (let i = 0; i < N.length; i += 3) { const l = Math.sqrt(N[i] * N[i] + N[i + 1] * N[i + 1] + N[i + 2] * N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l } at.needsUpdate = this.geo.attributes.position.needsUpdate = true
  }
  dispose() { this.geo.dispose() }
}

// ---------------------------------------------------------------- a person
export interface Look { /** a real person with a face: you, or Neri */ who?: 'you' | 'neri'; /** sat in the snow for a long time */ snowy?: boolean; cloak: string; /** a child in a short coat, with a bare head */ kid?: boolean; lamp?: 'lit' | 'dark' | null; mask?: boolean; pose?: 'walk' | 'kneel'; heat?: number; scale?: number; cover?: number; coverCol?: string; sword?: boolean; armour?: boolean; angry?: boolean; fighter?: boolean }
const B = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightArm', 'RightForeArm', 'RightHand', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot', 'LeftShoulder', 'RightShoulder'] as const
type V3 = [number, number, number]
type Bone = (typeof B)[number]
let maskParts: THREE.BufferGeometry[] | null = null, rageParts: { skin: THREE.BufferGeometry; eyes: THREE.BufferGeometry; mouth: THREE.BufferGeometry } | null = null
const bell = (d: number, w: number) => Math.exp(-(d * d) / (w * w))
/** The same face, but he is shouting. Brows pulled down and in, jaw dropped, and the fire shows through the eyes and the mouth. */
async function rageGeometry() {
  if (rageParts) return rageParts
  const b = await bust(), P = b.attributes.position, I = b.index!, v = new V(), c = new V(), lip = (x: number) => 0.3165 - 3 * (x + 0.001) ** 2, eye = [[-0.0288, 0.392], [0.0384, 0.385]], sets: number[][] = [[], [], []]
  for (let i = 0; i < I.count; i += 3) { c.set(0, 0, 0); let up = 0; for (let k = 0; k < 3; k++) { v.fromBufferAttribute(P, I.getX(i + k)); c.add(v); if (v.y >= lip(v.x)) up++ } c.divideScalar(3); if (c.y < 0.272 || c.z < 0.02) continue
    const e = eye.some(([x, y]) => ((c.x - x) / 0.0135) ** 2 + ((c.y - y) / 0.0068) ** 2 < 1), m = up > 0 && up < 3 && Math.abs(c.x + 0.001) < 0.0245 && c.z > 0.08; sets[e ? 1 : m ? 2 : 0].push(I.getX(i), I.getX(i + 1), I.getX(i + 2)) }
  for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); if (v.z < 0) continue; const x = v.x - 0.006, y = v.y, a = Math.abs(x), front = smooth(0.0, 0.05, v.z)
    const inner = bell(a - 0.013, 0.015) * bell(y - 0.408, 0.013) * front, outer = bell(a - 0.046, 0.016) * bell(y - 0.412, 0.014) * front, low = y < lip(v.x) ? smooth(0.036, 0.012, Math.abs(v.x + 0.001)) * front : 0, high = y >= lip(v.x) ? bell(v.x + 0.001, 0.02) * bell(y - 0.3165, 0.012) * front : 0, jaw = smooth(0.318, 0.285, y) * front, nose = bell(a - 0.013, 0.007) * bell(y - 0.345, 0.01) * front
    v.y += -0.0125 * inner + 0.007 * outer - 0.0165 * low + 0.0045 * high - 0.007 * jaw * (1 - low) + 0.003 * nose; v.z += 0.0075 * inner - 0.004 * low; v.x += -Math.sign(x) * 0.0045 * inner + Math.sign(x) * 0.003 * nose; P.setXYZ(i, v.x, v.y, v.z) }
  b.computeVertexNormals(); const [skin, eyes, mouth] = sets.map((ix) => { const q = new THREE.BufferGeometry(); for (const k in b.attributes) q.setAttribute(k, b.attributes[k]); q.setIndex(ix); return q }); return (rageParts = { skin, eyes, mouth })
}
async function bust() { const g = (await model('marble_bust_01')).scene; let src!: THREE.Mesh; g.traverse((o) => { if ((o as THREE.Mesh).isMesh) src = o as THREE.Mesh }); const b = bake(src); b.translate(0.007, 0, -0.03); b.rotateY(0.27); return b }
/** Cut the face out of the scanned marble bust and break it into plates. */
async function maskGeometry() {
  if (maskParts) return maskParts
  const b = await bust(), P = b.attributes.position, I = b.index!, seeds = [new V(-0.055, 0.42, 0.09), new V(0.06, 0.385, 0.09), new V(-0.01, 0.305, 0.12)], out: number[][] = [[], [], []]
  const c = new V(), v = new V()
  for (let i = 0; i < I.count; i += 3) { c.set(0, 0, 0); for (let k = 0; k < 3; k++) c.add(v.fromBufferAttribute(P, I.getX(i + k))); c.divideScalar(3); if (c.y < 0.272 || c.z < 0.02) continue
    let best = 0, bd = 9; seeds.forEach((s, k) => { const d = s.distanceTo(c) + Math.sin(c.y * 90 + c.x * 60) * 0.006; if (d < bd) { bd = d; best = k } }); out[best].push(I.getX(i), I.getX(i + 1), I.getX(i + 2)) }
  maskParts = out.map((ix) => { const q = new THREE.BufferGeometry(); for (const k in b.attributes) q.setAttribute(k, b.attributes[k]); q.setIndex(ix); return q })
  return maskParts
}
/** The armoured body. Its own rig is thrown away: only shape and weights are kept, and bound to the skeleton that already knows how to walk. */
interface Part { geo: THREE.BufferGeometry; map: THREE.Texture; names: string[] }
let suit: Part[] | null = null
async function armour(): Promise<Part[]> {
  if (suit) return suit; const g = (await model('hero')).scene, out: Part[] = []; g.updateMatrixWorld(true)
  g.traverse((o) => { const m = o as THREE.SkinnedMesh; if (!m.isSkinnedMesh) return; const a = bake(m), si = m.geometry.attributes.skinIndex, sw = m.geometry.attributes.skinWeight, I = new Uint16Array(si.count * 4), W = new Float32Array(si.count * 4); for (let i = 0; i < si.count; i++) for (let k = 0; k < 4; k++) { I[i * 4 + k] = si.getComponent(i, k); W[i * 4 + k] = sw.getComponent(i, k) }
    a.setAttribute('skinIndex', new THREE.BufferAttribute(I, 4)); a.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4)); out.push({ geo: a, map: (m.material as THREE.MeshStandardMaterial).map!, names: m.skeleton.bones.map((b) => b.name) }) })
  // packing rescales skinned vertices; put them back to the size they were fitted at
  const bb = new THREE.Box3(), lo = new V(-0.9026, -0.0032, -0.215), hi = new V(0.8843, 1.7789, 0.1475); for (const p of out) { p.geo.computeBoundingBox(); bb.union(p.geo.boundingBox!) } const k = hi.clone().sub(lo).divide(bb.getSize(new V()))
  for (const p of out) { p.geo.translate(-bb.min.x, -bb.min.y, -bb.min.z); p.geo.scale(k.x, k.y, k.z); p.geo.translate(lo.x, lo.y, lo.z); p.geo.computeVertexNormals()
    // skin is lit as one soft form; the painted texture carries the detail
    const P = p.geo.attributes.position, N = p.geo.attributes.normal, K = new Float32Array(P.count), q = new V(), n = new V(), c = new V(-0.012, 1.655, -0.045); for (let i = 0; i < P.count; i++) { q.fromBufferAttribute(P, i); const h = smooth(1.545, 1.585, q.y) * (Math.abs(q.x + 0.012) < 0.13 ? 1 : 0); K[i] = h * smooth(-0.03, 0.02, q.z); if (h > 0) { n.fromBufferAttribute(N, i); q.sub(c).multiply(new V(1, 0.6, 1)).normalize(); n.lerp(q, 0.72 * h).normalize(); N.setXYZ(i, n.x, n.y, n.z) } } p.geo.setAttribute('skin', new THREE.BufferAttribute(K, 1)) }
  return (suit = out)
}
// ---------------------------------------------------------------- captured motion
// Mixamo clips, kept as turns away from the T-pose. The sword is in the left hand here, so sword clips were mirrored when they were packed.
type Moves = Record<string, THREE.AnimationClip>
/** For every way of walking: how fast it really goes, in metres a second, and when the left foot is in front. */
const GAIT: Record<string, { speed: number; lead: number }> = {}
/** How the real people stand, walk and run. */
const NATURAL: Record<string, string> = { idle: 'breath', walk: 'mwalk', run: 'mrun' }
let MOVES: Moves = {}, loading: Promise<Moves> | null = null
/** When the edge is travelling fast enough to cut, in seconds of the clip. */
const CUT: Record<string, [number, number]> = { slash: [0.42, 0.82], slash2: [0.5, 1.02], lunge: [0.46, 0.76] }
export function loadMoves() {
  return (loading ??= (async () => {
    const b = await (await fetch(fresh('/m/moves.bin'))).arrayBuffer(), n = new DataView(b).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))) as { body: string[]; fingers: string[]; clips: Record<string, { n: number; rate: number; at: number; speed?: number; lead?: number }> }, D = new Int16Array(b.slice(4 + n)), J = h.body.length, F = h.fingers.length
    for (const [name, c] of Object.entries(h.clips)) {
      const o = c.at / 2, T = Float32Array.from({ length: c.n }, (_, i) => i / c.rate), hips = new Float32Array(c.n * 3).map((_, i) => D[o + i] / 100), q0 = o + c.n * 3
      const tracks: THREE.KeyframeTrack[] = [new THREE.VectorKeyframeTrack('mixamorigHips.position', T as never, hips as never)]
      h.body.forEach((bone, j) => { const v = new Float32Array(c.n * 4); for (let i = 0; i < c.n; i++) for (let k = 0; k < 4; k++) v[i * 4 + k] = D[q0 + (i * J + j) * 4 + k] / 32767; tracks.push(new THREE.QuaternionKeyframeTrack(`mixamorig${bone}.quaternion`, T as never, v as never)) })
      const f0 = q0 + c.n * J * 4; h.fingers.forEach((bone, j) => { if (j < F) tracks.push(new THREE.QuaternionKeyframeTrack(`mixamorig${bone}.quaternion`, [0], Array.from({ length: 4 }, (_, k) => D[f0 + j * 4 + k] / 32767))) })
      if (c.speed) GAIT[name] = { speed: c.speed, lead: c.lead ?? 0 }
      MOVES[name] = new THREE.AnimationClip(name, (c.n - 1) / c.rate, tracks)
    }
    return MOVES
  })())
}
/** The real people. One skeleton, the same names and the same T-pose as Mixamo, so every move fits both of them. Only the hips have to be told how tall they are. */
const WHO = { you: { hip: 1.0486, sc: 1 }, neri: { hip: 0.6243, sc: 0.66 } } as const, fitted = new Map<string, THREE.AnimationClip>()
function fit(c: THREE.AnimationClip, who: 'you' | 'neri') { const key = who + c.name; let q = fitted.get(key); if (!q) { const k = (0.01 * WHO[who].hip) / 1.0399; q = new THREE.AnimationClip(c.name, c.duration, c.tracks.filter((t) => !/Eye|_End|(Thumb|Index|Middle|Ring|Pinky)4/.test(t.name) && !(t.name.endsWith('.position') && !t.name.includes('Hips')) && !t.name.endsWith('.scale')).map((t) => { if (!t.name.endsWith('.position')) return t; const n = t.clone(); n.values = Float32Array.from(t.values, (v) => v * k) as never; return n })); fitted.set(key, q) } return q }
const LINEN = { detail: 'rough_linen', dScale: 5.5, dN: 0.55, dC: 0.55, frost: 0, snow: 0, low: 0, wear: 0.05, wearCol: '#6b5f55', dirt: 0.8 }
const DRESS: Record<'you' | 'neri', Own> = { // wool, leather, skin. The same clothes in the house, on the hill and at the end
  you: { ...LINEN, tint: '#a99c90', sat: 0.45, val: 1.75, skin: '#c9a08c', regs: [['#ffffff', 0.95, 0], ['#8a6242', 0.7, 0], ['#fff', 1, 0], ['#fff', 1, 0], ['#fff', 1, 0], ['#fff', 1, 0]] },
  neri: { ...LINEN, tint: '#d9372b', sat: 0.25, val: 2.6, skin: '#d3a793', dirt: 0.6, regs: [['#ffffff', 0.92, 0], ['#7d4a30', 0.7, 0], ['#3c5a5a', 1, 0], ['#fff', 1, 0], ['#fff', 1, 0], ['#fff', 1, 0]] } }
interface Shot { a: THREE.AnimationAction; name: string; w: number; on: boolean; rate: number; end: number; back: boolean }
/** The path of the blade, left hanging in the air for a moment. */
class Trail {
  mesh: THREE.Mesh; private n = 40; private h0 = new V(); private d0 = new V(0, 1, 0); private p: Float32Array; private a: Float32Array; private g = new THREE.BufferGeometry(); private live = 0
  constructor(color: string) {
    this.p = new Float32Array(this.n * 6); this.a = new Float32Array(this.n * 2); const ix: number[] = []; for (let i = 0; i < this.n - 1; i++) { const j = i * 2; ix.push(j, j + 1, j + 2, j + 1, j + 3, j + 2) }
    this.g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); this.g.setAttribute('a', new THREE.BufferAttribute(this.a, 1)); this.g.setIndex(ix)
    this.mesh = new THREE.Mesh(this.g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(color).multiplyScalar(1.6) } }, vertexShader: 'attribute float a; varying float k; void main(){ k=a; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', fragmentShader: 'uniform vec3 c; varying float k; void main(){ gl_FragColor=vec4(c,k); }' })); this.mesh.frustumCulled = false; this.mesh.visible = false
  }
  tick(hand: THREE.Vector3, dir: THREE.Vector3, len: number, on: boolean, dt: number) {
    if (!on && this.live <= 0) { this.h0.copy(hand); this.d0.copy(dir); return } const p = this.p, n = this.n, put = (h: THREE.Vector3, d: THREE.Vector3, i: number) => p.set([h.x + d.x * len * 0.5, h.y + d.y * len * 0.5, h.z + d.z * len * 0.5, h.x + d.x * len, h.y + d.y * len, h.z + d.z * len], i * 6)
    if (on && this.live <= 0) for (let i = 0; i < n; i++) put(hand, dir, i)
    this.live = on ? 1 : Math.max(0, this.live - dt * 5); const S = 5, h = new V(), d = new V(); for (let k = 1; k <= S; k++) { p.copyWithin(6, 0, (n - 1) * 6); put(h.copy(this.h0).lerp(hand, k / S), d.copy(this.d0).lerp(dir, k / S).normalize(), 0) } this.h0.copy(hand); this.d0.copy(dir)
    for (let i = 0; i < n; i++) { this.a[i * 2] = 0; this.a[i * 2 + 1] = (1 - i / (n - 1)) ** 2 * this.live * 0.34 } this.g.attributes.position.needsUpdate = true; this.g.attributes.a.needsUpdate = true; this.mesh.visible = this.live > 0
  }
}
/** Where the blade points when the hand is in the T-pose: out past the thumb. */
const GRIP = new THREE.Vector3(0.16, 0.1, 1).normalize()
export class Figure {
  root = new THREE.Group(); world = new THREE.Group(); pos = this.root.position; vel = new V(); yaw = Math.PI; yawTo = Math.PI
  private mixer!: THREE.AnimationMixer; private acts: Record<string, THREE.AnimationAction> = {}; private bones = {} as Record<Bone, THREE.Object3D>; private cloak!: Cloak; private hood!: THREE.Group
  private caps: Cap[] = []; private acc = 0; lantern: THREE.Group | null = null; light: THREE.PointLight | null = null; fire: THREE.Mesh | null = null; private lv = new V(); private lp = new V(); private lh = new V(); plates: THREE.Mesh[] = []; iron: THREE.Mesh[] = []; private rage: THREE.Mesh[] = []; inner: THREE.Mesh | null = null
  /** sit: on a bench or a step, `seat` metres above his feet. table: his arms lie on a table in front of him. lean: he is about to get up. */
  sit = 0; seat = 0.44; table = 0; lean = 0; look2 = 0; hold = 0; swing = 0; lamp = 1; private swingT = 9; kneel = 0; /** arms wide open, for somebody to run into */ open = 0; /** on his knees, but he looks up */ chin = 0; bow = 0; frozen = false; floor = 0; ground = 0; vy = 0; mats: THREE.MeshStandardMaterial[] = []; private phase = 0; onStep?: () => void; private fall: { m: THREE.Mesh; v: THREE.Vector3; w: THREE.Vector3; t: number }[] = []; offYaw = 0; headTurn = 0
  /** How much further his lamp reaches than it did at the start. */
  power = 1
  private center = new V(); blade: THREE.Group | null = null; private bd = new V(0.15, -0.75, -0.65)
  /** ready: standing to fight. glow: how hot an angry man burns. */
  ready = 0; glow = 1; private hot: { m: THREE.MeshStandardMaterial; k: number }[] = []; private soft: THREE.Material[] = []; private tunic: THREE.Mesh | null = null; private trail: Trail | null = null
  /** brace: the lamp held out against a blow. */
  brace = 0; private shots: Shot[] = []; private mo = 0
  constructor(public look: Look) { this.root.userData.moves = this.world.userData.moves = true } // people are not walls
  /** Play a captured move over whatever the legs are doing. Returns how long it runs. */
  play(name: string, o: { fade?: number; speed?: number; from?: number; to?: number; hold?: boolean; back?: boolean; /** goes on until something else is played */ loop?: boolean } = {}) {
    const m = MOVES[name] && this.clip(name); if (!m || !this.mixer) return 0; const a = (this.acts[name] ??= this.mixer.clipAction(m)), sp = o.speed ?? 1, from = o.from ?? 0, to = Math.min(o.to ?? m.duration, m.duration), fade = o.fade ?? 0.1
    let q = this.shots.find((x) => x.a === a); if (!q) this.shots.push((q = { a, name, w: 0, on: true, rate: 0, end: 0, back: false })); for (const x of this.shots) if (x !== q) { x.on = false; x.rate = 1 / fade }
    a.reset(); a.setLoop(o.loop ? THREE.LoopRepeat : THREE.LoopOnce, o.loop ? Infinity : 1); a.clampWhenFinished = true; a.time = o.back ? to : from; a.timeScale = o.back ? -sp : sp; a.play(); a.setEffectiveWeight(q.w); q.on = true; q.rate = 1 / Math.max(0.01, fade); q.back = !!o.back; q.end = o.loop ? 1e9 : o.hold ? (o.back ? -1 : 99) : o.back ? from + 0.18 * sp : to - 0.22 * sp
    return (to - from) / sp
  }
  private clip(n: string) { return this.look.who ? fit(MOVES[n], this.look.who) : MOVES[n] }
  /** How big he is, next to a grown man. */
  private sc = 1
  /** Snow settles on whoever stands still. */
  cover(k: number) { for (const m of this.mats) { const u = m.userData.u?.sCover as { value: number } | undefined; if (u) u.value = Math.max(this.look.cover ?? 0, k) } }
  /** Take off the shouting face, and put on somebody else's. */
  wear(o: Figure) { for (const q of this.rage) q.visible = false; for (const q of o.iron) { const c = q.clone(); c.visible = true; this.hood.add(c); this.rage.push(c) } }
  /** Let go of the current move and return to standing or walking. */
  /** He lets the sword go. */
  disarm() { if (this.blade) this.blade.visible = false; if (this.trail) this.trail.mesh.visible = false; this.blade = null }
  release(fade = 0.25) { for (const x of this.shots) { x.on = false; x.rate = 1 / fade } }
  /** The move being played now, and how far through it is, in seconds of the clip. */
  get move(): [string, number] { const q = this.shots.find((x) => x.on); return q ? [q.name, q.a.time] : ['', 0] }
  set tempo(v: number) { const q = this.shots.find((x) => x.on); if (q) q.a.timeScale = q.back ? -v : v }
  /** Wool, leather, skin and hair for a real person. */
  private dress(m: THREE.SkinnedMesh, who: 'you' | 'neri') { const src = m.material as THREE.MeshStandardMaterial, hair = src.name === 'hair', k = own(src, hair ? { tint: who === 'neri' ? '#4a3022' : '#3a2a20', sat: 0.3, val: who === 'neri' ? 2.2 : 1.2, dirt: 0.3, wear: 0, frost: 0, snow: 0, rough: 0.55, cut: 0.38, body: this.center } : { ...DRESS[who], ...(this.look.snowy ? { snow: 0.95, frost: 0.5, val: 1.1, sat: 0.3 } : {}), body: this.center }); this.mats.push(k); return k }
  async build() {
    const L = this.look, src = await model('body'); await loadMoves(); const body = clone(L.who ? (await model(L.who)).scene : src.scene) as THREE.Group; this.root.add(body); this.sc = L.who ? WHO[L.who].sc : (L.scale ?? 1); this.root.scale.setScalar(L.who ? 1 : this.sc)
    const S = { cover: L.cover ?? (L.snowy ? 0.62 : 0), coverCol: L.coverCol ?? (L.snowy ? '#dbe6f2' : undefined), macro: 0.35 }
    const cloth = scanned('rough_linen', { tint: L.cloak, normal: 1.5, side: THREE.DoubleSide, body: this.center, ...S }), under = scanned('rough_linen', { tint: '#1b1714', repeat: 3, ...S }); cloth.aoMap = null; under.aoMap = null
    if (L.heat) { cloth.emissive.set('#ff3b12'); cloth.emissiveIntensity = L.heat * 0.34; cloth.emissiveMap = tex('embers'); this.hot.push({ m: cloth, k: L.heat * 0.34 }) }
    this.mats.push(cloth, under)
    body.traverse((o) => { const n = o.name.replace('mixamorig', '').replace(':', '') as Bone; if ((B as readonly string[]).includes(n)) this.bones[n] = o; const m = o as THREE.SkinnedMesh; if (m.isSkinnedMesh) { m.material = L.who ? this.dress(m, L.who) : under; m.castShadow = m.receiveShadow = true; m.frustumCulled = false } })
    if (L.armour && !L.who) {
      const parts = await armour(), old: THREE.SkinnedMesh[] = [], bones: Record<string, THREE.Bone> = {}; body.updateMatrixWorld(true); body.traverse((o) => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) old.push(o as THREE.SkinnedMesh); if ((o as THREE.Bone).isBone) bones[o.name] = o as THREE.Bone }); old.forEach((o) => o.removeFromParent())
      for (const p of parts) { const k = weather(new THREE.MeshStandardMaterial({ map: p.map, color: '#6f7074', roughness: 0.46, metalness: 0.45, normalMap: tex('rough_linen_n'), normalScale: new THREE.Vector2(0.25, 0.25) }), { ...S, macro: 0.3, skin: true, body: this.center }), m = new THREE.SkinnedMesh(p.geo, k); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; body.add(m); m.updateMatrixWorld(true); m.bind(new THREE.Skeleton(p.names.map((n) => bones[n])), new THREE.Matrix4()); this.mats.push(k) }
    }
    this.mixer = new THREE.AnimationMixer(body); for (const c0 of src.animations) { const c = L.who ? fit(NATURAL[c0.name] ? Object.assign(MOVES[NATURAL[c0.name]].clone(), { name: c0.name }) : c0, L.who) : c0, a = this.mixer.clipAction(c); this.acts[c.name] = a; if (['idle', 'walk', 'run'].includes(c.name)) { a.play(); a.setEffectiveWeight(c.name === 'idle' ? 1 : 0) } }
    const torn = L.pose === 'kneel' ? cloth : scanned('rough_linen', { tint: L.cloak, normal: 2.2, side: THREE.DoubleSide, body: this.center, rag: true, ...S, macro: 0.6 }); if (torn !== cloth) { torn.aoMap = null; if (L.heat) { torn.emissive.copy(cloth.emissive); torn.emissiveIntensity = cloth.emissiveIntensity; torn.emissiveMap = cloth.emissiveMap; this.hot.push({ m: torn, k: cloth.emissiveIntensity }) } this.mats.push(torn) }
    if (L.who !== 'neri') this.cloak = L.who ? new Cloak(torn, 0.95, 0.16, true, 0.84, 0.92, 3) : L.kid ? new Cloak(cloth, 0.05, 0.2, false, 1, 0.6) : new Cloak(torn, L.pose === 'kneel' ? 0.05 : L.armour ? 0.62 : L.mask ? 0.12 : 0.3, L.pose === 'kneel' ? 0.4 : 0.2, !!L.armour, L.armour ? 1.2 : 1); if (this.cloak) { if (L.who) this.cloak.carry = 0.62; this.world.add(this.cloak.mesh) }
    this.hood = new THREE.Group(); const h = new THREE.Mesh(L.mask || L.angry || L.lamp === 'lit' ? kit.hood : kit.hoodfar, cloth); h.castShadow = h.receiveShadow = true; if (!L.who) this.hood.add(h); this.world.add(this.hood)
    const dark = new THREE.Mesh(new THREE.SphereGeometry(0.118, 16, 12), new THREE.MeshBasicMaterial({ color: L.armour ? '#020202' : L.mask ? '#120a05' : '#020202' })); dark.position.set(0, 0.2, L.mask || L.armour || L.angry ? -0.045 : -0.02); dark.scale.set(1.0, 1.25, 0.95); if (!L.who) { this.hood.add(dark); this.soft.push(dark.material) }
    if (L.kid && !L.who) { // short hair, a round head, a scarf
      h.visible = dark.visible = false; const M = (color: string) => { const m = weather(new THREE.MeshStandardMaterial({ color, roughness: 0.9, side: THREE.DoubleSide }), { macro: 0.3 }); this.mats.push(m); return m }, add = (g: THREE.BufferGeometry, m: THREE.Material, y: number, z: number, k: [number, number, number]) => { const q = new THREE.Mesh(g, m); q.position.set(0, y, z); q.scale.set(...k); q.castShadow = q.receiveShadow = true; this.hood.add(q); return q }
      add(new THREE.SphereGeometry(0.118, 18, 14), M('#8d5f45'), 0.2, 0.012, [1, 1.12, 1.02]); const hair = M('#1d130d'), bob = new THREE.SphereGeometry(0.146, 26, 18, Math.PI * 0.83, Math.PI * 1.34, 0, Math.PI * 0.72), P = bob.attributes.position; for (let i = 0; i < P.count; i++) { const y = P.getY(i), a = Math.atan2(P.getX(i), P.getZ(i)), l = y < 0 ? 1 + 0.55 * Math.min(0.1, -y) * 6 : 1; P.setXYZ(i, P.getX(i) * l * (1 + 0.03 * Math.sin(a * 17)), y * (y < 0 ? 1.45 : 1.02) + 0.006 * Math.sin(a * 11), P.getZ(i) * l * (1 + 0.03 * Math.cos(a * 13))) } bob.computeVertexNormals(); bob.rotateY(0); add(bob, hair, 0.215, -0.008, [1, 1, 1.02]); add(new THREE.TorusGeometry(0.098, 0.036, 8, 20).rotateX(Math.PI / 2), M('#a8503a'), 0.055, 0, [1, 1, 0.95])
    }
    if (L.angry) await this.enrage(S)
    if (!L.who && (L.mask || L.armour || L.angry)) { // wrapped at the throat
      const g = new THREE.LatheGeometry([...(L.armour ? [[0.125, -0.06]] : [[0.2, -0.13], [0.185, -0.08]]), [L.armour ? 0.135 : 0.15, -0.045], [0.158, -0.02], [0.128, 0.012], [0.135, 0.035], [0.1, 0.062], [0.075, 0.05]].map(([a, b]) => new THREE.Vector2(a, b)), 40), p = g.attributes.position
      for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getX(i), p.getZ(i)), k = 1 + 0.05 * Math.sin(a * 5 + p.getY(i) * 40) + 0.03 * Math.sin(a * 11); p.setXYZ(i, p.getX(i) * k, p.getY(i) + 0.012 * Math.sin(a * 2 + 1) - 0.01 * Math.cos(a), p.getZ(i) * k * 0.86 - 0.012) } g.computeVertexNormals()
      const w = new THREE.Mesh(g, scanned('rough_linen', { tint: '#4a3d33', normal: 2, repeat: 2, side: THREE.DoubleSide, macro: 0.7 })); w.castShadow = w.receiveShadow = true; this.hood.add(w)
    }
    if (L.sword) {
      this.blade = new THREE.Group(); const m = new THREE.Mesh(kit.sword, scanned('metal_plate_02', { tint: '#b9b6b2', metal: 1, rough: 0.8, repeat: 1, macro: 0.9 })); m.position.y = -12.5; m.castShadow = true; this.blade.add(m); this.world.add(this.blade); this.trail = new Trail(L.angry ? '#ff6a2a' : '#ffe2b8'); this.world.add(this.trail.mesh)
      if (L.angry) { const k = m.material as THREE.MeshStandardMaterial; k.color.set('#3a1a10'); k.emissive.set('#ff4a14'); k.emissiveIntensity = 1.5; k.emissiveMap = tex('noise'); this.hot.push({ m: k, k: 1.5 }); this.mats.push(k) } else this.mats.push(m.material as THREE.MeshStandardMaterial)
    }
    if (!L.who && (L.mask || L.armour)) {
      const parts = await maskGeometry(), mm = (await prop('marble_bust_01', { macro: 0.25 })), mat = ((mm.children[0] as THREE.Mesh).material ?? null) as THREE.MeshStandardMaterial | null; let mt = mat; mm.traverse((o) => { if ((o as THREE.Mesh).isMesh) mt = (o as THREE.Mesh).material as THREE.MeshStandardMaterial })
      const k = copyMat(mt!); k.side = THREE.DoubleSide; k.roughness = 0.6; if (L.lamp === 'lit') k.color.multiplyScalar(0.5); weather(k, { macro: 0.4 })
      // The same face, cast in iron. Every keeper wears it in white. So do you, underneath.
      if (L.armour) { const iron = copyMat(mt!); iron.side = THREE.DoubleSide; iron.color.set(L.mask ? '#a08f82' : '#4a4644'); iron.metalness = 0.88; iron.roughness = 0.62; iron.normalScale.setScalar(1.5); weather(iron, { macro: 0.8 }); for (const p of parts) { const q = new THREE.Mesh(p, iron); q.scale.setScalar(L.mask ? 0.965 : 1); q.position.set(0, L.mask ? -0.188 : -0.2, L.mask ? 0.026 : 0.03); q.castShadow = true; this.hood.add(q); this.iron.push(q) } }
      if (L.mask) for (const p of parts) { const q = new THREE.Mesh(p, k); q.scale.setScalar(1.0); q.position.set(0, -0.2, 0.03); q.castShadow = true; this.hood.add(q); this.plates.push(q) }
      if (!L.armour) { this.inner = flame(0.34, 0, '#ff8c33'); this.inner.position.set(0, 0.17, 0.07); this.hood.add(this.inner) }
    }
    if (L.lamp) {
      const g = await prop('brass_diya_lantern', { macro: 0 }); this.lantern = new THREE.Group(); g.scale.setScalar(2.05); g.position.y = -0.38; this.lantern.add(g)
      g.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; if (o.name.includes('chain')) m.visible = false; const k = m.material as THREE.MeshStandardMaterial; if (k.name.includes('glass')) { k.transparent = true; k.opacity = 0.25; k.emissive.set('#ff9a40'); k.emissiveIntensity = L.lamp === 'lit' ? 1.6 : 0; m.castShadow = false } if (k.name.includes('flame')) m.visible = false; this.mats.push(k) })
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.16, 6), new THREE.MeshStandardMaterial({ color: '#3a2b14', metalness: 1, roughness: 0.4 })); rod.position.y = -0.05; this.lantern.add(rod)
      this.fire = flame(0.42, L.lamp === 'lit' ? 7 : 0); this.fire.position.y = -0.255; this.lantern.add(this.fire)
      this.light = new THREE.PointLight('#ffb573', 0, 24, 1.6); this.light.position.y = -0.22; this.lantern.add(this.light); this.lamp = L.lamp === 'lit' ? 1 : 0; this.world.add(this.lantern)
    }
    for (const h of this.hot) h.k = h.m.emissiveIntensity
    const cap = (r: number) => { const c = { a: new V(), b: new V(), r }; this.caps.push(c); return c }
    for (const r of L.who ? [0.18, 0.13, 0.07, 0.06, 0.07, 0.06, 0.12, 0.1, 0.12, 0.1, 0.17, 0.15] : [0.205, 0.17, 0.095, 0.08, 0.095, 0.085, 0.135, 0.11, 0.135, 0.11, 0.19, 0.16]) cap((r + (L.armour && !L.who ? 0.04 : 0)) * this.sc)
    this.kneel = L.pose === 'kneel' ? 1 : 0; return this
  }
  /** Gives him a face that is shouting, and something to wear over the rig. */
  private async enrage(S: object) {
    const g = await rageGeometry(), skin = scanned('worn_rock_natural_01', { tint: '#8a5440', normal: 0.7, repeat: 2, ...S }); skin.roughness = 0.85; skin.aoMap = null; skin.emissive.set('#ff3b12'); skin.emissiveIntensity = 1.3; skin.emissiveMap = tex('embers'); this.hot.push({ m: skin, k: 1.3 }); this.mats.push(skin)
    const lit = (body: string) => new THREE.ShaderMaterial({ transparent: true, uniforms: { o: { value: 1 } }, vertexShader: 'varying vec3 q; void main(){ q=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec3 q; uniform float o; void main(){ vec3 c; ${body} gl_FragColor=vec4(c,o); }` })
    // the eye is a coal: a dark rim, a bright ring, a pinhole. The mouth is dark, with a furnace somewhere behind the teeth
    const fire = lit('vec2 e=q.x<0.005?vec2(-.0288,.3895):vec2(.0384,.3825); float r=length((q.xy-e)/vec2(.0135,.0075)); c=mix(vec3(2.6,1.15,.32),vec3(.55,.08,.01),smoothstep(.35,1.,r)); c=mix(vec3(.12,.02,.0),c,smoothstep(.16,.32,length((q.xy-e)/vec2(.0085)))); '), pit = lit('float y=(q.y-.302)/.018; float t=step(.28,abs(fract(q.x*150.)-.5)*2.)*smoothstep(.62,.8,y)*(1.-smoothstep(.96,1.05,y)); c=mix(vec3(1.5,.32,.05),vec3(.05,.008,.0),smoothstep(-.1,.75,y)); c=mix(c,vec3(.55,.42,.3),t*.8); '); this.soft.push(fire, pit)
    for (const [geo, m] of [[g.skin, skin], [g.eyes, fire], [g.mouth, pit]] as const) { const q = new THREE.Mesh(geo, m); q.position.set(0, -0.2, 0.03); q.castShadow = m === skin; this.hood.add(q); this.rage.push(q) }
    // a long tunic, belted, so nobody ever sees the rig
    const N = 36, P: THREE.Vector2[] = [[0.17, 0.3], [0.185, 0.16], [0.168, 0.06], [0.176, 0.02], [0.2, -0.08], [0.235, -0.26], [0.265, -0.44], [0.285, -0.56]].map(([a, b]) => new THREE.Vector2(a, b)), t = new THREE.LatheGeometry(P, N), p = t.attributes.position
    for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getX(i), p.getZ(i)), y = p.getY(i), k = 1 + (0.09 * Math.sin(a * 7) + 0.05 * Math.sin(a * 11 + 1)) * smooth(0.02, -0.4, y); p.setXYZ(i, p.getX(i) * k * 1.06, y + (y < -0.5 ? 0.05 * Math.sin(a * 13) + 0.04 * Math.sin(a * 5) : 0), p.getZ(i) * k * 0.86) } t.computeVertexNormals()
    const wool = scanned('rough_linen', { tint: '#5a1d16', normal: 2, repeat: 2, side: THREE.DoubleSide, macro: 0.7, ...S }); wool.aoMap = null; wool.emissive.set('#ff3b12'); wool.emissiveIntensity = 1.4; wool.emissiveMap = tex('embers'); this.hot.push({ m: wool, k: 1.4 }); this.mats.push(wool); this.tunic = new THREE.Mesh(t, wool); this.tunic.castShadow = this.tunic.receiveShadow = true; this.tunic.frustumCulled = false; this.world.add(this.tunic)
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.182, 0.184, 0.05, 28, 1, true), new THREE.MeshStandardMaterial({ color: '#1a100b', roughness: 0.6, side: THREE.DoubleSide })); belt.scale.z = 0.84; belt.position.y = 0.035; this.tunic.add(belt); this.mats.push(belt.material as THREE.MeshStandardMaterial)
  }
  add(s: THREE.Scene) { s.add(this.root, this.world) }
  /** The cloak falls into its folds again, after he has been on his knees. */
  drape() { if (this.cloak) this.cloak.ready = false }
  place(x: number, y: number, z: number, yaw: number) { this.pos.set(x, y, z); this.yaw = this.yawTo = yaw; this.floor = this.ground = y; if (this.cloak) this.cloak.ready = false; this.lp.set(0, -9, 0); return this }
  strike(name = '', speed = 1.6, from = 0.3) { this.swingT = 0; if (this.blade) { const n = name || (this.move[0] === 'slash' ? 'slash2' : 'slash'); this.play(n, { from: n === 'slash2' ? from + 0.14 : from, speed, fade: 0.05 }) } }
  /** True while the edge is moving through the air. */
  private get cutting() { const [n, t] = this.move, c = CUT[n]; return !!c && t > c[0] && t < c[1] }
  get striking() { return this.swingT < 0.42 }
  private e = new THREE.Euler(); private q = new THREE.Quaternion(); private qa = new THREE.Quaternion(); private w1 = new V(); private w2 = new V(); private m4 = new THREE.Matrix4()
  /** Rotate a bone so it points along a direction given in the character's own space. */
  private aim(b: THREE.Object3D, child: THREE.Object3D, dir: THREE.Vector3, k: number) {
    if (k <= 0) return; b.updateWorldMatrix(true, true); b.getWorldPosition(this.w1); child.getWorldPosition(this.w2); const cur = this.w2.sub(this.w1).normalize(), want = dir.clone().applyQuaternion(this.root.quaternion).normalize()
    const d = this.q.setFromUnitVectors(cur, want), id = this.qa.identity(); id.slerp(d, k); const wq = b.getWorldQuaternion(new THREE.Quaternion()).premultiply(id), pq = b.parent!.getWorldQuaternion(new THREE.Quaternion()).invert(); b.quaternion.copy(pq.multiply(wq))
  }
  private cycle = 0
  /** Walk and run share one cycle of two steps, so a foot never changes its mind in between. It turns exactly as fast as the ground passes. */
  private stride(sp: number, rn: number, dt: number, _b: unknown) {
    const w = this.acts.walk, r = this.acts.run, gw = GAIT.mwalk, gr = GAIT.mrun, lw = gw.speed * w.getClip().duration, lr = gr.speed * r.getClip().duration, len = lw + (lr - lw) * rn; this.cycle = (this.cycle + (sp * dt) / len) % 1
    w.timeScale = r.timeScale = 1e-9 /* 0 would count as stopped */; w.time = ((this.cycle + gw.lead) % 1) * w.getClip().duration; r.time = ((this.cycle + gr.lead) % 1) * r.getClip().duration
  }
  private fingers: [THREE.Object3D, THREE.Quaternion, 'L' | 'R'][] | null = null
  /** Fingers close round what a hand holds. A free hand stays loose. */
  private hands() {
    if (!this.fingers) { this.fingers = []; const E = new THREE.Euler(); this.root.traverse((o) => { const m = /^mixamorig(Left|Right)Hand(Thumb|Index|Middle|Ring|Pinky)([123])$/.exec(o.name); if (!m) return; const s = m[1] === 'Left' ? -1 : 1, i = +m[3], q = new THREE.Quaternion(); if (m[2] === 'Thumb') q.setFromEuler(E.set(0.35, s * (i === 1 ? -0.5 : -0.2), s * (i === 1 ? 0.25 : 0.55))); else q.setFromEuler(E.set(0, 0, s * [0, 1.15, 1.45, 0.9][i])); this.fingers!.push([o, q, m[1] === 'Left' ? 'L' : 'R']) }) }
    const l = this.blade ? 1 : 0.28, r = this.lantern?.visible ? 1 : 0.28; for (const [o, q, s] of this.fingers) { const k = s === 'L' ? l : r; o.quaternion.identity().slerp(q, k); o.updateMatrixWorld(true) }
    if (this.headTurn) { const h = this.bones.Head, p = h.parent!.getWorldQuaternion(new THREE.Quaternion()), up = new V(0, 1, 0).applyQuaternion(p.clone().invert()); h.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(up, this.headTurn)); h.updateMatrixWorld(true) }
  }
  /** The middle of a closed hand. */
  private fist(n: 'LeftHand' | 'RightHand', v: THREE.Vector3) { const h = this.bones[n]; return v.set((n === 'LeftHand' ? 0.088 : -0.088) * this.sc, -0.032 * this.sc, 0.012 * this.sc).applyMatrix4(h.matrixWorld) }
  update(dt: number, time: number, wind?: THREE.Vector3) {
    if (this.frozen) return
    const sp = Math.hypot(this.vel.x, this.vel.z) / this.sc, b = this.bones, real = !!this.look.who
    let dy = this.yawTo - this.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); this.yaw += dy * (1 - Math.exp(-9 * dt)); this.root.rotation.y = this.yaw + this.offYaw
    const wk = clamp(sp / (real ? 0.9 : 1.5)), rn = real ? smooth(2.3, 3.7, sp) : clamp((sp - 2.2) / 1.8); const A = this.acts, k = 1 - Math.exp(-10 * dt), W = (n: string, w: number) => { const a = (A[n] ??= this.mixer.clipAction(this.clip(n))); if (!a.isRunning()) { if (w <= 0) return; a.reset().play(); a.setEffectiveWeight(0) } a.setEffectiveWeight(a.getEffectiveWeight() + (w - a.getEffectiveWeight()) * k) }
    // one move at a time on top; underneath it the walk cycle, or a fighter's footwork when he is ready
    let one = 0; for (const q of this.shots) { if (q.on && (q.back ? q.a.time <= q.end : q.a.time >= q.end)) { q.on = false; q.rate = 4.5 } q.w = clamp(q.w + (q.on ? 1 : -1) * q.rate * dt); one += q.w } one = Math.min(1, one); for (const q of this.shots) { q.a.setEffectiveWeight(q.w); if (!q.on && q.w <= 0 && q.a.isRunning()) q.a.stop() }
    const ready = this.kneel > 0 ? 0 : this.ready, foot = this.look.angry || this.look.fighter ? 1 : 1 - wk, ar = ready * foot, rest = (1 - ar) * (1 - one), fight = ar * (1 - one); this.mo = clamp(one + ar)
    W('idle', (1 - wk) * rest); W('walk', wk * (1 - rn) * rest); W('run', rn * rest); if (real) this.stride(sp, rn, dt, b); else { A.walk.timeScale = clamp(sp / 1.45, 0.6, 1.9); A.run.timeScale = clamp(sp / 4.6, 0.6, 1.75) }
    if (ready > 0 || (A.stance && A.stance.getEffectiveWeight() > 0.001)) {
      const c = Math.cos(this.yaw), q = Math.sin(this.yaw), fw = (this.vel.x * q + this.vel.z * c) / this.sc, lf = (this.vel.x * c - this.vel.z * q) / this.sc, go = foot === 1 && (this.look.angry || this.look.fighter) ? clamp(sp / 0.9) : 0, fr = fw / (Math.abs(fw) + Math.abs(lf) + 0.001), sd = lf / (Math.abs(fw) + Math.abs(lf) + 0.001), run = clamp((fw - 2) / 1)
      W('stance', fight * (1 - go) * (1 - this.brace)); W('block', fight * (1 - go) * this.brace); if (this.look.angry || this.look.fighter) { W('walkS', fight * go * Math.max(0, fr) * (1 - run)); W('runS', fight * go * Math.max(0, fr) * run); W('backS', fight * go * Math.max(0, -fr)); W('sideA', fight * go * Math.max(0, sd)); W('sideB', fight * go * Math.max(0, -sd)); for (const [n, v] of [['walkS', 1.46], ['runS', 3.97], ['backS', 1.1], ['sideA', 1.19], ['sideB', 1.07]] as const) if (A[n]) A[n].timeScale = clamp(sp / v, 0.5, 1.8) }
    }
    { let sum = 0; for (const n in A) if (A[n].isRunning() || (A[n].paused && A[n].enabled && this.shots.some((q) => q.a === A[n] && q.w > 0))) sum += A[n].getEffectiveWeight(); if (sum < 0.999) { if (!A.idle.isRunning()) { A.idle.reset().play(); A.idle.setEffectiveWeight(0) } A.idle.setEffectiveWeight(A.idle.getEffectiveWeight() + 1 - sum) } } // what the moves leave over goes to standing still, never to the open arms of the bare skeleton
    this.mixer.update(dt); const free = 1 - this.mo
    const ph = real ? this.cycle : (A.walk.time / A.walk.getClip().duration) % 1, half = Math.floor(ph * 2); if (half !== this.phase) { this.phase = half; if (sp > 0.5 && this.pos.y <= this.ground + 0.05) this.onStep?.() }
    this.swingT += dt; const s = this.swingT, wind1 = s < 0.42 ? Math.sin(clamp(s / 0.42) * Math.PI) : 0
    if (this.sit > 0 && real) {
      const k = this.sit, n = this.look.who === 'neri', s0 = this.sc, up = (WHO[this.look.who!].hip - this.seat - 0.09 * s0) * k, le = this.lean, breath = Math.sin(time * 1.5) * 0.012; this.root.children[0].position.y = -up * (1 - le * 0.16)
      this.root.children[0].position.z = le * 0.12 * s0; this.root.updateMatrixWorld(true); const slope = clamp((this.seat + 0.09 * s0 - 0.5 * s0) / (0.47 * s0), -0.6, 0.6)
      this.aim(b.LeftUpLeg, b.LeftLeg, new V(0.16, -slope - 0.02, 1), k); this.aim(b.LeftLeg, b.LeftFoot, new V(0.03, -1, n ? 0.1 : -0.04 - le * 0.3), k); this.aim(b.RightUpLeg, b.RightLeg, new V(-0.2, -slope + 0.03, 1), k); this.aim(b.RightLeg, b.RightFoot, new V(-0.02, -1, n ? 0.02 : 0.16 - le * 0.45), k)
      for (const f of [b.LeftFoot, b.RightFoot]) { const p = f.parent!.getWorldQuaternion(new THREE.Quaternion()).invert(); f.quaternion.slerp(p.multiply(this.root.quaternion), k); f.updateMatrixWorld(true) }
      this.aim(b.Spine, b.Spine2, new V(0, 1, 0.12 + le * 0.75 + breath), k * 0.9); this.aim(b.Neck, b.Head, new V(0, 1, 0.42 - le * 0.2 + breath), k * 0.9); const t = this.table
      if (t > 0) { this.aim(b.LeftArm, b.LeftForeArm, new V(0.22, -0.86, 0.5 + breath), k * t); this.aim(b.LeftForeArm, b.LeftHand, new V(-0.62, 0.02, 0.8), k * t); this.aim(b.RightArm, b.RightForeArm, new V(-0.24, -0.82, 0.56 + breath), k * t); this.aim(b.RightForeArm, b.RightHand, new V(0.3, 0.02, 0.95), k * t) }
      else { this.aim(b.LeftArm, b.LeftForeArm, new V(0.2, -0.95, 0.3), k); this.aim(b.LeftForeArm, b.LeftHand, new V(-0.25, -0.35, 1), k) }
    } else if (this.kneel > 0) { // on the knees, folded forward
      this.root.children[0].position.y = -0.53 * this.kneel * (real ? this.sc : 1); this.root.updateMatrixWorld(true); this.aim(b.LeftUpLeg, b.LeftLeg, new V(0.12, -0.82, 0.62), this.kneel); this.aim(b.LeftLeg, b.LeftFoot, new V(0, -0.06, -1), this.kneel); this.aim(b.RightUpLeg, b.RightLeg, new V(-0.12, -0.82, 0.62), this.kneel); this.aim(b.RightLeg, b.RightFoot, new V(0, -0.06, -1), this.kneel)
      this.aim(b.Spine, b.Spine2, new V(0, 1, 0.34 - 0.28 * this.chin), this.kneel); this.aim(b.Neck, b.Head, new V(0, 0.6 + 0.4 * this.chin, 0.9 - 0.66 * this.chin), this.kneel); this.aim(b.LeftArm, b.LeftForeArm, new V(0.35, -1, 0.35), this.kneel); this.aim(b.LeftForeArm, b.LeftHand, new V(-0.3, -0.35, 1), this.kneel)
    } else {
      if (this.look.pose !== 'kneel') this.root.children[0].position.y = this.root.children[0].position.z = 0
      this.aim(b.Spine, b.Spine2, new V(0, 1, 0.05 + wk * 0.05 + rn * 0.14 + this.bow * 0.5 - wind1 * 0.05), (real ? Math.min(0.8, this.bow * 2) : 0.75) * free); if (this.bow > 0) this.aim(b.Neck, b.Head, new V(0, 1, 0.3 + this.bow * 0.7), free)
      if (this.blade) { // the free hand carries iron: trailing low, then up, across and through
        const K: [number, V3, V3][] = [[0, [0.3, -1, -0.05], [0.12, -0.62, -0.78]], [0.09, [0.75, 0.55, -0.25], [0.35, 0.75, -0.75]], [0.2, [-0.05, 0.1, 1], [-0.35, -0.05, 1]], [0.3, [-0.45, -0.55, 0.75], [-1, -0.45, 0.35]], [0.62, [0.3, -1, -0.05], [0.12, -0.62, -0.78]]]
        let i = 0; while (i < K.length - 2 && s > K[i + 1][0]) i++; const u = s > 0.62 ? 1 : clamp((s - K[i][0]) / (K[i + 1][0] - K[i][0])), e = u * u * (3 - 2 * u), A2 = new V(...K[i][1]).lerp(new V(...K[i + 1][1]), e); this.bd.set(...K[i][2]).lerp(new V(...K[i + 1][2]), e)
        if (s >= 0.62) A2.z += Math.sin(ph * Math.PI * 2) * 0.12 * wk; this.aim(b.LeftArm, b.LeftForeArm, A2, 0.95 * free); this.aim(b.LeftForeArm, b.LeftHand, A2.clone().add(new V(-0.12, 0.05, 0.22)), 0.95 * free)
        if (this.mo > 0) { b.LeftHand.updateWorldMatrix(true, false); const g = GRIP.clone().applyQuaternion(b.LeftHand.getWorldQuaternion(new THREE.Quaternion())).applyQuaternion(this.root.quaternion.clone().invert()); this.bd.normalize().lerp(g, this.mo) } this.bd.normalize()
      } else this.aim(b.LeftArm, b.LeftForeArm, new V(0.28, -1, 0.1 + this.hold), 0.55)
    }
    if (this.open > 0) for (const s of [1, -1]) { const [u, l, h] = s > 0 ? ([b.LeftArm, b.LeftForeArm, b.LeftHand] as const) : ([b.RightArm, b.RightForeArm, b.RightHand] as const); this.aim(u, l, new V(s * 0.95, 0.02 + 0.012 * Math.sin(time * 1.5), 0.62), this.open); this.aim(l, h, new V(s * 0.30, 0.22, 1), this.open) }
    if (this.lantern) { // the lamp arm
      const sway = Math.sin(ph * Math.PI * 2) * 0.05 * wk, up = this.hold, sl = this.blade ? 0 : wind1
      this.aim(b.RightArm, b.RightForeArm, new V(-0.42 + sl * 0.8, -0.86 + up * 0.75 + sl * 0.7, 0.42 + up * 0.5 + sl * 0.5), free); this.aim(b.RightForeArm, b.RightHand, new V(-0.12 + sl * 0.9 + sway, 0.02 + up * 0.5 - sl * 0.4, 1), free)
    } else if (wind1 > 0) { this.aim(b.RightArm, b.RightForeArm, new V(-0.2, 0.1, 1), wind1); this.aim(b.RightForeArm, b.RightHand, new V(0.3, -0.1, 1), wind1) }
    
    this.root.updateMatrixWorld(true)
    const g = (n: Bone, v: THREE.Vector3) => b[n].getWorldPosition(v), C = this.caps, sc = this.sc
    g('Hips', C[0].a); g('Spine1', C[0].b); g('Spine1', C[1].a); g('Neck', C[1].b); g('LeftArm', C[2].a); g('LeftForeArm', C[2].b); g('LeftForeArm', C[3].a); g('LeftHand', C[3].b); g('RightArm', C[4].a); g('RightForeArm', C[4].b); g('RightForeArm', C[5].a); g('RightHand', C[5].b)
    g('LeftUpLeg', C[6].a); g('LeftLeg', C[6].b); g('LeftLeg', C[7].a); g('LeftFoot', C[7].b); g('RightUpLeg', C[8].a); g('RightLeg', C[8].b); g('RightLeg', C[9].a); g('RightFoot', C[9].b)
    C[1].b.lerp(C[1].a, 0.25); C[10].a.copy(C[0].a); C[10].b.copy(C[6].b).add(C[8].b).multiplyScalar(0.5); C[11].a.copy(C[10].b); C[11].b.copy(C[7].b).add(C[9].b).multiplyScalar(0.5)
    // neck frame: position from the neck bone, tilt from the spine, heading from the body
    const neck = g('Neck', new V()), sp1 = g('Spine1', new V()), upv = neck.clone().sub(sp1).normalize(), fwd = new V(0, 0, 1).applyQuaternion(this.root.quaternion), rt = new V().crossVectors(upv, fwd).normalize(); if (this.mo > 0) { const sh = C[2].a.clone().sub(C[4].a); sh.addScaledVector(upv, -sh.dot(upv)).normalize(); rt.lerp(sh, this.mo).normalize() } const f2 = new V().crossVectors(rt, upv)
    this.m4.makeBasis(rt, upv, f2); this.q.setFromRotationMatrix(this.m4); this.m4.compose(neck.addScaledVector(upv, 0.02 * sc), this.q, new V(sc, sc, sc))
    this.center.copy(C[0].a); if (wind && this.cloak) this.cloak.wind.copy(wind)
    this.acc = Math.min(this.acc + dt, 0.05); const far = view.eye.distanceToSquared(this.pos) > 484, h = far ? 1 / 45 : 1 / Math.min(view.cloth[0], this.look.angry ? 55 : 90); let did = false; if (!this.cloak) this.acc = 0; else if (!this.cloak.ready) this.acc = Math.max(this.acc, h) /* the first picture of him already has a cloak */; while (this.cloak && this.acc >= h) { this.cloak.step(this.m4, C, h, this.floor, time, view.cloth[1]); this.acc -= h; did = true } if (did) this.cloak.publish()
    if (!real) b.Head.scale.setScalar(0.001); else this.hands(); const head = g('Head', new V()), hu = head.clone().sub(neck); if (this.mo > 0) f2.lerp(new V(0, 0, 1).applyQuaternion(b.Head.getWorldQuaternion(new THREE.Quaternion())), this.mo).normalize(); if (this.headTurn) f2.applyAxisAngle(upv, this.headTurn)
    const hv = upv.clone().lerp(hu.clone().normalize(), 0.55).normalize(), hx = new V().crossVectors(hv, f2).normalize(), hz = new V().crossVectors(hx, hv), hq = this.q.setFromRotationMatrix(new THREE.Matrix4().makeBasis(hx, hv, hz)); this.hood.position.copy(neck).addScaledVector(hu, 0.15).addScaledVector(upv, this.look.armour ? -0.035 : 0); this.hood.quaternion.slerp(hq, this.lp.y < -8 ? 1 : 1 - Math.exp(-14 * dt)); this.hood.scale.setScalar(this.look.kid ? sc * 1.22 : sc)
    if (this.blade) { const h = real ? this.fist('LeftHand', new V()) : g('LeftHand', new V()).addScaledVector(this.bd.clone().applyQuaternion(this.root.quaternion), 0.03 * sc), d = this.bd.clone().applyQuaternion(this.root.quaternion); this.blade.position.copy(h); this.blade.quaternion.setFromUnitVectors(new V(0, -1, 0), d); this.blade.rotateY(this.yaw + 1.2); this.blade.scale.setScalar(0.082 * sc); this.trail?.tick(h, d, 1.15 * sc, this.cutting, dt) }
    if (this.tunic) { const hp = g('Hips', new V()); this.tunic.position.set(hp.x, hp.y + 0.03 * sc, hp.z); this.tunic.quaternion.copy(b.Hips.getWorldQuaternion(new THREE.Quaternion())); this.tunic.scale.set(sc, sc * clamp((hp.y - this.floor) / (0.93 * sc), 0.42, 1), sc) } // it bunches up when he goes down
    for (const { m, k } of this.hot) m.emissiveIntensity = k * this.glow
    if (this.lantern) { // a pendulum on the hand
      const hand = real ? this.fist('RightHand', new V()) : g('RightHand', new V()).addScaledVector(fwd, 0.07 * sc); if (this.lp.y < -8) { this.lp.copy(hand); this.lp.y -= 0.3; this.lv.set(0, 0, 0); this.lh.copy(hand) }
      const go = dt > 0 ? hand.clone().sub(this.lh).divideScalar(dt).clampLength(0, 12) : new V(); this.lh.copy(hand) // it swings against the hand that carries it, not against the world, so a run does not lift it flat
      this.lv.sub(go).multiplyScalar(Math.exp(-2.2 * dt)).clampLength(0, 3).add(go).multiplyScalar(Math.exp(-0.3 * dt)); this.lv.y -= 9.8 * dt; const o = this.lp.clone(); this.lp.addScaledVector(this.lv, dt); const L = 0.3 * sc, d = this.lp.clone().sub(hand).setLength(L); if (d.y > -0.7 * L) { const f = (0.714 * L) / (Math.hypot(d.x, d.z) || 1); d.set(d.x * f, -0.7 * L, d.z * f) } this.lp.copy(hand).add(d); if (dt > 0) this.lv.copy(this.lp).sub(o).divideScalar(dt)
      this.lantern.position.copy(hand); this.lantern.quaternion.setFromUnitVectors(new V(0, -1, 0), d.normalize()).multiply(this.qa.setFromAxisAngle(new V(0, 1, 0), this.yaw)); this.lantern.scale.setScalar(sc)
      const fl = (0.86 + 0.1 * Math.sin(time * 11) + 0.07 * Math.sin(time * 23.7)) * this.lamp; this.light!.intensity = damp(this.light!.intensity, fl * 46 * this.power, 12, dt || 0.016); (this.fire!.material as THREE.ShaderMaterial).uniforms.p.value = 7 * this.lamp
    }
    for (const x of this.fall) { x.t += dt; x.v.y -= 6 * dt; x.m.position.addScaledVector(x.v, dt); x.m.rotation.x += x.w.x * dt; x.m.rotation.y += x.w.y * dt; if (x.m.position.y < this.floor + 0.02) { x.m.position.y = this.floor + 0.02; x.v.set(0, 0, 0); x.w.set(0, 0, 0) } }
    if (this.inner) { const u = (this.inner.material as THREE.ShaderMaterial).uniforms, n = this.plates.filter((p) => p.parent === this.hood).length; u.p.value = damp(u.p.value, [5, 2.2, 0.9, 0][n] ?? 0, 2, dt) }
  }
  /** One plate of the marble face breaks off and falls. */
  crack() { const p = this.plates.find((x) => x.parent === this.hood); if (!p) return null; this.world.attach(p); const c = new V(); p.geometry.computeBoundingSphere(); const f = new V(0, 0, 1).applyAxisAngle(new V(0, 1, 0), this.yaw); this.fall.push({ m: p, v: f.multiplyScalar(0.7).add(new V((Math.random() - 0.5) * 0.8, 1.2, 0)), w: new V(Math.random() * 3 + 1, Math.random() * 3 - 1.5, 0), t: 0 }); return p.localToWorld(c.copy(p.geometry.boundingSphere!.center)) }
  get chest() { return this.bones.Spine2.getWorldPosition(new V()) }
  get face() { return this.hood.localToWorld(new V(0, 0.19, 0.1)) }
  opacity(o: number) { for (const m of this.mats) { m.transparent = o < 1; m.opacity = o } for (const m of this.soft) { m.transparent = true; m.opacity = o; const u = (m as THREE.ShaderMaterial).uniforms?.o; if (u) u.value = o } this.root.visible = this.world.visible = o > 0.01 }
  /** Let the cloth settle, then stop simulating it. */
  freeze(n = 90) { for (let i = 0; i < n; i++) this.update(1 / 45, i / 45, new V()); this.frozen = true }
  /** Bake the settled pose into one static mesh, so a whole crowd costs one draw call. */
  static(): THREE.BufferGeometry {
    const P: number[] = [], N: number[] = [], U: number[] = [], v = new V(), n = new V(), push = (g: THREE.BufferGeometry, f: (i: number, v: THREE.Vector3, n: THREE.Vector3) => void, k: number) => { const ix = g.index!; for (let i = 0; i < ix.count; i++) { const j = ix.getX(i); f(j, v, n); P.push(v.x, v.y, v.z); N.push(n.x, n.y, n.z); const u = g.attributes.uv; U.push(u ? u.getX(j) * k : 0, u ? u.getY(j) * k : 0) } }
    const inv = new THREE.Matrix4().makeTranslation(-this.pos.x, -this.pos.y, -this.pos.z), M = (o: THREE.Object3D) => { o.updateWorldMatrix(true, false); return inv.clone().multiply(o.matrixWorld) }
    const c = this.cloak.mesh.geometry, cm = M(this.cloak.mesh); push(c, (i, a, b) => { a.fromBufferAttribute(c.attributes.position, i).applyMatrix4(cm); b.fromBufferAttribute(c.attributes.normal, i) }, 1)
    const h = this.hood.children[0] as THREE.Mesh, hm = M(h), nm = new THREE.Matrix3().getNormalMatrix(hm); push(h.geometry, (i, a, b) => { a.fromBufferAttribute(h.geometry.attributes.position, i).applyMatrix4(hm); b.fromBufferAttribute(h.geometry.attributes.normal, i).applyMatrix3(nm).normalize() }, 1)
    this.root.traverse((o) => { const m = o as THREE.SkinnedMesh; if (!m.isSkinnedMesh) return; const keep = m.skeleton.bones.map((b) => /Hand|LeftForeArm/.test(b.name)), si = m.geometry.attributes.skinIndex, ix = m.geometry.index!, out: number[] = []; for (let i = 0; i < ix.count; i += 6) if (keep[si.getX(ix.getX(i))] && keep[si.getX(ix.getX(i + 1))]) for (let k = 0; k < 6 && i + k < ix.count; k++) out.push(ix.getX(i + k)); const sub = m.geometry.clone(); sub.setIndex(out); push(sub, (i, a, b) => { m.getVertexPosition(i, a); a.applyMatrix4(m.matrixWorld).applyMatrix4(inv); b.set(0, 1, 0) }, 3) })
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); return g
  }
  remove() { this.frozen = true; this.root.removeFromParent(); this.world.removeFromParent(); this.cloak?.dispose() }
}
void air
