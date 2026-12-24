import * as THREE from 'three'
import { air, flame, rand, seeded, smooth, tex, type World } from './engine.js'
import { own, plain } from './own.js'
import { Neck } from './neck.js'
import { LIGHT } from './dragon.js'
import { shape, surface } from './things.js'
import { dish } from './glut.js'
import { Figure } from './figure.js'
import { GORGE, LAKE } from './home.js'

// Five small things beside the way. Nobody sends you there, and nothing in the game needs them. Each of them is one thought about the same two words.
const V = THREE.Vector3
export type Small = 'marks' | 'scale' | 'man' | 'hole' | 'table'
/** Where you stand to look, and how near you have to be. */
export const SMALL: Record<Small, { x: number; z: number; r: number; say: string }> = {
  marks: { x: 0.75, z: -1.9, r: 1.9, say: 'look at the door' }, scale: { x: -17, z: -43, r: 3.6, say: 'look' },
  man: { x: GORGE.x + GORGE.ux * 45.5 + GORGE.uz * 3.4, z: GORGE.z + GORGE.uz * 45.5 - GORGE.ux * 3.4, r: 3.4, say: 'talk to him' },
  hole: { x: LAKE.x + LAKE.ux * 43 + LAKE.uz * 11, z: LAKE.z + LAKE.uz * 43 - LAKE.ux * 11, r: 3.4, say: 'look down' }, table: { x: -121, z: -66, r: 3.6, say: 'look' } }
const O = new THREE.Object3D(); O.rotation.order = 'YXZ'

/** Letters made of straight cuts, as a knife makes them: how wide, and the cuts. */
const KNIFE: Record<string, [number, number[][]]> = {
  N: [0.92, [[0.02, 1, 0, 0.02], [0, 0.02, 0.68, 0.98], [0.68, 1, 0.7, 0]]], e: [0.78, [[0.08, 0.72, 0.58, 0.66], [0.58, 0.66, 0.48, 0.44, 0.2, 0.42, 0.05, 0.66, 0.14, 0.94, 0.4, 1, 0.6, 0.9]]], r: [0.6, [[0.04, 0.42, 0.07, 1], [0.07, 0.62, 0.24, 0.44, 0.46, 0.43]]], i: [0.34, [[0.1, 0.45, 0.12, 1], [0.07, 0.2, 0.14, 0.27]]],
  F: [0.8, [[0.05, 0, 0.08, 1], [0.03, 0.03, 0.66, 0], [0.06, 0.5, 0.5, 0.45]]], v: [0.68, [[0, 0.42, 0.27, 1], [0.27, 1, 0.55, 0.4]]], m: [0.98, [[0.02, 0.42, 0.05, 1], [0.05, 0.58, 0.22, 0.43, 0.36, 0.56, 0.38, 1], [0.38, 0.58, 0.56, 0.42, 0.72, 0.56, 0.73, 1]]], n: [0.7, [[0.02, 0.42, 0.05, 1], [0.05, 0.58, 0.27, 0.42, 0.46, 0.56, 0.48, 1]]], u: [0.7, [[0.02, 0.42, 0.05, 0.86, 0.22, 1, 0.42, 0.86], [0.43, 0.42, 0.47, 1]]], t: [0.56, [[0.2, 0.1, 0.22, 0.86, 0.4, 1], [0.02, 0.42, 0.44, 0.39]]], s: [0.6, [[0.45, 0.47, 0.16, 0.42, 0.07, 0.58, 0.4, 0.74, 0.43, 0.92, 0.04, 0.99]]],
  4: [0.8, [[0.44, 0, 0.02, 0.66, 0.66, 0.62], [0.46, 0.32, 0.48, 1]]], 5: [0.78, [[0.6, 0, 0.12, 0.04, 0.08, 0.46, 0.44, 0.43, 0.6, 0.68, 0.4, 0.97, 0.04, 0.92]]], 6: [0.76, [[0.5, 0, 0.14, 0.48, 0.07, 0.82, 0.3, 1, 0.55, 0.84, 0.46, 0.6, 0.1, 0.66]]], 7: [0.76, [[0.02, 0.05, 0.62, 0, 0.22, 1]]] }
