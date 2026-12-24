import * as THREE from 'three'
import { air, at, kit, many, mist, scanned, seeded, smooth, tex } from './engine.js'
import { own, plain } from './own.js'
import { snowfield } from './snow.js'
import { rockGeo, rockMat } from './scatter.js'
import { shape, surface } from './things.js'
import { chair8, Glows, gold8 } from './lust.js'
import { marble, piece } from './pride.js'

// The end. The body stands up, and you run down its back. Then it is quiet: a tunnel of rings, one for every time you said it, and the small room from the beginning.
const O = new THREE.Object3D()

// ---------------------------------------------------------------- the back
/** It is far away from the valley, like the other places. You run along s, towards smaller z. */
export const BACK9 = { x: -1400, z: 1300, end: 208, wide: 15 }
/** The hole in its chest, an ellipse. */
export const HOLE = { s: 223, rx: 8.6, rs: 13.5 }
export const inHole = (x: number, s: number, k = 1) => (x / (HOLE.rx * k)) ** 2 + ((s - HOLE.s) / (HOLE.rs * k)) ** 2 < 1
/** Cracks in its back: where, and how wide. */
export const GAPS: [number, number][] = [[42, 2.2], [73, 2.5], [101, 2.8], [126, 2.9], [149, 3.1], [170, 3.0], [189, 3.2]]
export const onBack = (x: number, s: number): [number, number] => [BACK9.x + x, BACK9.z - s]
const jag = (x: number, i: number) => 0.45 * Math.sin(x * 1.3 + i * 3.1) + 0.28 * Math.sin(x * 3.7 + i) + 0.10 * Math.sin(x * 9.1 + i * 2)
/** How high its back is. A long round back, with a bone under the snow every few steps. */
export const spineY = (x: number, s: number) => { const e = Math.max(0, Math.abs(x) - 8); return 64 - 0.13 * s + 1.7 * Math.sin(s * 0.043) + (0.17 * Math.sin(s * 0.83) + 0.10 * Math.sin(s * 0.31 + 1)) * Math.exp(-(x * x) / 26) - 0.018 * x * x - 0.055 * e * e + 0.10 * Math.sin(x * 0.9 + s * 0.35) * Math.sin(s * 0.5 - x * 0.4) }
/** The land far below: three rows of mountains in the haze, and a sea of cloud between them. */
function around() {
  const g = new THREE.Group(), ring = new THREE.CylinderGeometry(1, 1, 1, 96, 1, true); for (const [R, y0, y1, k, s] of [[640, -150, 74, 0.30, 5.1], [470, -170, 34, 0.55, 2.3], [330, -190, -4, 0.85, 8.7]] as const) {
    const m = new THREE.Mesh(ring, new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, uniforms: { ...air, k: { value: k }, s: { value: s } }, vertexShader: 'varying vec2 vU; varying vec3 vP; void main(){ vU=uv; vec4 p=modelMatrix*vec4(position,1.); vP=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }', fragmentShader: `uniform sampler2D tNoise; uniform vec3 fCol,fSun; uniform float k,s; varying vec2 vU; varying vec3 vP; void main(){ float a=vU.x; float h=.0; h+=.42*texture2D(tNoise,vec2(a*2.+s*.1,.13*s)).r+.26*texture2D(tNoise,vec2(a*5.+s,.31*s)).g+.12*texture2D(tNoise,vec2(a*13.,.7*s)).r+.05*texture2D(tNoise,vec2(a*31.,.9*s)).g; float top=.34+h*.78, e=fwidth(vU.y)*1.5; float A=smoothstep(top+e,top-e,vU.y); if(A<.01) discard; float n=texture2D(tNoise,vec2(a*22.+vU.y*3.,vU.y*5.+s)).r; float snow=smoothstep(.0,.30,.30-(top-vU.y))*smoothstep(.35,.6,n+.12); vec3 rock=mix(fCol*.62,vec3(.20,.17,.24),k*.7), c=mix(rock,mix(fSun,vec3(.80,.66,.72),.6)*.78,snow*.5); c=mix(c,mix(fCol,fSun,.35),smoothstep(top,.12,vU.y)*.92+.25*(1.-k)); gl_FragColor=vec4(c,A); }` })); m.scale.set(R, y1 - y0, R); m.position.set(0, (y0 + y1) / 2, -100); m.renderOrder = -6 + k; m.frustumCulled = false; g.add(m) }
  const sea = new THREE.Mesh(new THREE.CircleGeometry(640, 72).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...air }, vertexShader: 'varying vec3 vP; void main(){ vec4 p=modelMatrix*vec4(position,1.); vP=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }', fragmentShader: 'uniform sampler2D tNoise; uniform vec3 fCol,fSun; uniform float time; varying vec3 vP; void main(){ vec2 q=vP.xz*.0021; float n=texture2D(tNoise,q+time*.0012).r*.6+texture2D(tNoise,q*2.7-time*.002).g*.3+texture2D(tNoise,q*8.+time*.003).r*.12; float l=texture2D(tNoise,(vP.xz+vec2(10.,34.))*.0021+time*.0012).r*.6+texture2D(tNoise,(vP.xz+vec2(10.,34.))*.0057-time*.002).g*.3; float lit=clamp((n-l)*3.4+.5,0.,1.); vec3 c=mix(fCol*.42+vec3(.035,.0,.085),mix(fSun,vec3(1.,.84,.70),.4)*.90,lit*lit*.8+.12*n); float d=length(vP.xz-cameraPosition.xz); gl_FragColor=vec4(mix(c,mix(fCol,fSun,.45),smoothstep(120.,560.,d)*.8),smoothstep(.30,.52,n+.10)*.96); }' })); sea.position.set(0, -26, -100); sea.renderOrder = -4; sea.frustumCulled = false; g.add(sea); g.traverse((o) => { o.userData.show = o.userData.moves = true }); return g
}
/** Things that belonged to the seven heads. They slide down with you. */
interface Slide { k: number; x: number; s: number; v: number; r: number; w: number; h: number; on: boolean; size: number; f: number }
export class Spine {
  g = new THREE.Group(); private kinds: { m: THREE.InstancedMesh; flat: number }[] = []; readonly things: Slide[] = []; readonly heat = { value: 1 }; private r = seeded(91); readonly embers: Glows
  constructor() {
    const G = this.g, r = this.r, cuts: [number, number][] = [...GAPS, [316, 0]], snow = snowfield({ rock: 0.55 }), xs = Array.from({ length: 37 }, (_, i) => { const u = (i - 18) / 18; return Math.sign(u) * (Math.abs(u) * 9 + Math.abs(u) ** 3 * 23) }); G.position.set(BACK9.x, 0, BACK9.z)
    // the snow, one piece between two cracks
    let a = -46; const wall: number[] = [], wc: number[] = [], wi: number[] = [], deep: number[] = [], di: number[] = [], dc: number[] = []
    cuts.forEach(([c, w], i) => {
      const n = Math.max(4, Math.round((c - a) / 0.95)), p: number[] = [], ix: number[] = [], edge0 = i ? i - 1 : -1
      for (let j = 0; j <= n; j++) for (const x of xs) { const k = j / n, s = a + (c - a) * k + (edge0 >= 0 ? jag(x, edge0 + 20) * (1 - k) ** 3 : 0) + jag(x, i) * k ** 3; p.push(x, spineY(x, s) + (Math.min(j, i === 0 && j < n / 2 ? 9 : j) < 2 && i > 0 ? [-0.02, 0.17][j] : n - j < 2 ? [-0.02, 0.17][n - j] : 0) * (0.6 + 0.6 * Math.sin(x * 2.3 + i) ** 2), -s) }
      const X = xs.length; for (let j = 0; j < n; j++) for (let q = 0; q < X - 1; q++) { const b = j * X + q, d = b + X; if (i === cuts.length - 1 && [b, b + 1, d, d + 1].every((v) => inHole(p[v * 3], -p[v * 3 + 2], 1.02))) continue; ix.push(b, b + 1, d, b + 1, d + 1, d) }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); const m = new THREE.Mesh(g, snow); m.receiveShadow = true; m.userData.moves = true; G.add(m)
      // its sides go down into the heat
      for (const side of [0, 1]) { if (i === cuts.length - 1) continue; const at0 = side ? c + w : c, id = side ? i + 20 : i; const b0 = wall.length / 3; for (const x of xs) { const s = at0 + jag(x, id), y = spineY(x, s); for (const [d, o, l] of [[-0.03, 0, -1], [0.30 + 0.16 * Math.sin(x * 2.9 + i) + 0.10 * Math.sin(x * 7 + i), 0.10, -1], [0.62, 0.16, 0], [1.7, 0.05, 0.05], [3.4, -0.35, 0.42], [6.5, -0.9, 1.5]]) { const f = l === -1 && d < 0 ? 0 : 1; wall.push(x + f * 0.16 * Math.sin(x * 3 + d * 5), y - d, -(s + (side ? 1 : -1) * -o + f * 0.10 * Math.sin(x * 5 + d * 3))); if (l < 0) wc.push(-0.60, -0.54, -0.60); else wc.push(0.045 + 1.9 * l, 0.032 + 0.62 * l * l, 0.03 + 0.12 * l * l * l) } } for (let q = 0; q < X - 1; q++) for (let l = 0; l < 5; l++) { const b = b0 + q * 6 + l, d = b + 6; if (side) wi.push(b, b + 1, d, b + 1, d + 1, d); else wi.push(b, d, b + 1, b + 1, d, d + 1) } }
      if (i === cuts.length - 1) return; const f0 = deep.length / 3; for (const x of xs) for (const q of [0, 1]) { const s = c + w * q; deep.push(x, spineY(x, c) - 5.6, -(s + (q ? 0.8 : -0.8))); dc.push(4.6, 1.7, 0.42) } for (let q = 0; q < X - 1; q++) { const b = f0 + q * 2; di.push(b, b + 2, b + 1, b + 1, b + 2, b + 3) }
      a = c + w
    })
    const hot = (p: number[], c: number[], ix: number[]) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...air, heat: this.heat }, vertexShader: 'attribute vec3 color; varying vec3 vC,vP; void main(){ vC=color; vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform sampler2D tNoise; uniform float time,heat; varying vec3 vC,vP; void main(){ float n=texture2D(tNoise,vP.xz*.09+vec2(0.,vP.y*.13)).r, q=texture2D(tNoise,vec2(vP.x*.05,vP.y*.06+time*.05)).g; float v=texture2D(tNoise,vec2(vP.x*.21,vP.y*.30)).r; vec3 c=vC*(.12+2.1*n*n*n+.5*smoothstep(.5,.72,v))*(.7+.7*q)*heat; if(vC.r<0.) c=-vC*(.72+.5*v); gl_FragColor=vec4(c,1.); }' }); const o = new THREE.Mesh(g, m); o.userData.moves = true; o.frustumCulled = false; G.add(o) }
    { const N = 72, rows: [number, number, number, number][] = [[1.17, -0.06, -1, 0], [1.10, 0.20, -1, 0], [1.0, 0.16, -1, 0], [0.965, -0.55, -1, 1], [0.95, -1.3, 0, 1], [0.97, -3.4, 0.05, 1], [1.0, -7, 0.4, 1], [0.98, -12, 1.2, 0], [0.5, -13, 2.6, 0], [0.02, -13.4, 3.4, 0]], b0 = wall.length / 3; for (let j = 0; j <= N; j++) { const a = (j / N) * Math.PI * 2, w = 1 + 0.035 * Math.sin(a * 5 + 1) + 0.022 * Math.sin(a * 11) + 0.012 * Math.sin(a * 23 + 2); for (const [k, y, l, f] of rows) { const m = k * w * (1 + f * 0.02 * Math.sin(a * 17 + y * 2)), x = Math.sin(a) * HOLE.rx * m, s = HOLE.s + Math.cos(a) * HOLE.rs * m; wall.push(x, (k > 0.99 && y > -1 ? spineY(x, s) : y < -6 ? spineY(0, HOLE.s) : spineY(x, s)) + y + f * 0.25 * Math.sin(a * 13 + 1), -s); if (l < 0) wc.push(-0.60, -0.54, -0.60); else wc.push(0.045 + 1.9 * l, 0.032 + 0.62 * l * Math.min(l, 1.4), 0.03 + 0.12 * l * Math.min(1, l * l)) } } const M = rows.length; for (let j = 0; j < N; j++) for (let q = 0; q < M - 1; q++) { const b = b0 + j * M + q, d = b + M; wi.push(b, d, b + 1, b + 1, d, d + 1) } }
    hot(wall, wc, wi); hot(deep, dc, di)
    // the great spines, two rows, and ribs that have come through
    const P: THREE.Matrix4[][] = [[], [], []], ribs: THREE.Matrix4[] = []
    for (let s = -30, i = 0; s < 292; s += 7.6, i++) for (const q of [-1, 1]) { if (GAPS.some(([c, w]) => s > c - 2.2 && s < c + w + 2.2) || Math.abs(s - HOLE.s) < 13) { if (i % 2) ribs.push(at(q * 16.5, spineY(16.5, s) - 1.4, -s + 2, q > 0 ? 1.57 : -1.57, 3.2 + r(), 0, 0)); continue } const x = q * (9.6 + 1.1 * Math.sin(i * 1.7 + q)), k = 0.8 + 0.5 * r() + 0.35 * Math.sin((s / BACK9.end) * 3.14); P[(i + (q > 0 ? 1 : 0)) % 3].push(at(x, spineY(x, s) - 0.5, -s, r() * 0.7 + (q > 0 ? 0 : 3.14), [1.5 * k, 5.4 * k, 2.6 * k], 0.30, -q * 0.34)); if (i % 2) ribs.push(at(q * 16.5, spineY(16.5, s) - 1.4, -s + 2, q > 0 ? 1.57 : -1.57, 3.2 + r(), 0, 0)) }
    P.forEach((l, i) => { const m = many(rockGeo(i, 1), rockMat(i), l); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; G.add(m) }); const rb = many(shape('rib0'), surface('bone'), ribs); rb.frustumCulled = false; G.add(rb)
    // what the heads had: chairs, columns, swords, logs, stones
    const steel = scanned('metal_plate_02', { tint: '#b9b6b2', metal: 1, rough: 0.7, repeat: 1, macro: 0.9 }); kit.sword.computeBoundingBox(); const sb = kit.sword.boundingBox!, sh = 1.7 / (sb.max.y - sb.min.y)
    for (const [geo, mat, n, size, flat] of [[chair8(), gold8(), 12, 1.25, 0.55], [piece('drum'), marble('stuck'), 7, 0.9, 0.5], [kit.sword, steel, 8, sh, 0.05], [rockGeo(0, 1), rockMat(0), 9, 0.55, 0.3], [shape('cart'), surface('wood'), 2, 1.1, 0.6]] as [THREE.BufferGeometry, THREE.Material, number, number, number][]) {
      const m = new THREE.InstancedMesh(geo, mat, n); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; const k = this.kinds.push({ m, flat }) - 1; G.add(m); for (let i = 0; i < n; i++) this.things.push({ k, x: 0, s: -999, v: 0, r: 0, w: 0, h: 0, on: false, size, f: i })
    }
    this.embers = new Glows(GAPS.flatMap(([c, w]) => [-7, -3.5, 0, 3.5, 7].map((x) => [x, spineY(x, c) - 1.6, -(c + w / 2)])), 7, '#ff7a26'); G.add(this.embers.pts); G.traverse((o) => { o.userData.show = o.userData.show9 = true }); G.visible = false
    const fog = mist(Array.from({ length: 16 }, (_, i) => [(i % 2 ? 1 : -1) * (24 + 30 * r()), 44 - 0.13 * (i * 15) - 8 * r(), -(i * 15 - 20), 46 + 30 * r(), 16 + 10 * r()] as [number, number, number, number, number]), '#e9b98c', 0.5); fog.userData.show = fog.userData.show9 = true; G.add(fog); G.add(around())
  }
  /** One more thing comes from behind. x: where you are. It goes past you, never through you. */
  send(s: number, x: number) { const q = this.things.filter((t) => !t.on); if (!q.length) return false; const t = q[Math.floor(this.r() * q.length)], side = this.r() < 0.5 ? -1 : 1; t.on = true; t.s = s - 11 - this.r() * 7; t.x = Math.max(-7.4, Math.min(7.4, x + side * (1.9 + this.r() * 3.6))); if (Math.abs(t.x - x) < 1.6) t.x = x - side * 2.6; t.v = 10.5 + this.r() * 5; t.r = this.r() * 6; t.w = (this.r() - 0.5) * 5; t.h = 0; return true }
  tick(dt: number, s: number) {
    const n = this.kinds.map(() => 0)
    for (const t of this.things) { if (!t.on) continue; t.s += t.v * dt; t.r += t.w * dt; const gap = GAPS.find(([c, w]) => t.s > c && t.s < c + w); const pit = inHole(t.x, t.s, 0.95); if (gap || pit) t.h -= (pit ? 9 : 1) * dt * (1 + Math.abs(t.h)); else t.h = Math.max(0, t.h); const jump = Math.abs(Math.sin(t.s * 0.55 + t.f)) * 0.35; if (t.s > s + 95 || t.h < -12) { t.on = false; continue }
      const K = this.kinds[t.k], roll = t.s * (0.5 + 0.13 * (t.f % 4)); O.position.set(t.x + 0.4 * Math.sin(t.s * 0.13 + t.f), spineY(t.x, t.s) + jump + K.flat * t.size * 0.6 + t.h, -t.s); O.rotation.set(-roll, t.r, 0.5 * Math.sin(roll)); O.scale.setScalar(t.size); O.updateMatrix(); K.m.setMatrixAt(n[t.k]++, O.matrix) }
    this.kinds.forEach((k, i) => { k.m.count = n[i]; k.m.instanceMatrix.needsUpdate = true })
  }
}

