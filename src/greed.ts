import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { air, at, clamp, damp, FOG, kit, many, rand, scanned, see, seeded, smooth, weather } from './engine.js'
import { GORGE, land } from './home.js'
import { rockGeo, rockMat } from './scatter.js'

// Greed. Its head is a chest with teeth, its neck is coins, and it lives in a gorge with one bridge.
const V = THREE.Vector3, up = new V(0, 1, 0)
const box = (w: number, h: number, d: number, x: number, y: number, z: number) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return g }
const tooth = (x: number, y: number, z: number, h: number, r: number, down = false, lean = 0) => { const g = new THREE.ConeGeometry(r, h, 5, 1); g.translate(0, h / 2, 0); if (down) g.rotateX(Math.PI); g.rotateZ(lean); g.translate(x, y, z); return g }
const one = (l: THREE.BufferGeometry[]) => mergeGeometries(l.map((g) => (g.index ? g.toNonIndexed() : g)))!

/** The head and the neck. Where the head should be, how wide it is open and how full it is, is up to the fight. */
export class Chest {
  g = new THREE.Group(); head = new THREE.Group(); lid = new THREE.Group(); at = new V(); yaw = 0; pitch = 0; open = 0.1; /** 0 light, 1 it can hardly lift itself */ full = 0; glow: THREE.PointLight; heap: THREE.Mesh
  private discs: THREE.InstancedMesh; private spines: THREE.InstancedMesh; private jit: [number, number, number, number][] = []; private o = new THREE.Object3D(); private fire: THREE.Mesh
  static readonly N = 52; static readonly L = 8.6; static readonly W = 3.1
  constructor(public base: THREE.Vector3) {
    const r = seeded(5), L = Chest.L, W = Chest.W, wood = weather(new THREE.MeshStandardMaterial({ color: '#6b4529', roughness: 0.75, emissive: '#1a0d05', emissiveIntensity: 1 }), { macro: 0.7, air: 0.4 }), iron = weather(new THREE.MeshStandardMaterial({ color: '#9a9186', roughness: 0.38, metalness: 0.8, emissive: '#0d0c0b' }), { macro: 0.5, air: 0.4 }), gold = new THREE.MeshStandardMaterial({ color: '#d2963a', roughness: 0.32, metalness: 0.9, emissive: '#4a2c08', emissiveIntensity: 0.55 }), bone = new THREE.MeshStandardMaterial({ color: '#8d7a5c', roughness: 0.6 })
    // the box. Its front is at +z, the hinge is at 0
    const planks = [box(W * 2, 2.7, 0.35, 0, -1.5, L - 0.1), box(0.35, 2.7, L, W - 0.17, -1.5, L / 2), box(0.35, 2.7, L, -W + 0.17, -1.5, L / 2), box(W * 2, 0.35, L, 0, -2.8, L / 2), box(W * 2, 2.9, 0.5, 0, -1.5, 0)], bands = [L - 0.35, L * 0.6, L * 0.24].flatMap((z) => [box(0.22, 3.1, 0.55, W + 0.05, -1.5, z), box(0.22, 3.1, 0.55, -W - 0.05, -1.5, z), box(W * 2 + 0.4, 0.22, 0.55, 0, -3.02, z)]); for (const q of [-1, 0, 1]) bands.push(box(0.5, 3.1, 0.22, q * (W - 0.4), -1.5, L + 0.12)); bands.push(box(1.3, 1.3, 0.3, 0, -0.9, L + 0.2))
    const low: THREE.BufferGeometry[] = [], high: THREE.BufferGeometry[] = []
    for (let i = 0; i < 9; i++) { const x = -W + 0.3 + (i * (W * 2 - 0.6)) / 8; low.push(tooth(x, -0.2, L, 0.9 + r() * 0.9 + (i === 0 || i === 8 ? 0.8 : 0), 0.26, false, (r() - 0.5) * 0.2)); high.push(tooth(x + 0.2, 0.05, L + 0.1, 1.1 + r() * 1.0 + (i === 0 || i === 8 ? 1.0 : 0), 0.3, true, (r() - 0.5) * 0.2)) }
    for (let i = 0; i < 7; i++) for (const q of [-1, 1]) { const z = 1.6 + i * 0.95; low.push(tooth(q * (W - 0.2), -0.2, z, 0.5 + r() * 0.7, 0.22)); high.push(tooth(q * (W - 0.1), 0.05, z + 0.4, 0.7 + r() * 0.9, 0.25, true)) }
    // the lid: half a barrel
    const barrel = new THREE.CylinderGeometry(W, W, L, 18, 1, true, 0, Math.PI); barrel.rotateX(Math.PI / 2); barrel.rotateZ(Math.PI / 2 * 0); barrel.translate(0, 0, L / 2); const end = (z: number) => { const g = new THREE.CircleGeometry(W, 18, 0, Math.PI); g.translate(0, 0, z); return g }, hoop = (z: number) => { const g = new THREE.TorusGeometry(W + 0.06, 0.2, 5, 20, Math.PI); g.scale(1, 1, 1.5); g.translate(0, 0, z); return g }
    const wm = wood.clone(); wm.side = THREE.DoubleSide; weather(wm, { macro: 0.7, air: 0.4 })
    const flat = barrel.toNonIndexed(), p = flat.attributes.position; let sum = 0; for (let i = 0; i < p.count; i++) sum += p.getY(i); if (sum < 0) flat.rotateZ(Math.PI); else if (Math.abs(sum) < 1e-3) flat.rotateZ(Math.PI / 2); { let q = 0; for (let i = 0; i < p.count; i++) q += p.getY(i); if (q < 0) flat.rotateZ(Math.PI) }
    const top = new THREE.Mesh(one([flat, end(L), end(0)]), wm), hoops = new THREE.Mesh(one([hoop(L - 0.3), hoop(L * 0.6), hoop(L * 0.24), box(1.0, 1.5, 0.3, 0, 0.3, L + 0.15)]), iron), jaws = new THREE.Mesh(one(high), bone); this.lid.add(top, hoops, jaws)
    const eyes = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffb23a').multiplyScalar(3) }); for (const q of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.34, 10, 8), eyes); e.scale.set(0.5, 0.5, 1.5); e.position.set(q * (W * 0.86), W * 0.52, L * 0.72); e.rotation.set(0.35, 0, 0); this.lid.add(e) }
    this.head.add(new THREE.Mesh(one(planks), wood), new THREE.Mesh(one(bands), iron), new THREE.Mesh(one(low), bone), this.lid)
    this.heap = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 10), gold); this.heap.scale.set(W * 0.92, 1.1, L * 0.46); this.heap.position.set(0, -1.7, L * 0.5); this.head.add(this.heap)
    this.fire = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { k: { value: 1 } }, vertexShader: 'varying vec2 vU; varying float vN; void main(){ vU=uv; vec4 v=modelViewMatrix*vec4(0.,0.,0.,1.); v.xy+=position.xy*6.; v.z+=1.; vN=smoothstep(5.,15.,-v.z); gl_Position=projectionMatrix*v; }', fragmentShader: 'varying vec2 vU; varying float vN; uniform float k; void main(){ float r=length(vU-.5)*2.; gl_FragColor=vec4(vec3(1.,.62,.2)*k*(.12+.88*vN)*(pow(max(1.-r,0.),2.2)*.9+pow(max(1.-r*2.6,0.),2.)*1.6),1.); }' })); this.fire.position.set(0, -0.1, L * 0.34); this.head.add(this.fire)
    this.glow = new THREE.PointLight('#ffae3e', 90, 40, 1.5); this.glow.position.set(0, 1.2, L * 0.5); this.head.add(this.glow)
    // the neck: coins, one on the other, and none of them lies straight
    this.discs = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 18), gold, Chest.N); this.spines = new THREE.InstancedMesh(new THREE.ConeGeometry(0.42, 2.6, 4), iron, 18); for (const q of [this.discs, this.spines]) { q.frustumCulled = false; q.userData.moves = true } for (let i = 0; i < Chest.N; i++) this.jit.push([(r() - 0.5) * 0.5, (r() - 0.5) * 0.5, (r() - 0.5) * 0.12, 0.88 + r() * 0.24])
    this.g.add(this.head, this.discs, this.spines); this.g.traverse((q) => { q.userData.moves = true; if ((q as THREE.Mesh).isMesh && q !== this.fire) q.castShadow = true }); this.at.copy(base).setY(4); see(this.g)
  }
  /** The middle of the open mouth, in the world. */
  mouth(o = new V()) { return this.head.localToWorld(o.set(0, -0.6, Chest.L * 0.55)) }
  tick(time: number) {
    this.head.position.copy(this.at); this.head.rotation.set(this.pitch, this.yaw, Math.sin(time * 0.8) * 0.03, 'YXZ'); this.lid.rotation.x = -this.open * 1.15; this.head.updateMatrixWorld(true); this.heap.scale.y = 0.8 + Math.min(1, this.full) * 1.25; this.heap.position.y = -1.85 + Math.min(1, this.full) * 0.75
    ;((this.fire.material as THREE.ShaderMaterial).uniforms.k as { value: number }).value = 0.2 + this.open * 0.4; this.glow.intensity = 24 + 70 * this.open
    const back = new V(0, 0, -1).applyQuaternion(this.head.quaternion), P3 = this.at.clone().addScaledVector(back, -0.3).add(new V(0, -1.3, 0)), P0 = this.base, far = P0.distanceTo(P3), P1 = P0.clone().addScaledVector(up, far * 0.55), P2 = P3.clone().addScaledVector(back, far * 0.34).add(new V(0, far * 0.1 * (1 - this.full), 0)), p = new V(), q = new V(), t = new V(), side = new V()
    const pos = (k: number, o: THREE.Vector3) => { const a = 1 - k; return o.set(0, 0, 0).addScaledVector(P0, a * a * a).addScaledVector(P1, 3 * a * a * k).addScaledVector(P2, 3 * a * k * k).addScaledVector(P3, k * k * k) }
    let n = 0; for (let i = 0; i < Chest.N; i++) { const k = i / (Chest.N - 1), j = this.jit[i]; pos(k, p); pos(Math.min(1, k + 0.02), q); if (k > 0.98) { pos(k - 0.02, q); t.subVectors(p, q) } else t.subVectors(q, p); t.normalize(); const w = (2.5 - 1.0 * k) * j[3] * (1 + this.full * 0.35 * Math.sin(k * Math.PI)); this.o.quaternion.setFromUnitVectors(up, t); this.o.rotateX(j[2]); this.o.position.set(p.x + j[0], p.y, p.z + j[1]); this.o.scale.set(w, Math.max(0.5, far / Chest.N) * 0.86, w); this.o.updateMatrix(); this.discs.setMatrixAt(i, this.o.matrix)
      if (i % 3 === 1 && n < 18) { side.crossVectors(t, new V(Math.cos(this.yaw), 0, -Math.sin(this.yaw))).normalize(); if (side.dot(back) < 0) side.negate(); this.o.quaternion.setFromUnitVectors(up, side.clone().addScaledVector(t, -0.45).normalize()); this.o.position.copy(p).addScaledVector(side, w + 0.7); this.o.scale.setScalar(0.8 + 0.5 * Math.sin(k * 3)); this.o.updateMatrix(); this.spines.setMatrixAt(n++, this.o.matrix) } }
    this.spines.count = n; this.discs.instanceMatrix.needsUpdate = this.spines.instanceMatrix.needsUpdate = true
  }
}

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
export function gorge() {
  const g = new THREE.Group(), r = seeded(9), { x: cx, z: cz, P, R, y, ux, uz } = GORGE, stone = scanned('dark_rock_02', { tint: '#6d6a68', cover: 0.5, coverCol: '#8d97a6', macro: 0.8 }), dark = scanned('dark_rock_02', { tint: '#3b3836', macro: 0.9 }); dark.side = THREE.DoubleSide
  const wall = (rad: number, top: number, low: number, grow: number, m: THREE.Material) => { const q = new THREE.CylinderGeometry(rad, rad * grow, top - low, 56, 7, true), p = q.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getX(i), p.getZ(i)), h = p.getY(i), k = 1 + (0.05 * Math.sin(a * 9 + h * 0.4) + 0.035 * Math.sin(a * 23 - h * 0.7)) * (h > (top - low) / 2 - 0.5 ? 0.35 : 1); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k) } q.computeVertexNormals(); const e = new THREE.Mesh(q, m); e.position.set(cx, (top + low) / 2, cz); g.add(e) }
  wall(P, y, -58, 0.62, stone); wall(R + 1.5, 0.6, -60, 0.96, dark); const top = new THREE.Mesh(new THREE.CircleGeometry(P + 0.2, 48).rotateX(-Math.PI / 2), stone); top.position.set(cx, y, cz); top.receiveShadow = true; g.add(top)
  const L: THREE.Matrix4[] = []; for (let i = 0; i < 74; i++) { const a = (i / 74) * Math.PI * 2 + r() * 0.05, q = R + 0.6 + r() * 2.6, x = cx + Math.sin(a) * q, z = cz + Math.cos(a) * q, k = 0.9 + r() * 1.7; if (Math.hypot(x - (cx + ux * R), z - (cz + uz * R)) < 3.6) continue; L.push(at(x, land(x, z, true) + k * 0.1, z, r() * 6, [k * 1.3, k * (0.7 + r()), k * 1.3])) } g.add(many(rockGeo(1, 1), rockMat(1), L))
  // a low broken wall round the rock, so you see where it ends. You have to jump over it to fall
  { const W: THREE.Matrix4[] = []; for (let i = 0; i < 64; i++) { const a = (i / 64) * Math.PI * 2, x = cx + Math.sin(a) * (P - 0.25), z = cz + Math.cos(a) * (P - 0.25); if (Math.hypot(x - (cx + ux * P), z - (cz + uz * P)) < 2.3) continue; const k = 0.5 + r() * 0.35; W.push(at(x, y + 0.1 + k * 0.12, z, a + (r() - 0.5) * 0.5, [k * 1.55, k * (0.75 + r() * 0.5), k])) } g.add(many(rockGeo(0, 1), rockMat(0), W)) }
  // the bridge: planks on two ropes
  const yaw = Math.atan2(ux, uz), N = 26, planks: THREE.Matrix4[] = []; for (let i = 0; i < N; i++) { const k = i / (N - 1), q = P - 0.6 + (R - P + 1.4) * k; planks.push(at(cx + ux * q, y - 0.1 - Math.sin(k * Math.PI) * 0.5, cz + uz * q, yaw + (r() - 0.5) * 0.06, [3.5 + r() * 0.3, 0.16, 0.74], 0, (r() - 0.5) * 0.04)) } g.add(many(new THREE.BoxGeometry(1, 1, 1), weather(new THREE.MeshStandardMaterial({ color: '#4a3c2e', roughness: 1 }), { macro: 0.6, cover: 0.25, coverCol: '#8d97a6' }), planks))
  const rope = new THREE.MeshStandardMaterial({ color: '#5d4d38', roughness: 1 }); for (const s of [-1, 1]) { const px = uz * s * 1.75, pz = -ux * s * 1.75, pts: THREE.Vector3[] = []; for (let i = 0; i <= 12; i++) { const k = i / 12, q = P - 0.4 + (R - P + 1) * k; pts.push(new V(cx + ux * q + px, y + 1.05 - Math.sin(k * Math.PI) * 0.75, cz + uz * q + pz)) } g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 30, 0.05, 5), rope)); for (const q of [P - 0.4, R + 0.6]) { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 1.9, 6), rope); post.position.set(cx + ux * q + px, y + 0.5, cz + uz * q + pz); g.add(post) } }
  // a light in the deep, so that you see how deep it is
  const deep = new THREE.Mesh(new THREE.CircleGeometry(R + 2, 40).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: { ...air }, vertexShader: 'varying vec3 vWP; varying vec2 q; void main(){ q=position.xz; vec4 p=modelMatrix*vec4(position,1.); vWP=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }', fragmentShader: `varying vec3 vWP; varying vec2 q; ${FOG}\n void main(){ float n=texture2D(tNoise,q*.03+time*.004).r; vec3 c=vec3(.9,.52,.14)*(.05+.5*n*n)*exp(-dot(q,q)*.0012); gl_FragColor=vec4(c,1.); }` })); deep.position.set(cx, -46, cz); g.add(deep)
  return g
}
/** 1 on the planks, 0 on the edge of them. */
export const onBridge = (x: number, z: number) => { const { x: cx, z: cz, P, R, ux, uz } = GORGE, a = (x - cx) * ux + (z - cz) * uz, b = (x - cx) * uz - (z - cz) * ux; return a > P - 1.2 && a < R + 3 && Math.abs(b) < 1.55 }
void damp; void rand; void smooth