/** Lines and words, cut into something by hand. The cut is dark, and its lower edge catches the light. */
function cut(w: number, h: number, draw: (line: (x0: number, y0: number, x1: number, y1: number, k?: number) => void, word: (t: string, x: number, y: number, size: number, turn?: number) => void) => void, col: string, seed: number) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d')!, r = seeded(seed), pass = (dx: number, dy: number, style: string, k0: number) => {
    const q = seeded(seed + 1); g.strokeStyle = g.fillStyle = style; g.lineCap = 'round'
    draw((x0, y0, x1, y1, k = 5) => { const n = 9; for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1.15) / n; g.lineWidth = k * k0 * (0.55 + 0.7 * q()); g.beginPath(); g.moveTo(x0 + (x1 - x0) * a + dx + (q() - 0.5) * 2, y0 + (y1 - y0) * a + dy + (q() - 0.5) * 2.4); g.lineTo(x0 + (x1 - x0) * b + dx + (q() - 0.5) * 2, y0 + (y1 - y0) * b + dy + (q() - 0.5) * 2.4); g.stroke() } },
      (t, x, y, size, turn = 0) => { g.save(); g.translate(x + dx, y + dy); g.rotate(turn); let at = 0; for (const ch of t) { const [wide, lines] = KNIFE[ch], up = (q() - 0.5) * size * 0.09, lean = (q() - 0.5) * 0.12; for (const l of lines) { g.beginPath(); for (let i = 0; i < l.length; i += 2) { const py = l[i + 1] - 0.5, px = at + (l[i] - py * lean) * size + (q() - 0.5) * size * 0.022, yy = py * size + up + (q() - 0.5) * size * 0.022; if (i) g.lineTo(px, yy); else g.moveTo(px, yy) } g.lineWidth = size * (0.098 + 0.045 * q()) * k0; g.stroke() } at += wide * size } g.restore() }) }
  pass(1.6, 2.2, col, 1); pass(0, 0, 'rgba(14,8,5,.95)', 0.86); g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 260; i++) { g.globalAlpha = 0.35 * r(); g.beginPath(); g.arc(r() * w, r() * h, 1 + r() * 3.5, 0, 7); g.fill() }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return new THREE.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })
}
/** A lump of snow that something has stood in for a long time. */
function heap(R: number, h: number, seed: number) {
  const g = new THREE.SphereGeometry(1, 36, 14, 0, Math.PI * 2, 0, Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(x, z), k = 1 + 0.10 * Math.sin(a * 3 + seed) + 0.06 * Math.sin(a * 7 + seed * 2), f = Math.hypot(x, z); p.setXYZ(i, x * R * k, (y * (0.72 + 0.28 * (1 - f)) + 0.05 * Math.sin(x * 9 + seed) * (1 - f)) * h - 0.04, z * R * k) } g.computeVertexNormals(); return plain(g, 235)
}
const drift = () => (white ??= own(null, { tint: '#dfe6ee', sat: 0.6, val: 1.0, dirt: 0.1, wear: 0, frost: 0.3, snow: 1, rough: 0.92 })); let white: THREE.MeshStandardMaterial | null = null