// ---------------------------------------------------------------- the rings
/** In its chest. One ring for every time. The last ones, next to the door, are fresh: that was today. */
export const RINGS = { n: 32, d: 1.32, z: -2.15, x: -0.4, y: 1.42, R: 2.5 }
export const ringZ = (i: number) => RINGS.z - (RINGS.n - 1 - i) * RINGS.d
export class Rings {
  g = new THREE.Group(); readonly ring: THREE.Mesh[] = []; private seam: THREE.Mesh[] = []; readonly glow = { value: 1 }; private t: number[] = []
  constructor(fresh: number) {
    const r = seeded(12), wood = () => new THREE.MeshStandardMaterial({ map: tex('brown_planks_09_d', true), normalMap: tex('brown_planks_09_n') }), rock = () => new THREE.MeshStandardMaterial({ map: tex('worn_rock_natural_01_d', true), normalMap: tex('worn_rock_natural_01_n') }), old = own(rock(), { tint: '#8f8574', sat: 0.2, val: 0.85, dirt: 0.95, dirtCol: '#17110c', wear: 0.4, wearCol: '#b0a690', frost: 0.2, snow: 0.05, normal: 1.7, rough: 0.9, rim: 0.35 }), today = own(rock(), { tint: '#e6dac2', sat: 0.25, val: 1.75, dirt: 0.25, dirtCol: '#6a4a34', wear: 0.5, wearCol: '#fff4dc', frost: 0, snow: 0, normal: 1.3, rough: 0.6, rim: 0.4 })
    for (let i = 0; i < RINGS.n; i++) {
      const N = 56, prof = [[0.02, 0.62], [0.05, 0.22], [0.22, 0.05], [0.5, 0], [0.8, 0.04], [0.96, 0.24], [0.99, 0.62]], p: number[] = [], u: number[] = [], ix: number[] = [], ph = r() * 6, sq = 0.05 + 0.05 * r()
      for (let j = 0; j <= N; j++) { const a = (j / N) * Math.PI * 2, w = 1 + sq * Math.sin(a * 2 + ph) + 0.025 * Math.sin(a * 5 + ph * 2) + 0.012 * Math.sin(a * 11 + ph); prof.forEach(([z, o], q) => { const R = (RINGS.R + o) * w; p.push(Math.sin(a) * R, Math.cos(a) * R, -z * RINGS.d); u.push((j / N) * 7 + i * 0.37, q * 0.10 + i * 0.23) }) }
      const M = prof.length; for (let j = 0; j < N; j++) for (let q = 0; q < M - 1; q++) { const b = j * M + q, d = b + M; ix.push(b, d, b + 1, b + 1, d, d + 1) }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); g.computeVertexNormals(); const now = i >= RINGS.n - fresh, m = new THREE.Mesh(plain(g, 170, 128, 0), now ? today : old); (m.material as THREE.Material).side = THREE.DoubleSide; m.position.set(RINGS.x, RINGS.y, ringZ(i) + RINGS.d); m.receiveShadow = true; m.userData.moves = true; this.ring.push(m); this.g.add(m); this.t.push(-1); if (!now) { const s = new THREE.Mesh(new THREE.TorusGeometry(RINGS.R + 0.5, 0.09, 4, 40), new THREE.MeshBasicMaterial({ color: '#120503' })); m.add(s) }
      if (now) { const s = new THREE.Mesh(new THREE.TorusGeometry(RINGS.R + 0.36, 0.05, 5, 60), new THREE.MeshBasicMaterial({ color: new THREE.Color('#d8340c').multiplyScalar(1.4) })); s.position.set(0, 0, 0.0); m.add(s); this.seam.push(s) }
    }
    // the way: old boards, laid one after the other
    const f = new THREE.PlaneGeometry(2.5, RINGS.n * RINGS.d + 5, 6, 80).rotateX(-Math.PI / 2), P = f.attributes.position, U = f.attributes.uv; for (let i = 0; i < P.count; i++) { P.setY(i, 0.012 * Math.sin(P.getZ(i) * 5 + P.getX(i) * 3)); U.setXY(i, P.getZ(i) * 0.42, P.getX(i) * 0.42) } const b = new THREE.Mesh(plain(f, 180, 128, 0), own(wood(), { tint: '#7a6d60', sat: 0.25, val: 0.6, dirt: 0.8, wear: 0.4, frost: 0.1, snow: 0.15, normal: 1.3, rough: 0.9 })); b.position.set(RINGS.x, -0.17, -1.95 - (RINGS.n * RINGS.d + 5) / 2); b.receiveShadow = true; b.userData.moves = true; this.g.add(b); this.boards = b
    this.g.traverse((o) => { o.userData.show = o.userData.show9 = true }); this.g.visible = false
  }
  boards: THREE.Mesh
  /** They come off, one after the other, the furthest first. */
  open(i: number) { if (this.t[i] < 0) this.t[i] = 0 }
  tick(dt: number, time: number) { this.seam.forEach((s, i) => (s.material as THREE.MeshBasicMaterial).color.set('#d8340c').multiplyScalar(1.2 + 0.5 * Math.sin(time * 1.6 + i * 1.3))); this.t.forEach((t, i) => { if (t < 0) return; const k = (this.t[i] = t + dt), m = this.ring[i]; m.scale.setScalar(1 + 0.9 * smooth(0, 1.4, k)); m.position.y = RINGS.y + 0.6 * k + 1.8 * k * k; m.rotation.z = 0.25 * k * (i % 2 ? 1 : -1); m.visible = k < 2.6 }) }
}
