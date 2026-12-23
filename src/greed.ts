import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { air, at, bake, clamp, damp, FOG, kit, many, model, rand, scanned, see, seeded, smooth, tex, weather } from './engine.js'
import { bend, Neck } from './neck.js'
import { own, plain } from './own.js'
import { GORGE, land } from './home.js'
import { rockGeo, rockMat } from './scatter.js'
import { snowfield, WARM } from './snow.js'
import { surface } from './things.js'

// Greed. Its head is a chest with teeth, gold has grown into its neck, and it lives in a gorge with one bridge.
const V = THREE.Vector3, up = new V(0, 1, 0)

let parts: { mimic: THREE.Mesh; cups: THREE.BufferGeometry[]; cup: THREE.MeshStandardMaterial } | null = null
/** The models of this place. */
export async function loadGreed() {
  if (parts) return; const [a, b] = await Promise.all([model('mimic'), model('brass_goblets')]); let mimic!: THREE.Mesh; a.scene.traverse((m) => { if ((m as THREE.Mesh).isMesh) mimic = m as THREE.Mesh }); const cups: THREE.BufferGeometry[] = []; let cup!: THREE.MeshStandardMaterial; b.scene.updateMatrixWorld(true); b.scene.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { cups.push(plain(bake(m))); cup = m.material as THREE.MeshStandardMaterial } }); parts = { mimic, cups, cup }
}
const coinMat = (glow = 0.35) => new THREE.MeshStandardMaterial({ color: '#d79a35', roughness: 0.34, metalness: 0.92, emissive: '#6b3f0c', emissiveIntensity: glow })
/** The head and the neck. Where the head should be, how wide it is open and how full it is, is up to the fight. */
export class Chest {
  g = new THREE.Group(); head = new THREE.Group(); at = new V(); yaw = 0; pitch = 0; open = 0.1; /** 0 light, 1 it can hardly lift itself */ full = 0; glow: THREE.PointLight; readonly neck: Neck
  private lid = { value: 0 }; private heat = { value: 0 }; private crust: THREE.InstancedMesh; private jit: [number, number, number, number][] = []; private o = new THREE.Object3D(); private pile: THREE.InstancedMesh; private base0: THREE.Mesh
  /** the jaw: from the back to the front teeth */ static readonly L = 8.6; private static readonly S = 9.6; private static readonly N = 110; private static readonly PILE = 150
  constructor(public base: THREE.Vector3) {
    const r = seeded(5), S = Chest.S, src = parts!.mimic, H = src.userData.hinge as [number, number, number], m = own(src.material as THREE.MeshStandardMaterial, { sat: 0.8, val: 0.95, tint: '#d8cfc0', dirt: 0.85, dirtCol: '#160b08', wear: 0.4, wearCol: '#c9a45c', frost: 0.12, snow: 0.3, slip: 0.25, normal: 1.35, rim: 1.1, regs: [['#a08a78', 0.85, 0], ['#d9a04a', 0.62, 0.85], ['#a0606a', 0.42, 0], ['#d9cba6', 0.55, 0]] }), jaw = new THREE.Mesh(src.geometry, m); jaw.castShadow = jaw.receiveShadow = true
    // the lid turns round the hinge, and the flesh between the jaws bends with it. Light comes up out of the throat
    bend(jaw, m, { lidA: this.lid }, 'uniform float lidA;', ` { float q_=_cav.a*lidA, c_=cos(q_), s_=sin(q_); vec2 h_=vec2(${H[1].toFixed(4)},${H[2].toFixed(4)}), d_=transformed.yz-h_; transformed.yz=h_+vec2(d_.x*c_-d_.y*s_,d_.y*c_+d_.x*s_); objectNormal.yz=vec2(objectNormal.y*c_-objectNormal.z*s_,objectNormal.z*c_+objectNormal.y*s_); }`, '|lid')
    { const was = m.onBeforeCompile; m.onBeforeCompile = (sh, q) => { was.call(m, sh, q); Object.assign(sh.uniforms, { heat: this.heat, headM: { value: this.head.matrixWorld } }); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float heat; uniform mat4 headM;').replace('#include <opaque_fragment>', ` { vec3 c_=(headM*vec4(0.,.2,3.6,1.)).xyz; float l_=length(vWP-c_); if(ri==2) outgoingLight+=vec3(1.,.42,.12)*heat*diffuseColor.rgb*(1.6*exp(-l_*l_*.09)+.35)*(.3+.7*smoothstep(.9,.3,cav)); }\n#include <opaque_fragment>`) } }
    jaw.scale.setScalar(S); jaw.position.set(0, 0.5 * S - 2.95, 2.1 - H[2] * S); this.head.add(jaw)
    // what it has already eaten lies on its tongue
    const gold = coinMat(0.6); this.base0 = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 10, 0, 6.2832, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#6d4512', roughness: 0.6, metalness: 0.7, emissive: '#3a1f05', emissiveIntensity: 0.6 })); this.head.add(this.base0); this.pile = new THREE.InstancedMesh(kit.coin, gold, Chest.PILE); this.pile.frustumCulled = false; this.head.add(this.pile)
    for (let i = 0; i < Chest.PILE; i++) { const k = Math.sqrt((i + 0.5) / Chest.PILE), a = i * 2.39996, y = Math.sqrt(Math.max(0, 1 - k * k)); this.o.position.set(Math.cos(a) * k * 1.02, y + 0.02, Math.sin(a) * k * 1.02); this.o.rotation.set(Math.sin(a) * k * 0.9 + (r() - 0.5) * 0.9, r() * 6, -Math.cos(a) * k * 0.9 + (r() - 0.5) * 0.9); this.o.scale.set(1.25, 1.25, 1.25).divide(PILE); this.o.updateMatrix(); this.pile.setMatrixAt(i, this.o.matrix) }
    this.glow = new THREE.PointLight('#ff9d3a', 90, 40, 1.5); this.glow.position.set(0, 0.9, 5.4); this.head.add(this.glow)
    // the neck: real scales, and gold that has grown into the folds
    this.neck = new Neck({ r0: 3.1, r1: 1.75, long: 40, rings: 100, seed: 4, ruff: 0.5, look: { tint: '#9a8a78', val: 0.42, frost: 0, snow: 0.12, wearCol: '#c8a15a' } }); this.crust = new THREE.InstancedMesh(kit.coin, coinMat(0.25), Chest.N); this.crust.frustumCulled = false; for (let i = 0; i < Chest.N; i++) this.jit.push([Math.floor(r() * 5) * 1.257 + (r() + r() - 1) * 0.55, 0.3 + 0.66 * Math.round(((i + r()) / Chest.N) * 14) / 14 + (r() - 0.5) * 0.03, r(), r()])
    this.g.add(this.head, this.neck.mesh, this.crust); this.g.traverse((q) => { q.userData.moves = true; if ((q as THREE.InstancedMesh).isInstancedMesh) q.castShadow = false }); this.at.copy(base).setY(4); see(this.g); this.tick(0)
  }
  /** The middle of the open mouth, in the world. */
  mouth(o = new V()) { return this.head.localToWorld(o.set(0, -0.6, Chest.L * 0.55)) }
  tick(time: number) {
    const F = Math.min(1, this.full); this.head.position.copy(this.at); this.head.rotation.set(this.pitch, this.yaw, Math.sin(time * 0.8) * 0.03, 'YXZ'); this.head.updateMatrixWorld(true); this.lid.value = (1 - Math.min(1, this.open)) * 1.62 + 0.05 * Math.sin(time * 2.3) * this.open
    PILE.set(2.9, 0.5 + F * 2.2, 1.9); for (const q of [this.pile, this.base0]) { q.scale.copy(PILE); q.position.set(0, 0.35 + F * 0.45, 5.2); q.visible = F > 0.02 }
    this.heat.value = 0.25 + this.open * 1.5; this.glow.intensity = 16 + 60 * this.open
    const N = this.neck, back = N.back.set(0, 0, -1).applyQuaternion(this.head.quaternion), P = N.p, far = P[0].copy(this.base).distanceTo(P[3].copy(this.at).addScaledVector(back, -2.3).add(P[1].set(0, -0.35, 0))); P[1].copy(this.base).y += far * 0.55; P[2].copy(P[3]).addScaledVector(back, far * 0.34).y += far * 0.1 * (1 - this.full); N.fat.value = this.full
    // gold in the folds
    const p = A7, t = B7, s = C7, u = D7; for (let i = 0; i < Chest.N; i++) { const [a, k, q, w] = this.jit[i]; N.at(k, p, t); s.crossVectors(t, back).normalize(); u.crossVectors(s, t); const rad = (3.1 + (1.75 - 3.1) * k ** 0.8) * 1.0 * (1 + this.full * 0.4 * Math.sin(Math.PI * k)); this.o.position.copy(p).addScaledVector(s, Math.cos(a) * rad).addScaledVector(u, Math.sin(a) * rad); E7.copy(s).multiplyScalar(Math.cos(a)).addScaledVector(u, Math.sin(a)).addScaledVector(t, 0.9 * (q - 0.2)); this.o.quaternion.setFromUnitVectors(up, E7.normalize()); this.o.rotateY(w * 6); this.o.scale.setScalar(0.7 + w * w * 1.0); this.o.updateMatrix(); this.crust.setMatrixAt(i, this.o.matrix) } this.crust.instanceMatrix.needsUpdate = true
  }
}
const PILE = new V(1, 1, 1), A7 = new V(), B7 = new V(), C7 = new V(), D7 = new V(), E7 = new V()

/** Gold on the ground, and gold in the air. */
export class Gold {
  m: THREE.InstancedMesh; private o = new THREE.Object3D()
  c: { s: 'ground' | 'air' | 'gone'; p: THREE.Vector3; a: THREE.Vector3; b: () => THREE.Vector3; t: number; d: number; h: number; end: null | (() => void); r: number; safe: number }[] = []
  constructor(n: number, public floor: (x: number, z: number) => number) { this.m = new THREE.InstancedMesh(kit.coin, new THREE.MeshStandardMaterial({ color: '#e0a23a', roughness: 0.3, metalness: 0.9, emissive: '#7a4a10', emissiveIntensity: 0.55 }), n); this.m.frustumCulled = false; this.m.userData.moves = true; for (let i = 0; i < n; i++) this.c.push({ s: 'gone', p: new V(), a: new V(), b: () => new V(), t: 0, d: 1, h: 0, end: null, r: i * 1.7, safe: 0 }) }
  private free() { return this.c.find((q) => q.s === 'gone') }
  lay(x: number, z: number) { const q = this.free(); if (q) { q.s = 'ground'; q.p.set(x, this.floor(x, z) + 0.12, z); q.safe = 0 } }
  fly(a: THREE.Vector3, b: () => THREE.Vector3, d: number, h: number, end: null | (() => void)) { const q = this.free(); if (!q) { end?.(); return } q.s = 'air'; q.a.copy(a); q.b = b; q.t = 0; q.d = d; q.h = h; q.end = end }
  /** One that lies on the ground goes somewhere else. */
  lift(q: Gold['c'][number], b: () => THREE.Vector3, d: number, h: number, end: () => void) { q.s = 'air'; q.a.copy(q.p); q.b = b; q.t = 0; q.d = d; q.h = h; q.end = end }
  /** It leaves the hand, or the mouth, and lies on the ground afterwards. */
  spill(a: THREE.Vector3, x: number, z: number, d = 0.8, h = 3) { const q = this.free(); if (!q) return; const b = new V(x, this.floor(x, z) + 0.12, z); q.s = 'air'; q.a.copy(a); q.b = () => b; q.t = -Math.random() * 0.25; q.d = d; q.h = h; q.end = () => { q.s = 'ground'; q.p.copy(b); q.safe = 0.7 } }
  count(s: 'ground' | 'air') { let n = 0; for (const q of this.c) if (q.s === s) n++; return n }
  tick(dt: number, time: number) {
    this.c.forEach((q, i) => {
      if (q.s === 'air') { q.t += dt; const k = clamp(q.t / q.d), b = q.b(); q.p.lerpVectors(q.a, b, k); q.p.y += Math.sin(Math.PI * k) * q.h; if (k >= 1) { const e = q.end; q.end = null; q.s = 'gone'; e?.() } }
      q.safe = Math.max(0, q.safe - dt); this.o.position.copy(q.p); if (q.s === 'air') this.o.rotation.set(q.t * 9 + i, q.t * 7, 0); else { this.o.rotation.set(Math.PI / 2 * 0 + 0.12 * Math.sin(q.r), q.r, 0.1); this.o.position.y += 0.03 * Math.sin(time * 2 + i) } this.o.scale.setScalar(q.s === 'gone' ? 0 : q.s === 'air' ? 1.5 : 2.4); this.o.updateMatrix(); this.m.setMatrixAt(i, this.o.matrix)
    }); this.m.instanceMatrix.needsUpdate = true
  }
}

/** The gorge, the bridge, and the rock in the middle. */
/** A twisted rope through these points. */
export function twisted(pts: THREE.Vector3[], thick = 0.05, turns = 3) {
  const c = new THREE.CatmullRomCurve3(pts), L = c.getLength(), n = Math.max(8, Math.round(L * 5)), F = c.computeFrenetFrames(n, false), m = weather(new THREE.MeshStandardMaterial({ map: tex('rough_linen_d', true), normalMap: tex('rough_linen_n'), color: '#a8906a', roughness: 1 }), { macro: 0.8, cover: 0.35, coverCol: '#dfe7f0', air: 0.75 })
  return { geo: mergeGeometries([0, 1, 2].map((s) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: n + 1 }, (_, i) => { const a = (s * Math.PI * 2) / 3 + (i / n) * L * turns; return c.getPoint(i / n).addScaledVector(F.normals[i], Math.cos(a) * thick * 0.55).addScaledVector(F.binormals[i], Math.sin(a) * thick * 0.55) })), n, thick * 0.62, 5)))!, mat: m }
}
export function gorge() {
  const g = new THREE.Group(), r = seeded(9), { x: cx, z: cz, P, R, y, ux, uz } = GORGE, N = 132, wob = (a: number, h: number) => Math.sin(a * 5 + h * 0.13) * 0.9 + Math.sin(a * 11 - h * 0.31 + 2) * 0.55 + Math.sin(a * 23 + h * 0.7) * 0.28 + Math.sin(h * 1.15 + Math.sin(a * 3) * 2) * 0.55
  // rings that run round the hole: how far out, how high, how rough
  const skin = (rings: { r: (a: number) => number; y: (a: number, x: number, z: number) => number }[], uv: (a: number, d: number, i: number, rad: number) => [number, number], turn = false) => { const pos: number[] = [], uvs: number[] = [], idx: number[] = []; let down = 0; rings.forEach((q, i) => { if (i) down += 2.2; for (let k = 0; k <= N; k++) { const a = (k / N) * Math.PI * 2, d = q.r(a), x = cx + Math.sin(a) * d, z = cz + Math.cos(a) * d; pos.push(x, q.y(a, x, z), z); uvs.push(...uv(a, down, i, d)); if (i && k < N) { const A = (i - 1) * (N + 1) + k, B = A + N + 1; idx.push(...(turn ? [A, A + 1, B, A + 1, B + 1, B] : [A, B, A + 1, A + 1, B, B + 1])) } } }); const e = new THREE.BufferGeometry(); e.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); e.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); e.setIndex(idx); e.computeVertexNormals(); const M = e.attributes.normal; for (let i = 0; i < rings.length; i++) { const A = i * (N + 1), B = A + N; for (const c of [A, B]) M.setXYZ(c, (M.getX(A) + M.getX(B)) / 2, (M.getY(A) + M.getY(B)) / 2, (M.getZ(A) + M.getZ(B)) / 2) } return e }
  // the far side: the snow of the valley bends down over the edge, and under it the rock goes down for sixty metres
  const lip = (a: number) => R + 1.1 + 0.55 * Math.sin(a * 7 + 1) + 0.35 * Math.sin(a * 17), DEEP = [0, -1.6, -3, -4.6, -6.4, -8.4, -10.8, -13.6, -17, -21, -26, -33, -42, -60]
  const slope = (up: number) => (_a: number, x: number, z: number) => land(x, z, true) + up, snow = skin([{ r: () => R + 27, y: slope(-0.3) }, { r: () => R + 22, y: slope(0.06) }, { r: () => R + 17, y: slope(0.08) }, { r: () => R + 12, y: slope(0.08) }, { r: () => R + 8, y: slope(0.09) }, { r: () => R + 5, y: slope(0.1) }, { r: (a) => lip(a) + 1.9, y: (a, x, z) => land(x, z, true) + 0.12 + 0.1 * Math.sin(a * 9) }, { r: (a) => lip(a) + 0.4, y: slope(-0.02) }, { r: (a) => lip(a) - 0.1, y: slope(-0.3) }, { r: (a) => lip(a) + 0.5, y: slope(-0.75) }], (a, d) => [a, d], true)
  const far = new THREE.Mesh(snow, snowfield({ thin: 0.9 })); far.userData.moves = true; far.receiveShadow = true; g.add(far)
  const rock = own(new THREE.MeshStandardMaterial({ map: tex('dark_rock_02_d', true), normalMap: tex('dark_rock_02_n'), roughnessMap: tex('dark_rock_02_r') }), { tint: '#8a8a8c', sat: 0.3, val: 0.9, dirt: 0.35, wear: 0.15, wearCol: '#a39a8c', frost: 0.25, snow: 0.85, slip: 0.12, normal: 1.2, rim: 1.1 }), ledge = (h: number, a: number) => 1.5 * Math.abs(Math.sin(h * 0.42 + Math.sin(a * 2) * 1.5)) ** 0.5
  const wall = own(new THREE.MeshStandardMaterial({ map: tex('worn_rock_natural_01_d', true), normalMap: tex('worn_rock_natural_01_n'), roughnessMap: tex('worn_rock_natural_01_r') }), { tint: '#7d8087', sat: 0.3, val: 0.6, dirt: 0.5, wear: 0.1, frost: 0.12, snow: 0.95, slip: 0.05, normal: 2.2, rim: 0.8, detail: 'dark_rock_02', dScale: 0.05, dN: 0.7, dC: 0.6 })
  const cliff = new THREE.Mesh(plain(skin(DEEP.map((h) => ({ r: (a: number) => lip(a) + 0.55 + (h > -1 ? 0 : ledge(h, a) + (1.2 + wob(a, h) * 1.1 + 1.6 * Math.sin(a * 8 + Math.sin(h * 0.2) * 1.5)) * Math.min(1, -h / 4)) - h * 0.02, y: (a: number, x: number, z: number) => (h > -1 ? land(x, z, true) - 0.35 : h + Math.sin(a * 13) * 0.4) })), (a, d) => [(a * R) / 13, d / 13], true), 200, 128), wall); cliff.userData.moves = true; cliff.receiveShadow = true; g.add(cliff)
  // the rock in the middle. Its top is as flat as the fight needs it, its sides are not
  const edge = (a: number) => P + 0.15 + 0.35 * Math.sin(a * 6) + 0.25 * Math.sin(a * 14 + 1), top = [0.02, 4, 8, 11.5, 13.6]
  const isle = plain(skin([...top.map((d) => ({ r: () => d, y: () => y })), { r: (a: number) => edge(a) - 0.5, y: (a: number) => y - 0.03 - 0.03 * Math.sin(a * 9) }, { r: edge, y: () => y - 0.35 }, ...[-1.2, -2.6, -4.6, -7.5, -11.5, -17, -25, -37, -56].map((h) => ({ r: (a: number) => (edge(a) + wob(a + 2, h * 1.3) * Math.min(1, -h / 4) * 0.8) * (1 + h * 0.0052) + (Math.sin(h * 0.9) > 0.3 ? 0.35 : 0), y: (a: number) => h + Math.sin(a * 11 + h) * 0.35 }))], (a, d, i, q) => (i < top.length + 1 ? [(Math.sin(a) * q) / 5.2, (Math.cos(a) * q) / 5.2] : [(a * P) / 5.2, d / 5.2])), 215, 128); const mid = new THREE.Mesh(isle, rock); mid.userData.moves = true; mid.receiveShadow = true; mid.castShadow = false; g.add(mid)
  // boulders where the edge has broken, in groups. Nothing stands in a row
  { const L: THREE.Matrix4[][] = [[], [], []]; for (let n = 0, i = 0; i < 46 && n < 900; n++) { const a = r() * 6.283, w = Math.sin(a * 4 + 0.7) + 0.6 * Math.sin(a * 9 + 2), q = R + 2.0 + r() ** 1.6 * 7, x = cx + Math.sin(a) * q, z = cz + Math.cos(a) * q; if (w < 0.15 || Math.hypot(x - (cx + ux * (R + 2)), z - (cz + uz * (R + 2))) < 6.5) continue; const k = 0.5 + r() ** 2.4 * 3.4; L[i++ % 3].push(at(x, land(x, z, true) - k * 0.12, z, r() * 6, [k * (1 + r() * 0.5), k * (0.8 + r() * 0.8), k], (r() - 0.5) * 0.5, (r() - 0.5) * 0.5)) } L.forEach((q, i) => { const m = many(rockGeo(i, 1), rockMat(i), q); m.castShadow = m.receiveShadow = true; g.add(m) }) }
  // what is left of a wall round the rock. You see where it ends, and you have to jump to fall
  { const W: THREE.Matrix4[][] = [[], [], []]; for (let i = 0; i < 88; i++) { const a = (i / 88) * Math.PI * 2 + (r() - 0.5) * 0.05, w = 0.55 + 0.45 * Math.sin(a * 3 + 1) * Math.sin(a * 7), x = cx + Math.sin(a) * (P - 0.2 + (r() - 0.5) * 0.35), z = cz + Math.cos(a) * (P - 0.2 + (r() - 0.5) * 0.35); if (Math.hypot(x - (cx + ux * P), z - (cz + uz * P)) < 2.5) continue; if (w < 0.36 && r() < 0.75) continue; const k = 0.26 + w * w * 1.05 + r() * 0.2; W[i % 3].push(at(x, y - 0.05 + k * 0.1, z, a + Math.PI / 2 * (i % 3 === 1 ? 0 : 1) + (r() - 0.5) * 0.7, [k * 1.1, k * (0.8 + r() * 0.9), k * 1.1], (r() - 0.5) * 0.3, (r() - 0.5) * 0.3)) } W.forEach((q, i) => { const m = many(rockGeo(i, 2), rockMat(i), q); m.castShadow = m.receiveShadow = true; g.add(m) }) }
  // the bridge: old planks on two ropes, none of them like the next
  { const yaw = Math.atan2(ux, uz), M = 24, B: THREE.BufferGeometry[] = [], sag = (k: number) => Math.sin(k * Math.PI) * 0.42; for (let i = 0; i < M; i++) { const k = i / (M - 1), q = P - 0.9 + (R - P + 2.2) * k, w = 3.3 + (r() - 0.5) * 0.7, d = 0.62 + r() * 0.16, b = new THREE.BoxGeometry(w, 0.13, d, 7, 1, 2).toNonIndexed(), p = b.attributes.position, u = b.attributes.uv, o1 = r(), o2 = r(); for (let v = 0; v < p.count; v++) { const X = p.getX(v), Z = p.getZ(v), e = Math.abs(X) > w / 2 - 0.01; p.setXYZ(v, X + (e ? Math.sin(Z * 21 + i) * 0.07 : 0), p.getY(v) + Math.sin(X * 1.7 + i * 2) * 0.025, Z * (1 - 0.07 * Math.abs(Math.sin(X * 2.3 + i))) ); const flat = Math.abs(b.attributes.normal.getY(v)) > 0.5; u.setXY(v, (flat ? Z : p.getY(v)) * 0.55 + o1, X * 0.42 + o2) } b.computeVertexNormals(); b.applyMatrix4(at(cx + ux * q + uz * (r() - 0.5) * 0.12, y - 0.1 - sag(k), cz + uz * q, yaw + (r() - 0.5) * 0.07, [1, 1, 1], 0, (r() - 0.5) * 0.05)); B.push(plain(b, 190, 150)) }
    const post = (x: number, z: number, h: number) => { const b = new THREE.CylinderGeometry(0.13, 0.19, h, 9, 5).toNonIndexed(), p = b.attributes.position, u = b.attributes.uv; for (let v = 0; v < p.count; v++) { const h7 = p.getY(v); p.setX(v, p.getX(v) * (1 + 0.12 * Math.sin(h7 * 5 + x)) + Math.sin(h7 * 1.4 + z) * 0.05); u.setXY(v, u.getX(v) * 0.6 + r() * 0, u.getY(v) * h * 0.42) } b.computeVertexNormals(); b.applyMatrix4(at(x, y + h / 2 - 0.55, z, r() * 6, [1, 1, 1], (r() - 0.5) * 0.12, (r() - 0.5) * 0.12)); return plain(b, 200, 150) }
    const ropes: THREE.BufferGeometry[] = []; let mat!: THREE.Material; for (const s of [-1, 1]) { const px = uz * s * 1.72, pz = -ux * s * 1.72, line = (h0: number, dip: number, th: number) => { const pts: THREE.Vector3[] = []; for (let i = 0; i <= 12; i++) { const k = i / 12, q = P - 0.7 + (R - P + 1.8) * k; pts.push(new V(cx + ux * q + px, y + h0 - Math.sin(k * Math.PI) * dip, cz + uz * q + pz)) } const t = twisted(pts, th); mat = t.mat; ropes.push(t.geo) }; line(1.05, 0.62, 0.05); line(-0.2, 0.42, 0.06)
      for (let i = 1; i < 12; i++) { const k = i / 12, q = P - 0.7 + (R - P + 1.8) * k, x = cx + ux * q + px, z = cz + uz * q + pz; ropes.push(twisted([new V(x, y - 0.2 - Math.sin(k * Math.PI) * 0.42, z), new V(x, y + 0.4 - Math.sin(k * Math.PI) * 0.5, z), new V(x, y + 1.05 - Math.sin(k * Math.PI) * 0.62, z)], 0.026).geo) }
      for (const q of [P - 0.7, R + 1.1]) { B.push(post(cx + ux * q + px, cz + uz * q + pz, 2.2)); const k: THREE.Vector3[] = []; for (let i = 0; i <= 22; i++) { const a = i * 0.9; k.push(new V(cx + ux * q + px + Math.cos(a) * 0.2, y + 0.92 + i * 0.011, cz + uz * q + pz + Math.sin(a) * 0.2)) } ropes.push(twisted(k, 0.045).geo) } }
    const wood = new THREE.Mesh(mergeGeometries(B)!, surface('wood')), rope = new THREE.Mesh(mergeGeometries(ropes)!, mat); for (const m of [wood, rope]) { m.castShadow = m.receiveShadow = true; g.add(m) } }
  // gold, far down. That is where the light comes from
  const deep = new THREE.Mesh(new THREE.CircleGeometry(R + 4, 40).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: { ...air }, vertexShader: 'varying vec3 vWP; varying vec2 q; void main(){ q=position.xz; vec4 p=modelMatrix*vec4(position,1.); vWP=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }', fragmentShader: `varying vec3 vWP; varying vec2 q; ${FOG}\n void main(){ float n=texture2D(tNoise,q*.03+time*.004).r, m=texture2D(tNoise,q*.21).g, s=texture2D(tNoise,q*1.3).b; vec3 c=vec3(1.,.50,.12)*(.10+1.1*n*n)*(.5+m)+vec3(1.,.72,.3)*smoothstep(.72,.8,s)*(.6+.4*sin(time*2.+s*90.)); gl_FragColor=vec4(c*exp(-dot(q,q)*.0009),1.); }` })); deep.position.set(cx, -48, cz); g.add(deep)
  WARM.value[0].set(cx + ux * 8, -20, cz + uz * 8, 26); WARM.value[1].set(cx - ux * 24, -16, cz - uz * 24, 15); WARM.value[2].set(cx + uz * 26, -18, cz - ux * 26, 16); WARM.value[3].set(cx - uz * 26, -18, cz + ux * 26, 16)
  return g
}
/** 1 on the planks, 0 on the edge of them. */
export const onBridge = (x: number, z: number) => { const { x: cx, z: cz, P, R, ux, uz } = GORGE, a = (x - cx) * ux + (z - cz) * uz, b = (x - cx) * uz - (z - cz) * ux; return a > P - 1.2 && a < R + 3 && Math.abs(b) < 1.55 }
void damp; void rand; void smooth