/** What lies under all of it, seen from far above. A small scene of its own. */
export class Deep {
  scene = new THREE.Scene(); private necks: { n: Neck; a: number; len: number; light: THREE.Mesh; to: number; k: number; /** how much it winds, and to which side */ bend: number }[] = []; private tail: Neck; private t = 0; private body: THREE.Mesh; /** 0 dark, 1 you see it */ lit = 0; to = 0; private key = new THREE.DirectionalLight('#8fe0dc', 0); private rim = new THREE.DirectionalLight('#5aa0bc', 0); private home: THREE.Mesh; private ice: THREE.ShaderMaterial; private was: [THREE.Color, THREE.Color, THREE.Vector4] | null = null
  constructor(private w: World, down: (n: string) => boolean) {
    const s = this.scene, r = seeded(12), look = { sat: 0.45, val: 1.0, tint: '#9fc4c4', dirt: 0.45, dirtCol: '#02161a', wear: 0.7, wearCol: '#c9e6e0', frost: 0, snow: 0, normal: 2.0, rim: 1.2, roughMul: 0.75 }
    // one body, long and heavy, with a ridge of bones along its back
    const g = new THREE.SphereGeometry(1, 80, 80).rotateX(Math.PI / 2), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), side = Math.abs(x), wide = 7.4 * (1 - 0.42 * smooth(-0.1, 1, z)) * (1 + 0.16 * smooth(-0.35, -0.75, z)) * (1 + 0.025 * Math.sin(z * 26) * side), ridge = Math.max(0, 1 - side * 7) * Math.max(0, y) * (1.1 + 0.7 * Math.sin(z * 44)); p.setXYZ(i, x * wide, y * 4.6 + ridge, z * 17); uv.setXY(i, uv.getX(i) * 13, uv.getY(i) * 11) } g.computeVertexNormals(); plain(g, 210)
    const tx = (n: string, c = false) => { const t = tex(n, c).clone(); t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping; t.needsUpdate = true; return t }; this.body = new THREE.Mesh(g, own(new THREE.MeshStandardMaterial({ map: tx('scales_d', true), normalMap: tx('scales_n') }), look)); s.add(this.body)
    // seven necks go out from one pair of shoulders. Where a head still has its light, you see it
    const NAMES = ['Lust', 'Envy', 'Pride', 'Sloth', 'Wrath', 'Greed', 'Gluttony'] as const
    NAMES.forEach((n, i) => { const a = (i - 3) * 0.47 + (i === 3 ? 0 : 0.05 * Math.sign(i - 3)), len = [31, 35, 39, 30, 38, 33, 30][i], q = new Neck({ r0: 3.1, r1: 1.25, rings: 64, round: 20, long: len, seed: 20 + i, ruff: 0.9, wild: 0.5, look: { ...look, val: 3.6, dirt: 0.25 } }); s.add(q.mesh); const l = flame(7.5, down(n) ? 0 : 3.4, LIGHT[n]); s.add(l); this.necks.push({ n: q, a, len, light: l, to: down(n) ? 0 : 1, k: r() * 6, bend: [7, -9, 5.5, -7.5, 9, -6, 8][i] }) })
    this.tail = new Neck({ r0: 3.3, r1: 0.25, rings: 90, round: 18, long: 58, seed: 44, ruff: 0, wild: 0.4, look: { ...look, val: 3.0, dirt: 0.25 } }); s.add(this.tail.mesh)
    this.home = flame(2.6, 9, '#ffb45a'); this.home.position.set(1.5, 13, -7); s.add(this.home); s.add(this.key, this.key.target, this.rim, this.rim.target); this.key.position.set(-60, 9, -34); this.rim.position.set(60, 7, 26)
    // the edge of the hole you look through
    this.ice = new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { ...air, asp: { value: 1 } }, vertexShader: 'varying vec2 vU; void main(){ vU=position.xy; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'uniform sampler2D tNoise; uniform float asp,time; varying vec2 vU; void main(){ vec2 q=vU*vec2(asp,1.); float a=atan(q.y,q.x), d=length(q); float e=1.06+.16*(texture2D(tNoise,vec2(a*.35,.2)).r-.5)+.10*(texture2D(tNoise,vec2(a*1.3,.7)).g-.5)+.04*(texture2D(tNoise,vec2(a*4.,.4)).r-.5); float k=smoothstep(e-.012,e+.012,d), lip=smoothstep(e+.16,e,d)*k; float n=texture2D(tNoise,q*.9).r*texture2D(tNoise,q*2.7).g; vec3 c=mix(vec3(.004,.012,.018),vec3(.16,.30,.36)*(.35+1.6*n),lip); gl_FragColor=vec4(c,max(k,smoothstep(.45,1.1,d)*.55)); }' })
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.ice); m.frustumCulled = false; m.renderOrder = 50; s.add(m); this.tick(0)
  }
  /** The camera, from the hole down. */
  readonly from = new V(0, 50, 30); readonly at = new V(0, 0, -3); readonly far = new V(0, 74, 44); readonly farAt = new V(0, 0, -7)
  open(on: boolean) { const f = [air.fCol.value as THREE.Color, air.fSun.value as THREE.Color] as const, P = air.fP.value as THREE.Vector4; if (on) { this.was = [f[0].clone(), f[1].clone(), P.clone()]; f[0].set('#02141a'); f[1].set('#062a30'); P.set(0.006, 0.0001, 0, P.w); this.scene.environment = this.w.scene.environment; this.scene.environmentIntensity = 0.12; this.w.stage = this.scene } else { if (this.was) { f[0].copy(this.was[0]); f[1].copy(this.was[1]); P.copy(this.was[2]) } this.w.stage = null } }
  tick(dt: number) {
    this.t += dt; const t = this.t; this.lit += (this.to - this.lit) * (1 - Math.exp(-0.75 * dt)); const L = this.lit; this.key.intensity = 9 * L; this.rim.intensity = 6.5 * L; this.ice.uniforms.asp.value = this.w.cam.aspect
    this.body.scale.set(1 + 0.014 * Math.sin(t * 0.8), 1 + 0.03 * Math.sin(t * 0.8), 1)
    for (const q of this.necks) { const s = Math.sin(q.a), c = -Math.cos(q.a), sway = 1.8 * Math.sin(t * 0.32 + q.k), h = 5 + 3 * Math.sin(q.k), P = q.n.p; P[0].set(s * 4.2, 0.5, -10.5 + c * 2.5); P[1].set(s * 12 - c * (q.bend + sway * 0.5), 2.5, -11 + c * 10 + s * q.bend); P[2].set(s * (q.len * 0.74) + c * (q.bend * 1.25 + sway), h * 0.7, -9 + c * q.len * 0.66 - s * q.bend * 1.25); P[3].set(s * q.len - c * sway * 0.8, h, -8 + c * q.len * 0.92); q.light.position.copy(P[3]).add(new V(0, 1.6, 0)); q.light.visible = q.to > 0 && L > 0.02; (q.light.material as THREE.ShaderMaterial).uniforms.p.value = 3.4 * Math.min(1, L * 1.3) * (0.85 + 0.15 * Math.sin(t * 2 + q.k)) }
    const T = this.tail.p, w = Math.sin(t * 0.27); T[0].set(0, 0, 7.5); T[1].set(1.5 + w * 2, 0, 28); T[2].set(25 + w * 3, 0, 40); T[3].set(27 + w * 2, 0, 14)
  }
}

/** All five of them, as they stand in the valley. */
export class Smalls {
  g = new THREE.Group(); man!: Figure; private fires: { o: THREE.Mesh; l: THREE.PointLight; p: number; k: number }[] = []; private water: THREE.ShaderMaterial
  readonly look: Record<Small, { from: THREE.Vector3; at: THREE.Vector3; to: THREE.Vector3; toAt: THREE.Vector3; /** where you stand meanwhile, so that you are never in the way */ me: [number, number] }>
  private constructor(private y: (x: number, z: number) => number) {
    const G = this.g, Y = y, put = (m: THREE.Mesh, cast = true) => { m.castShadow = cast; m.receiveShadow = true; G.add(m); return m }
    // 1. the door. How tall she was, one line for every year, and then no more lines
    { const D = new V(0.596, 0, -0.803), N = new V(-0.803, 0, -0.596), c = new V(1.02, 0, -0.54).addScaledVector(D, 1.05).addScaledVector(N, 0.085); const m = cut(512, 1024, (line, word) => { for (const [i, h] of [0.70, 0.80, 0.895, 0.98].entries()) { const y = 1024 - ((h - 0.34) / 1.12) * 1024; line(70, y, 268, y - 3, 10); word(String(4 + i), 300, y - 2, 66, -0.05) } word('Neri', 96, 1024 - ((1.10 - 0.34) / 1.12) * 1024, 96, -0.06) }, 'rgba(206,176,134,.85)', 5), q = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 1.12), m); q.position.set(c.x, 0.9, c.z); q.lookAt(c.x + N.x, 0.9, c.z + N.z); q.receiveShadow = true; G.add(q)
      this.look = { marks: { from: c.clone().addScaledVector(N, 1.9).add(new V(-0.15, 1.12, -0.35)), at: c.clone().setY(0.92), to: c.clone().addScaledVector(N, 1.45).add(new V(-0.1, 1.3, -0.25)), toAt: c.clone().setY(1.12), me: [c.x + N.x * 0.75 + D.x * 1.05, c.z + N.z * 0.75 + D.z * 1.05] } } as never }
    // 2. a scale as tall as you. Somebody has cut two words into it
    { const { x, z } = SMALL.scale, a = 0.42, k = 1.42; O.position.set(x - 1.1, Y(x - 1.1, z - 1.5) - 0.34, z - 1.5); O.rotation.set(-0.16, a, 0.05); O.scale.setScalar(k); O.updateMatrix(); const m = put(new THREE.Mesh(shape('plate1'), surface('plate'))); m.applyMatrix4(O.matrix)
      const hp = put(new THREE.Mesh(heap(1.25, 0.42, 3), drift()), false); hp.position.set(x - 1.1, Y(x - 1.1, z - 1.5) - 0.06, z - 1.5); this.plate = m
      const at = new V(x - 1.1, Y(x - 1.1, z - 1.5) + 1.25, z - 1.5), f = new V(Math.sin(a), 0, Math.cos(a)); this.look.scale = { from: at.clone().addScaledVector(f, 3.4).add(new V(1.2, 0.1, 0)), at, to: at.clone().addScaledVector(f, 2.2).add(new V(0.35, 0.25, 0)), toAt: at.clone().add(new V(0, 0.1, 0)), me: [at.x - f.z * 1.25 + f.x * 0.55, at.z + f.x * 1.25 + f.z * 0.55] } }
    // 3. he stands beside his cart, and the snow has come up to his knees
    { const { x, z } = SMALL.man, mx = x + GORGE.uz * 2.2, mz = z - GORGE.ux * 2.2; for (const [dx, dz, R, h, s] of [[0, 0, 0.72, 0.5, 1], [0.55, 0.3, 0.6, 0.3, 4], [-0.5, 0.35, 0.55, 0.26, 7]]) { const q = put(new THREE.Mesh(heap(R, h, s), drift()), false); q.position.set(mx + dx, Y(mx + dx, mz + dz) - 0.03, mz + dz) }
      this.stand = [mx, mz, Math.atan2(x - mx, z - mz)]; const at = new V(mx, Y(mx, mz) + 1.35, mz), f = new V(x - mx, 0, z - mz).normalize(), sd = new V(f.z, 0, -f.x); this.look.man = { from: at.clone().addScaledVector(f, 2.7).addScaledVector(sd, 0.9).add(new V(0, 0.15, 0)), at: at.clone().add(new V(0, -0.1, 0)), to: at.clone().addScaledVector(f, 2.1).addScaledVector(sd, 0.6).add(new V(0, 0.2, 0)), toAt: at.clone().add(new V(0, 0.05, 0)), me: [mx + f.x * 2.6 - sd.x * 2.1, mz + f.z * 2.6 - sd.z * 2.1] } }
    // 4. a round hole in the ice. Something green shines out of it
    { const { x, z } = SMALL.hole, hx = x - 1.6, hz = z - 1.4, y0 = Y(hx, hz), n = 56, P: number[] = [], ix: number[] = [], rows = [[1.02, -0.5], [1.05, -0.05], [1.16, 0.17], [1.42, 0.22], [1.8, 0.10], [2.5, -0.12]]; for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2, w = 1 + 0.07 * Math.sin(a * 3 + 1) + 0.045 * Math.sin(a * 7) + 0.02 * Math.sin(a * 17); for (const [k, h] of rows) { const px = hx + Math.sin(a) * k * w, pz = hz + Math.cos(a) * k * w; P.push(px, (k > 1.3 ? Y(px, pz) : y0) + h * (0.75 + 0.35 * Math.sin(a * 5 + 2)), pz) } } const R = rows.length; for (let i = 0; i < n; i++) for (let j = 0; j < R - 1; j++) { const b = i * R + j, d = b + R; ix.push(b, d, b + 1, d, d + 1, b + 1) }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((P.length / 3) * 2), 2)); g.setIndex(ix); g.computeVertexNormals(); const lip = put(new THREE.Mesh(plain(g, 240), drift()), false); (lip.material as THREE.Material).side = THREE.DoubleSide
      this.water = new THREE.ShaderMaterial({ uniforms: { ...air, k: { value: 1 } }, vertexShader: 'varying vec2 vU; varying vec3 vP; void main(){ vU=uv*2.-1.; vec4 p=modelMatrix*vec4(position,1.); vP=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }', fragmentShader: 'uniform sampler2D tNoise; uniform float time,k; varying vec2 vU; varying vec3 vP; void main(){ vec3 v=normalize(vP-cameraPosition); vec2 q=vU+v.xz*.9; float n=texture2D(tNoise,vP.xz*.21+time*.011).r*.6+texture2D(tNoise,vP.xz*.55-time*.017).g*.5; float g=exp(-dot(q,q)*1.7); vec3 c=vec3(.003,.012,.016)+vec3(.05,.42,.38)*g*(.55+.9*n)*k*(.8+.2*sin(time*.9)); float f=pow(1.-abs(v.y),4.); c+=vec3(.10,.15,.22)*f*(.5+n); gl_FragColor=vec4(c,1.); }' })
      const wm = new THREE.Mesh(new THREE.CircleGeometry(1.25, 40).rotateX(-Math.PI / 2), this.water); wm.position.set(hx, y0 - 0.2, hz); G.add(wm); const l = new THREE.PointLight('#4fe0c8', 5, 7, 1.6); l.position.set(hx, y0 + 0.5, hz); G.add(l)
      const at = new V(hx, y0, hz); this.look.hole = { from: at.clone().add(new V(2.7, 2.4, 2.5)), at, to: at.clone().add(new V(0.35, 1.7, 0.4)), toAt: at.clone().add(new V(0, -0.6, 0)), me: [hx - 2.3, hz + 0.6] } }
    // 5. a table for two, out in the snow. One plate is empty, the other one is still full
    { const { x, z } = SMALL.table, tx = x - 1.2, tz = z - 1.6, y0 = Y(tx, tz), a = 0.5, M = new THREE.Matrix4(), base = new THREE.Matrix4().compose(new V(tx, y0 - 0.11, tz), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.02, a, -0.025)), new V(1, 1, 1)), lay = (n: string, px: number, py: number, pz: number, s: number, ry = 0, rx = 0, rz = 0, kind: 'wood' | 'food' = 'wood') => { O.position.set(px, py, pz); O.rotation.set(rx, ry, rz); O.scale.setScalar(s); O.updateMatrix(); const m = put(new THREE.Mesh(dish.geometry(n), dish.cold(kind))); m.applyMatrix4(M.multiplyMatrices(base, O.matrix)); return m }
      lay('home', 0, 0, 0, 1); lay('chair', -1.18, 0, 0.04, 0.60, Math.PI / 2 + 0.12); lay('chair', 1.12, 0, -0.06, 0.48, -Math.PI / 2 - 0.2); lay('plate', -0.46, 0.745, 0, 1.25); lay('plate', 0.46, 0.745, 0.02, 1.05); lay('bun', -0.49, 0.775, -0.02, 1.2, 0.5, 0, 0, 'food'); lay('pear', -0.40, 0.775, 0.05, 1.1, 1.2, 0, 0, 'food'); lay('bowl', -0.1, 0.745, -0.17, 1.5); lay('goblet', -0.5, 0.745, -0.25, 0.62); lay('goblet', 0.34, 0.745, -0.24, 0.5, 1); const cd = lay('candle', 0.08, 0.745, 0.1, 1.0); void cd
      for (const [px, pz, R, h, s] of [[-0.70, -0.32, 0.20, 0.10, 2], [-0.70, 0.32, 0.17, 0.08, 3], [0.70, -0.32, 0.18, 0.09, 4], [0.70, 0.32, 0.22, 0.11, 5], [-1.36, 0.22, 0.20, 0.10, 6], [-1.36, -0.16, 0.17, 0.08, 7], [-0.98, 0.24, 0.15, 0.07, 8], [1.26, 0.12, 0.18, 0.09, 9], [1.24, -0.24, 0.15, 0.07, 10]]) { const q = put(new THREE.Mesh(heap(R, h, s), drift()), false), v = new V(px, 0, pz).applyMatrix4(base); q.position.set(v.x, Y(v.x, v.z) - 0.01, v.z) }
      const f = flame(0.26, 5, '#ffb050'); f.position.copy(new V(0.08, 1.02, 0.1).applyMatrix4(base)); const l = new THREE.PointLight('#ffb866', 2.6, 8, 1.6); l.position.copy(f.position).add(new V(0, 0.22, 0)); G.add(f, l); this.fires.push({ o: f, l, p: 2.6, k: rand(0, 6) })
      const at = new V(tx, y0 + 0.75, tz), n = new V(Math.sin(a), 0, Math.cos(a)); this.look.table = { from: at.clone().addScaledVector(n, 3.1).add(new V(0.4, 0.75, 0)), at, to: at.clone().addScaledVector(n, 2.1).add(new V(0.15, 0.62, 0)), toAt: at.clone().add(new V(0.12, 0.05, 0)), me: [tx - Math.cos(a) * 2.15 + n.x * 0.15, tz + Math.sin(a) * 2.15 + n.z * 0.15] } }
  }
  private stand: [number, number, number] = [0, 0, 0]; private plate!: THREE.Mesh
  /** The words on the scale lie on its own shape, so they follow it. */
  private words() {
    const src = this.plate.geometry, bb = src.boundingBox ?? (src.computeBoundingBox(), src.boundingBox!), g = src.clone(), p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2), ix = src.index ? Array.from(src.index.array) : Array.from({ length: p.count }, (_, i) => i), out: number[] = [], w = 0.62, y0 = 0.62, h = 1.0
    for (let i = 0; i < p.count; i++) { uv[i * 2] = p.getX(i) / w + 0.5; uv[i * 2 + 1] = (p.getY(i) - y0) / h } for (let i = 0; i < ix.length; i += 3) { const t = [ix[i], ix[i + 1], ix[i + 2]]; if (t.every((v) => n.getZ(v) > 0.25) && t.some((v) => uv[v * 2 + 1] > 0 && uv[v * 2 + 1] < 1)) out.push(...t) } void bb
    for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + n.getX(i) * 0.004, p.getY(i) + n.getY(i) * 0.004, p.getZ(i) + n.getZ(i) * 0.004); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(out)
    const m = cut(640, 1024, (line, word) => { word('Five', 116, 270, 172, -0.05); word('minutes', 98, 462, 106, -0.03); for (let i = 0; i < 13; i++) { const row = Math.floor(i / 5), k = i % 5, x = 130 + row * 150, y = 640 + (row % 2) * 24; if (k < 4) line(x + k * 26, y, x + k * 26 + 6, y + 108, 8); else line(x - 18, y + 82, x + 104, y + 22, 8) } }, 'rgba(196,206,204,.9)', 9); const t = m.map!; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping
    const q = new THREE.Mesh(g, m); q.position.copy(this.plate.position); q.quaternion.copy(this.plate.quaternion); q.scale.copy(this.plate.scale); q.receiveShadow = true; this.g.add(q)
  }
  static async make(w: World, y: (x: number, z: number) => number) { const s = new Smalls(y); w.scene.add(s.g); s.words(); const [mx, mz, a] = s.stand; s.man = await new Figure({ who: 'you', cloak: '#54504a', lamp: 'lit' }).build(); s.man.add(w.scene); s.man.place(mx, y(mx, mz) - 0.1, mz, a); s.man.floor = s.man.ground = y(mx, mz) - 0.1; s.man.bow = 0.22; s.man.lamp = 0.55; s.man.hold = 0.35; return s }
  tick(dt: number, time: number, x: number, z: number) {
    for (const f of this.fires) { const k = 0.88 + 0.12 * Math.sin(time * 7 + f.k) * Math.sin(time * 3.1 + f.k); f.l.intensity = f.p * k } const d = Math.hypot(this.man.pos.x - x, this.man.pos.z - z), on = d < 60; this.man.root.visible = this.man.world.visible = on; if (on) this.man.update(dt, time)
  }
}

