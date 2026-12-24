import * as THREE from 'three'
import { snowfield } from './snow.js'
import { bend, Neck } from './neck.js'
import { Eye } from './eye.js'
import { Forest } from './trees.js'
import { own, plain, type Own } from './own.js'
import { lay, type Spot } from './things.js'
import { church, NOSE, over, sleeper, solid, Steam } from './giant.js'
import { air, at, clamp, damp, FOG, many, model, see, seeded, smooth, tex, view, weather } from './engine.js'

// The Sevenfold is one creature. From far away six of its heads stand on the horizon and sway.
// The seventh is the hill behind the house.
const V = THREE.Vector3
export type Head = 'Greed' | 'Wrath' | 'Envy' | 'Pride' | 'Gluttony' | 'Lust'
/** The colour of the piece of sun in each throat. */
export const LIGHT: Record<Head | 'Sloth', string> = { Sloth: '#cfe2ff', Greed: '#ffb03c', Wrath: '#ff3a26', Envy: '#5fe07a', Pride: '#b57cff', Gluttony: '#ff9a6a', Lust: '#ff5aa8' }

/** One of the six other heads, far away: the real model with about 3,000 triangles, half in the mist. */
let six: Record<string, THREE.Mesh> | null = null
export async function loadHeads() { if (six) return; const o: Record<string, THREE.Mesh> = {}; (await model('heads')).scene.traverse((m) => { if ((m as THREE.Mesh).isMesh) o[m.name] = m as THREE.Mesh }); six = o }
const NECK: [string, number, number] = ['#8f8a80', 0.95, 0]
/** turned away from you by this much, how far it sways, and its surface */
const LOOK: Record<Head, { turn: number; sway: number; o: Own; wide?: number; heart?: number; at?: [number, number, number] }> = {
  Greed: { turn: -1.0, sway: 1, at: [0, 0.725, 0.0], wide: 0.06, o: { sat: 0.95, val: 0.85, tint: '#d6b48e', dirt: 0.8, frost: 0.05, snow: 0.45, slip: 0, regs: [['#ffffff', 1, 0], NECK] } }, Wrath: { turn: -0.6, sway: 1, at: [0, 0.725, 0.0], wide: 0.055, o: { sat: 0.55, val: 1.15, tint: '#d8d2c6', dirt: 0.85, regs: [['#ffffff', 1, 0], NECK] } }, Envy: { turn: 0.75, sway: 1, o: { sat: 0.7, val: 1.3, tint: '#a9c4c0', dirt: 0.6, roughMul: 0.6, regs: [['#ffffff', 1, 0], ['#5f7478', 0.6, 0]] } },
  Pride: { turn: -0.8, sway: 0.8, o: { val: 1.15, tint: '#e4e2dc', dirt: 0.7, gold: 0, regs: [['#ffffff', 1, 0]] } }, Gluttony: { turn: 0.7, sway: 0.4, o: { sat: 0.55, val: 0.9, tint: '#cbb3a8', dirt: 0.7, regs: [['#ffffff', 0.7, 0]] } }, Lust: { turn: 0.5, sway: 0.3, heart: 0.15, at: [0, 0.6, 0.3], wide: 0.09, o: { val: 0.5, tint: '#9a93a8', dirt: 0.5, roughMul: 1.2, normal: 0.6, regs: [['#ffffff', 1, 0]] } } }
/** From far away she wears the same red gown as on her stage. */
const GOWN = '{ float y=vL7.y-.5, ax=abs(vL7.x), tor=.056+.016*smoothstep(.19,.25,y)+.03*smoothstep(.150,.128,y); float g=smoothstep(.004,-.004,ax-tor)*smoothstep(-.12,-.09,y)*smoothstep(.004,-.004,y-(.288+.16*ax))*step(-.10,vL7.z); outgoingLight=mix(outgoingLight,outgoingLight*vec3(1.35,.16,.19)+vec3(.012,0.,.001),g); }'
export class Far {
  g = new THREE.Group(); up = 0; to = 0; lit = 0; burn = 0; speed = 0.7; readonly throat = new V(); readonly m: THREE.Mesh; private th: THREE.Vector3; private halo: THREE.Mesh; private t = 0; private ph: number
  /** the way it moves and burns, for the shader */ readonly u = { sw: { value: 0 }, nod: { value: 0 }, thW: { value: new V() }, thR: { value: 1 }, lit: { value: 0 }, col: { value: new THREE.Color() }, far: { value: 0.52 }, footY: { value: 0 }, tall: { value: 1 }, heart: { value: 1 } }
  constructor(public name: Head, public x: number, public z: number, private y0: number, readonly h: number) {
    const src = six![name], L = LOOK[name], m = own(src.material as THREE.MeshStandardMaterial, { frost: 0.3, snow: 1, slip: -0.13, wear: 0, rim: 2.6, normal: 2.1, /* the snow has blown up the neck */ ...(name === 'Gluttony' || name === 'Lust' || name === 'Greed' ? {} : { low: h * 0.2, ground: { value: y0 + 3 } }), ...L.o }), was = m.onBeforeCompile, key = m.customProgramCacheKey.call(m), u = this.u; this.ph = (x * 7.3 + z * 3.1) % 6.28; u.col.value.set('#ff9226').lerp(new THREE.Color(LIGHT[name]), 0.16); u.thR.value = h * (L.wide ?? 0.045); u.tall.value = h; u.heart.value = L.heart ?? 1
    m.onBeforeCompile = (sh, r) => { was.call(m, sh, r); Object.assign(sh.uniforms, u); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float sw,nod; varying vec3 vL7;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vL7=position; { float t=clamp(position.y,0.,1.); transformed.x+=sw*t*t; transformed.z+=nod*t*t; }')
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vL7; uniform vec3 thW,col; uniform float thR,lit,far,footY,tall,heart;').replace('#include <opaque_fragment>', `${name === 'Lust' ? GOWN : ''} { vec3 to=thW-vWP; float d=length(to)/thR; float in_=smoothstep(.62,.22,vC.r); outgoingLight+=col*lit*((diffuseColor.rgb*.8+.04)*3.4*max(dot(wn,normalize(to)),0.)/(1.+d*d*1.6)+in_*(2.6*exp(-d*d*1.5)+.7*exp(-d*d*.35))*heart); }\n#include <opaque_fragment>`).replace('gl_FragColor.rgb=mix(gl_FragColor.rgb,breathe(gl_FragColor.rgb,vWP),thin);', '{ float t=(vWP.y-footY)/tall; float hi=smoothstep(.0,.62,t+(texture2D(tNoise,vWP.xz*.002+vec2(time*.003,vWP.y*.004)).r-.5)*.4); vec3 a_=airCol(normalize(vWP-cameraPosition)); gl_FragColor.rgb=mix(gl_FragColor.rgb,mix(a_*.8,fCol*.78+fSun*.05,hi),mix(.62,far,hi)*smoothstep(60.,330.,length(vWP-cameraPosition))); }') }; m.customProgramCacheKey = () => `${key}|far${name === 'Lust' ? 'gown' : ''}`
    this.m = new THREE.Mesh(src.geometry, m); this.m.scale.setScalar(h); this.m.rotation.y = Math.atan2(-x, -z) + L.turn; this.m.userData.moves = true; this.m.frustumCulled = false; this.th = new V(...(L.at ?? (src.userData.throat as [number, number, number]))); this.g.add(this.m)
    const s = (this.halo = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { lit: u.lit, col: u.col, k: { value: h * 0.13 } }, vertexShader: 'varying vec2 vU; uniform float k; void main(){ vU=uv; vec4 v=viewMatrix*vec4(modelMatrix[3].xyz,1.); v.xy+=position.xy*k; float L=length(v.xyz); v.xyz*=max(.25,(L-k*1.1)/L); gl_Position=projectionMatrix*v; }', fragmentShader: 'varying vec2 vU; uniform vec3 col; uniform float lit; void main(){ float r=length(vU-.5)*2.; gl_FragColor=vec4(col*lit*pow(max(1.-r,0.),2.6)*.06,1.); }' }))); s.frustumCulled = false; s.renderOrder = 2; s.userData.moves = true; this.g.add(s); this.tick(0)
  }
  /** Where the throat is right now, in the world. */
  where(_eye?: THREE.Vector3, _time?: number) { const t = this.th.y, u = this.u; return this.throat.set(this.th.x + u.sw.value * t * t, t, this.th.z + u.nod.value * t * t).applyMatrix4(this.m.matrixWorld) }
  /** Where the neck comes out of the ground the snow is thrown up and the rock has broken. y: the valley floor. */
  root(y: (x: number, z: number) => number, m: THREE.Material) {
    if (this.name === 'Gluttony' || this.name === 'Lust') return; const a = this.m.rotation.y, h = this.h, lx = 0.03 * h, lz = -0.405 * h, cx = this.x + lx * Math.cos(a) + lz * Math.sin(a), cz = this.z - lx * Math.sin(a) + lz * Math.cos(a), R = h * 0.135, N = 72, pos: number[] = [], idx: number[] = [], w = (q: number, s: number) => Math.sin(q * 7 + s) * 0.5 + Math.sin(q * 13 + s * 2) * 0.33 + Math.sin(q * 29 + s * 3) * 0.2, ring = [[0.55, -0.1], [0.92, 0.30], [1.08, 0.42], [1.22, 0.24], [1.5, 0.13], [1.95, 0.04], [2.5, -0.05]]
    ring.forEach(([d, up], i) => { for (let k = 0; k <= N; k++) { const q = ((k % N) / N) * Math.PI * 2, e = d * R * (1 + 0.07 * w(q, i)), x = cx + Math.sin(q) * e, z = cz + Math.cos(q) * e, crag = i > 0 && i < 4 ? 0.62 + 0.5 * Math.abs(Math.sin(q * 1.5 + this.x)) + 0.22 * Math.sin(q * 4 + i * 0.7 + this.z) : 1; pos.push(x, y(x, z) + up * R * crag, z); if (i && k < N) { const A = (i - 1) * (N + 1) + k, B = A + N + 1; idx.push(A, B, A + 1, A + 1, B, B + 1) } } })
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2)); g.setIndex(idx); g.computeVertexNormals(); const q = new THREE.Mesh(g, m); q.userData.moves = true; q.frustumCulled = false; this.g.add(q)
  }
  tick(dt: number) {
    this.t += dt; this.up = this.up < this.to ? Math.min(this.to, this.up + dt * this.speed * (0.12 + this.up * 0.9) * (1.12 - this.up)) : damp(this.up, this.to, 1.4, dt); this.burn = damp(this.burn, this.lit, 2.2, dt); const u = this.u, k = LOOK[this.name].sway, t = this.t; u.lit.value = this.burn; this.g.visible = this.up > 0.004; if (!this.g.visible && dt) return
    u.sw.value = k * (Math.sin(t * 0.21 + this.ph) * 0.03 + Math.sin(t * 0.083 + this.ph * 2.3) * 0.035); u.nod.value = k * Math.sin(t * 0.13 + this.ph * 1.7) * 0.03; this.m.position.set(this.x, this.y0 - (1 - this.up) * this.h * 1.06, this.z); u.footY.value = this.y0; this.m.updateWorldMatrix(true, false); u.thW.value.copy(this.where()); this.halo.position.copy(this.throat)
  }
}

/** The hill behind the house. It stands up a little every time somebody says "five minutes". */
export class Hill {
  g = new THREE.Group(); up = 0; to = 0; open = 0; lid = 0; look = new THREE.Vector2(); lit = 0; private burn = 0; /** things you cannot walk through: x, z, how wide */ readonly solids: [number, number, number][] = []; private near7!: THREE.Group; readonly seer = new Eye(); readonly giant = sleeper(); /** how high the giant stands at a place */ readonly bulk = solid(this.giant.g.geometry); readonly house = church(); readonly steam = new Steam(NOSE, new V(-0.75, 0.28, 0.6)); readonly at = new V(-22, 0, -178); private mats: THREE.MeshStandardMaterial[] = []; /** where the trees stand, and how thick they are */ trunks: [number, number, number][] = []; /** it breathes: how far, in metres */ breath = 0; private t = 0
  static readonly LOW = -31; static readonly HIGH = 0
  /** The slope, or the valley floor where the slope has gone under it. */
  low(x: number, z: number) { return this.drop > 0.5 ? Math.max(Hill.top(x, z), this.drop - 0.36) : Hill.top(x, z) }
  /** The way up, from the foot to the bell. Nothing grows on it. */
  static readonly PATH: [number, number][] = (() => { const K: [number, number][] = [[16, 92], [20, 78], [30, 64], [22, 50], [6, 44], [-14, 38], [-22, 26], [-14, 16], [-2, 13], [2, 9]], out: [number, number][] = []; for (let i = 0; i < K.length - 1; i++) for (let k = 0; k < 6; k++) out.push([K[i][0] + ((K[i + 1][0] - K[i][0]) * k) / 6, K[i][1] + ((K[i + 1][1] - K[i][1]) * k) / 6]); return out })()
  /** Height above its own foot. The snout lies to the left. */
static top(x: number, z: number) { const u = x / 74, w = z / 58, back = 46 * Math.exp(-(u * u + w * w)), s = (x + 78) / 52, v = (z - 26) / 36, snout = 7 * Math.exp(-(s * s * s * s * 0.6 + v * v)), h = back + snout * (1 - Math.exp(-(u * u + w * w)) * 0.7) + 1.6 * Math.sin(x * 0.11 + 1) * Math.sin(z * 0.13) * Math.min(1, (back + snout) / 12) - 1.5, flat = smooth(15, 9.6, Math.hypot(x - 2, (z - 0.6) * 0.95)); return h + (Hill.CROWN - h) * flat - 3 * smooth(118, 146, Math.abs(x)) - 3 * smooth(82, 107, Math.abs(z)) }
  static readonly CROWN = 43.7
  constructor() {
    const r = seeded(21), geo = new THREE.PlaneGeometry(300, 220, 110, 84); geo.rotateX(-Math.PI / 2); const p = geo.attributes.position, uv = geo.attributes.uv; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, Hill.top(x, z) - 6 * smooth(0.8, 1, Math.max(Math.abs(x) / 150, Math.abs(z) / 110))); uv.setXY(i, x / 9, z / 9) } geo.computeVertexNormals()
    const m = snowfield({ rock: 1, thin: 0.78 }); const hill = new THREE.Mesh(geo, m); hill.userData.moves = true; this.g.add(hill)
    // firs, thinner towards the snout
    const L: THREE.Matrix4[] = []
    for (let n = 0; L.length < 600 && n < 6000; n++) { const x = (r() - 0.5) * 230, z = (r() - 0.5) * 150, y = Hill.top(x, z); if (y < 5 || r() > smooth(5, 26, y) * (x < -52 ? 0.25 : 1)) continue; if (over(x, z) || Math.hypot(x - 2, z - 0.5) < 14.5 || (z > 18 && Math.hypot((x + 26) / 34, (y - 17) / 13) < 1)) continue; let near = 1e9; for (const [a, b] of Hill.PATH) near = Math.min(near, Math.hypot(x - a, z - b)); const front = z > 4 && x > -60 && x < 62; if (near < 11 || (front && r() < 0.62 + 0.38 * smooth(34, 12, near)) || (z > 4 && Math.abs(x - 2 - (z - 8) * 0.14) < 11)) continue; const gr = Math.sin(x * 0.075 + 1.3) * Math.sin(z * 0.092 + 0.4) + 0.55 * Math.sin(x * 0.17 - z * 0.13 + 2); if (gr < -0.12 && r() < 0.9) continue; const k = ((gr > 0.45 ? 9.5 : 5.2) + r() * r() * (gr > 0.45 ? 13 : 7)) * (front ? 0.72 : 1); this.trunks.push([x, z, 0.16 + k * 0.025]); const f = 0.95 + r() * 0.45; L.push(at(x, y - 0.3, z, r() * 6, [k * f, k, k * f], (r() - 0.5) * 0.1, (r() - 0.5) * 0.1)) }
    // a few of them grow on the giant itself. They show how big it is
    for (let n = 0, k = 0; n < 400 && k < 9; n++) { const x = -100 + r() * 50, z = 6 + r() * 40, y = over(x, z), slope = Math.max(...[[5, 0], [-5, 0], [0, 5], [0, -5]].map(([a, b]) => Math.abs(over(x + a, z + b) - y))); if (y < 14 || slope > 5) continue; const q = 4.5 + r() * 4; L.push(at(x, y - 1.2, z, r() * 6, [q, q, q], (r() - 0.5) * 0.2, (r() - 0.5) * 0.2)); k++ }
    this.wood = new Forest(L, r, this.you, this.fell); this.g.add(this.wood.g, this.giant.g, this.steam.g)
    // the ribs of something that lies under the way. You walk through them. And a row of plates from its back
    const spots: Spot[] = [['stump1', 11, 96, 0.4, 0.95], ['stump1', 27, 79, 2.1, 1.1], ['stump0', 34, 60, 0.7, 1]], P7 = Hill.PATH, busy: [number, number][] = [[24, 52], [15, 47], [13, 44.6], [-8, 40], [-12, 33], [20, 78], [29, 68]], free = (x: number, z: number, d: number) => busy.every(([a, b]) => Math.hypot(x - a, z - b) > d)
    for (let i = 20, k = 0; i < 35; i += 2, k++) { const [x, z] = P7[i], [a, b] = P7[i + 1], l = Math.hypot(a - x, b - z), nx = -(b - z) / l, nz = (a - x) / l; for (const sd of [-1, 1]) { const w = 4.3 + r() * 0.5, bx = x + nx * sd * w, bz = z + nz * sd * w; if (!free(bx, bz, 2.6) || (k * 7 + sd) % 5 === 0) continue; const s = 0.62 + 0.36 * Math.sin(((i - 19) / 16) * Math.PI) + r() * 0.1; spots.push([['rib0', 'rib1', 'rib0', 'rib2'][(k + (sd > 0 ? 1 : 0)) % 4], bx, bz, Math.atan2(-nz * sd, nx * sd) + (r() - 0.5) * 0.35, s, (r() - 0.5) * 0.22, (r() - 0.5) * 0.12, 0.1]); this.solids.push([bx, bz, 0.42]) } }
    for (let i = 0; i < 13; i++) { const q = i / 12, x = 41 - q * 27, z = 79 - q * 42 + Math.sin(q * 5) * 2.5, s = 0.75 + Math.sin(q * Math.PI) * 1.15 + r() * 0.2; if (!free(x, z, 2.2) || P7.some(([a, b]) => Math.hypot(x - a, z - b) < 2.6)) continue; spots.push([`plate${i % 3}`, x, z, 0.62 + (r() - 0.5) * 0.5, s, -0.18 + (r() - 0.5) * 0.3, (r() - 0.5) * 0.4, 0.28 * s]); this.solids.push([x, z, 0.4 * s]) }
    for (const [n, x, z] of spots) if (String(n).startsWith('stump')) this.solids.push([x, z, 0.75]); this.g.add((this.near7 = lay(spots, Hill.top))); see(this.near7); this.near7.userData.moves = true; for (const m of this.near7.children) m.userData.moves = true
    // the church on its head
    const y0 = Hill.CROWN - 0.12, C = this.house; C.base.position.set(2.33, y0, 0.2); this.spire.add(C.spire); this.spire.position.copy(C.pivot).add(C.base.position); this.g.add(C.base, this.spire); this.mats.push(C.m, this.giant.m)
    // the bell under its beam, and a twisted rope
    const bronze = weather(new THREE.MeshStandardMaterial({ map: tex('metal_plate_02_d', true), normalMap: tex('metal_plate_02_n'), normalScale: new THREE.Vector2(0.7, 0.7), color: '#a98650', roughness: 0.46, metalness: 0.9 }), { macro: 0.9, cover: 0.35, coverCol: '#cfd9e4', air: 0.75 }), line = [[0.04, 1.62], [0.13, 1.6], [0.15, 1.54], [0.3, 1.5], [0.42, 1.42], [0.475, 1.28], [0.49, 1.12], [0.515, 1.08], [0.515, 1.02], [0.495, 0.98], [0.53, 0.72], [0.58, 0.5], [0.66, 0.31], [0.735, 0.22], [0.755, 0.2], [0.755, 0.15], [0.8, 0.09], [0.885, 0.02], [0.88, -0.02], [0.8, 0], [0.62, 0.24], [0.46, 0.9], [0.1, 1.4]].map(([a, b]) => new THREE.Vector2(a, b - 1.72)), cast = new THREE.Mesh(new THREE.LatheGeometry(line, 40), bronze)
    const hemp = weather(new THREE.MeshStandardMaterial({ map: tex('rough_linen_d', true), normalMap: tex('rough_linen_n'), color: '#b39a6c', roughness: 1 }), { macro: 0.8, cover: 0.3, coverCol: '#dfe7f0', air: 0.75 }), strand = (a: number, len: number, rad: number, th: number, y1: number, knot = 0) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: Math.round(len * 9) }, (_, i, q = i / (Math.round(len * 9) - 1)) => new V(Math.cos(a + q * len * 9) * rad * (1 + knot * Math.sin(q * Math.PI) * 3), y1 - q * len, Math.sin(a + q * len * 9) * rad * (1 + knot * Math.sin(q * Math.PI) * 3)))), Math.round(len * 16), th, 5)
    const ropes = [0, 1, 2].map((i) => new THREE.Mesh(strand((i * Math.PI * 2) / 3, 5.35, 0.021, 0.021, -1.1), hemp)), knots = [0, 1, 2].map((i) => new THREE.Mesh(strand((i * Math.PI * 2) / 3, 0.34, 0.03, 0.036, -6.4, 1), hemp)), ring = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.035, 8, 20), bronze); ring.position.y = 0.02; const ropeG = new THREE.Group(); ropeG.add(...ropes, ...knots); this.bell.add(cast, ropeG, ring); for (const q of [cast, ring, ...ropes, ...knots]) { q.castShadow = true; q.userData.moves = true }
    this.bellY = y0 + 7.22; this.bell.position.set(1.6, this.bellY, 9.43); this.g.add(this.bell); const glow = new THREE.PointLight('#ff9a45', 30, 17, 1.6); glow.position.set(1.6, y0 + 4.4, 9.2); this.g.add(glow)
    // the eye in the slope that looks at the house
    this.seer.look = this.look; this.eye = this.seer.g; this.eye.position.set(9, 11.2, 77.5); this.eye.rotation.set(-0.36, 0, -0.05); this.eye.scale.setScalar(0.95); this.g.add(this.eye)
    this.g.position.copy(this.at); this.tick(0)
  }
  readonly wood: Forest; eye: THREE.Group; /** seconds since the crown broke: the pines fall over, from the top down */ fell = { value: 0 }; /** how far it has dropped, in metres, and where to */ drop = 0; dropTo = 0; /** the top of the church tower, which breaks off */ spire = new THREE.Group(); /** the rope goes down as you pull */ tug = 0; private falls: { o: THREE.Object3D; v: THREE.Vector3; w: THREE.Vector3; r: number; hit: (hard: number) => void }[] = []; private rocks?: THREE.InstancedMesh; private rolling: { x: THREE.Vector3; v: THREE.Vector3; r: THREE.Euler; w: THREE.Vector3; s: number }[] = []; private ro = new THREE.Object3D(); /** where you are, for the pines */ you = new V(0, 0, 0); bell = new THREE.Group(); /** how hard it still swings */ swing = 0
  /** Snow: a little in the evening, much more once it is awake and breathing cold. */
  snow(k: number) { for (const m of this.mats) (m.userData.u.sCover as { value: number }).value = k }
  private bellY = 0
  /** The crown breaks: the pines go down, the top of the tower and the bell come off, and rocks roll. */
  crash(rock: THREE.BufferGeometry, mat: THREE.Material, bong: (hard: number) => void, thud: (hard: number) => void) {
    this.fell.value = 0.001; const r = seeded(77), n = 34; this.rocks = new THREE.InstancedMesh(rock, mat, n); this.rocks.frustumCulled = false; this.rocks.castShadow = true; this.rocks.userData.moves = true; this.g.add(this.rocks)
    for (let i = 0; i < n; i++) { const a = -0.5 + r() * 1.3, d = 6 + r() * 40, x = Math.sin(a) * d + 4, z = Math.cos(a) * d, k = 0.7 + r() * r() * 3.4; this.rolling.push({ x: new V(x, Hill.top(x, z) + k * 0.4, z), v: new V(Math.sin(a) * (4 + r() * 9), 5 + r() * 9, Math.cos(a) * (7 + r() * 10)), r: new THREE.Euler(r() * 6, r() * 6, 0), w: new V(3 + r() * 5, r() * 3, r() * 4), s: k }) }
    this.falls.push({ o: this.spire, v: new V(-1.5, 3, 6), w: new V(0.95, 0, 0.25), r: 1.6, hit: thud }, { o: this.bell, v: new V(3.5, 6, 11), w: new V(4.2, 0.4, 0.8), r: 0.9, hit: bong }); this.bell.children[1].visible = false
  }
  private slide(dt: number) {
    const step = (x: THREE.Vector3, v: THREE.Vector3, r: number, b: number) => { v.y -= 17 * dt; x.addScaledVector(v, dt); const g = this.low(x.x, x.z) + r; if (x.y > g) return 0; const e = 1.4, nx = this.low(x.x - e, x.z) - this.low(x.x + e, x.z), nz = this.low(x.x, x.z - e) - this.low(x.x, x.z + e), l = Math.hypot(nx, 2 * e, nz), dot = (v.x * nx + v.y * 2 * e + v.z * nz) / l; x.y = g; if (dot < 0) { v.x -= (1 + b) * dot * (nx / l); v.y -= (1 + b) * dot * ((2 * e) / l); v.z -= (1 + b) * dot * (nz / l) } const drag = Math.exp(-dt * (Math.hypot(nx, nz) / l < 0.16 ? 2.6 : 0.25)); v.multiplyScalar(drag); return Math.max(0, -dot) }
    this.rolling.forEach((q, i) => { step(q.x, q.v, q.s * 0.42, 0.42); const k = Math.min(1, q.v.length() / 9); q.r.x += q.w.x * dt * k; q.r.y += q.w.y * dt * k; q.r.z += q.w.z * dt * k; this.ro.position.copy(q.x); this.ro.rotation.copy(q.r); this.ro.scale.setScalar(q.s); this.ro.updateMatrix(); this.rocks!.setMatrixAt(i, this.ro.matrix) }); if (this.rocks) this.rocks.instanceMatrix.needsUpdate = true
    for (const f of this.falls) { const h = step(f.o.position, f.v, f.r, f.o === this.bell ? 0.5 : 0.18); if (h > 2.5) f.hit(Math.min(1, h / 12)); const k = Math.min(1, f.v.length() / 6); f.o.rotation.x += f.w.x * dt * k; f.o.rotation.y += f.w.y * dt * k; f.o.rotation.z += f.w.z * dt * k }
  }
  /** Where the bell is now, in the world. */
  bellAt(o = new V()) { return this.bell.getWorldPosition(o) }
  /** The ground here, when it stands as high as it does now. */
  y(x: number, z: number) { return Hill.top(x - this.at.x, z - this.at.z) + this.g.position.y }
  tick(dt: number) { this.up = damp(this.up, this.to, 0.9, dt); this.lid = this.lid < this.open ? Math.min(this.open, this.lid + dt * (this.lid < 0.12 ? 0.09 : 0.75)) : damp(this.lid, this.open, this.fell.value ? 11 : 3, dt); this.burn = damp(this.burn, this.lit, 2, dt); this.t += dt; this.swing = damp(this.swing, 0, 0.55, dt); if (!this.fell.value) { this.bell.rotation.x = Math.sin(this.t * 3.1) * 0.55 * this.swing + Math.sin(this.t * 0.9) * 0.012; this.bell.position.y = this.bellY - 0.62 * this.tug } this.drop = damp(this.drop, this.dropTo, 11, dt); if (this.fell.value > 0) { this.fell.value += dt; this.slide(dt) } this.g.position.y = -this.drop + Hill.LOW + (Hill.HIGH - Hill.LOW) * this.up + Math.sin(this.t * 0.85) * this.breath; this.seer.lid = this.lid; this.seer.tick(dt); this.steam.u.t.value = this.t; this.steam.u.power.value = damp(this.steam.u.power.value, this.fell.value ? 0 : Math.min(1, 0.35 + this.breath), 2, dt); const e = view.eye, px = this.g.position.x, pz = this.g.position.z; this.near7.visible = Math.hypot(e.x - px, e.z - pz - 45) < (view.near > 9 ? 130 : 85); this.house.tick(Math.hypot(e.x - px, e.z - pz) < (view.near > 9 ? 78 : 40)) }
}

/** The sun you can look at. One bite takes half of it. */
export class Sun {
  m: THREE.Mesh; u: Record<string, THREE.IUniform>
  constructor(r = 19) {
    this.u = { ...air, bite: { value: 0 }, k: { value: 1 }, col: { value: new THREE.Color('#ffd890') }, R: { value: r } }
    this.m = new THREE.Mesh(new THREE.PlaneGeometry(r * 9, r * 9), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: this.u, vertexShader: 'varying vec2 q; uniform float R; void main(){ q=position.xy/R; vec4 v=viewMatrix*modelMatrix*vec4(0.,0.,0.,1.); v.xy+=position.xy; gl_Position=projectionMatrix*v; }', fragmentShader: `varying vec2 q; uniform float bite,k,time; uniform vec3 col; uniform sampler2D tNoise;
 void main(){ float r=length(q); // teeth marks: a bite is a bigger circle with a torn edge
  float a=atan(q.y,q.x+1.5), tooth=abs(fract(a*4.6)-.5)*.34; float cut=bite>0.?smoothstep(.0,.05,length(q+vec2(2.15-bite*1.35,-.1))-1.02-tooth*smoothstep(0.,.6,bite)):1.;
  float d=smoothstep(1.02,.985,r)*cut; float g=exp(-max(r-1.,0.)*1.35)*.34*smoothstep(4.5,1.5,r)*mix(1.,.55,bite); gl_FragColor=vec4((vec3(3.4,2.75,1.7)*d+col*g)*k,1.); }` }))
    this.m.renderOrder = -1; this.m.frustumCulled = false
  }
  /** Degrees to the right of straight ahead, and above the horizon. */
  put(az: number, el: number, dist = 620) { const a = (az * Math.PI) / 180, e = (el * Math.PI) / 180; this.m.position.set(Math.sin(a) * Math.cos(e) * dist, Math.sin(e) * dist + 1, -Math.cos(a) * Math.cos(e) * dist) }
}
/** A piece of the sun on its way into a throat. */
export class Shards {
  private m: THREE.InstancedMesh; private q: { a: THREE.Vector3; b: () => THREE.Vector3; t: number; d: number; up: number; end: () => void; s: number }[] = []; g = new THREE.Group(); private o = new THREE.Object3D(); private halo: THREE.InstancedMesh
  constructor() { const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.6, 2.7, 1.5) }); this.m = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.42, 0), mat, 12); this.m.frustumCulled = false; this.m.userData.moves = true
    this.halo = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 vU; void main(){ vU=uv; vec4 v=viewMatrix*instanceMatrix*vec4(0.,0.,0.,1.); v.xy+=position.xy*length(instanceMatrix[0].xyz)*5.; gl_Position=projectionMatrix*v; }', fragmentShader: 'varying vec2 vU; void main(){ float r=length(vU-.5)*2.; gl_FragColor=vec4(vec3(1.,.62,.25)*pow(max(1.-r,0.),2.2)*1.3+vec3(1.6,1.2,.6)*pow(max(1.-r*2.6,0.),1.6),1.); }' }), 12); this.halo.frustumCulled = false; this.halo.renderOrder = 4; this.g.add(this.m, this.halo); this.tick(0) }
  throw(a: THREE.Vector3, b: () => THREE.Vector3, d: number, up: number, s: number, end: () => void) { this.q.push({ a: a.clone(), b, t: 0, d, up, end, s }) }
  tick(dt: number) { for (const m of [this.m, this.halo]) m.count = Math.min(12, this.q.length); this.g.visible = this.q.length > 0; for (let i = this.q.length - 1; i >= 0; i--) { const s = this.q[i]; s.t += dt; if (s.t >= s.d) { this.q.splice(i, 1); s.end(); continue } const k = clamp(s.t / s.d), e = k * k * (3 - 2 * k); this.o.position.lerpVectors(s.a, s.b(), e); this.o.position.y += Math.sin(Math.PI * e) * s.up; this.o.rotation.set(s.t * 2.1 + i, s.t * 1.7, i); this.o.scale.setScalar(s.s * (1 - 0.45 * e)); this.o.updateMatrix(); if (i < 12) { this.m.setMatrixAt(i, this.o.matrix); this.halo.setMatrixAt(i, this.o.matrix) } } this.m.instanceMatrix.needsUpdate = this.halo.instanceMatrix.needsUpdate = true }
}
/** What the hill breathes out: a low wall of snow that runs down from the top, all the way round. */
export class Wave {
  R = 0; on = false; static readonly END = 101; /** the big one, when the hill breaks */ tall = 1; fast = 1; end = Wave.END; m: THREE.Mesh; private puffs: THREE.InstancedMesh; private o = new THREE.Object3D(); static readonly FROM = 11; static readonly SPEED = 14; private static readonly PUFFS = 130; private p: THREE.BufferAttribute; private static readonly SEG = 150
  /** behind, up, over, down in front */ private static readonly CUT = [[-7, 0.02], [-3.6, 0.55], [-1.3, 1.25], [0, 1.42], [0.75, 0.85], [1.35, 0.0]]
  constructor(private hill: Hill) {
    const N = Wave.SEG, C = Wave.CUT.length, g = new THREE.BufferGeometry(), idx: number[] = [], uv: number[] = []; for (let i = 0; i <= N; i++) for (let j = 0; j < C; j++) { uv.push(i / N, j / (C - 1)); if (i < N && j < C - 1) { const a = i * C + j, b = a + C; idx.push(a, b, a + 1, b, b + 1, a + 1) } }
    this.p = new THREE.BufferAttribute(new Float32Array((N + 1) * C * 3), 3); this.p.setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', this.p); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx)
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...air, k: { value: 0 }, R: { value: 0 }, you: { value: new V() } }, vertexShader: 'varying vec2 vU; varying vec3 vWP; void main(){ vU=uv; vec4 p=modelMatrix*vec4(position,1.); vWP=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }', fragmentShader: `varying vec2 vU; varying vec3 vWP; uniform float k,R; uniform vec3 you; ${FOG}
 void main(){ float w=vU.x*60.*max(R,12.)/60.; float n=texture2D(tNoise,vec2(w*.16+time*.05,vU.y*.7-time*.9)).r, f=texture2D(tNoise,vec2(w*.52-time*.12,vU.y*1.9-time*1.7)).g; float up=vU.y; float crest=smoothstep(.12,.62,up)*(1.-smoothstep(.9,1.,up)*.7);
  float torn=texture2D(tNoise,vec2(w*.045+time*.03,up*.35-time*.5)).g; float a=clamp(crest*(.1+1.5*n)+smoothstep(.45,.7,up)*(f-.3)*1.6-(1.-smoothstep(.3,.55,torn+up*.25))*.55,0.,.96)*k; float d=length(vWP-you); vec3 c=mix(vec3(.055,.075,.125),vec3(.30,.37,.50),smoothstep(.2,.8,up)*(.15+1.15*f*f+.35*n)); c+=vec3(1.5,.80,.36)*exp(-d*d*.03)*(.15+.7*f*f); gl_FragColor=vec4(mix(c,breathe(c,vWP),.6),a); }` })); this.m.frustumCulled = false; this.m.renderOrder = 3; this.m.visible = false; hill.g.add(this.m)
    const g2 = new THREE.PlaneGeometry(2, 2), sd = new Float32Array(Wave.PUFFS); for (let i = 0; i < sd.length; i++) sd[i] = (i * 0.618) % 1; g2.setAttribute('sd', new THREE.InstancedBufferAttribute(sd, 1))
    this.puffs = new THREE.InstancedMesh(g2, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...air, k: (this.m.material as THREE.ShaderMaterial).uniforms.k, you: (this.m.material as THREE.ShaderMaterial).uniforms.you }, vertexShader: 'attribute float sd; varying vec2 vU; varying float vS; varying vec3 vWP; void main(){ vU=uv; vS=sd; vec4 p=modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.); vWP=p.xyz; vec4 v=viewMatrix*p; v.xy+=position.xy*length(instanceMatrix[0].xyz); gl_Position=projectionMatrix*v; }', fragmentShader: `varying vec2 vU; varying float vS; varying vec3 vWP; uniform float k; uniform vec3 you; ${FOG}
 void main(){ vec2 q=vU-.5; float r=length(q)*2., n=texture2D(tNoise,q*.42+vec2(vS*7.,vS*3.-time*.35)).r, a=smoothstep(1.,.15,r+(n-.5)*1.1)*k*.62; if(a<.01) discard; float d=length(vWP-you); vec3 c=mix(vec3(.10,.13,.20),vec3(.44,.52,.66),smoothstep(-.3,.45,q.y+(n-.5)*.5)); c+=vec3(1.4,.75,.34)*exp(-d*d*.03)*.4*n; gl_FragColor=vec4(mix(c,breathe(c,vWP),.5),a); }` }), Wave.PUFFS); this.puffs.frustumCulled = false; this.puffs.renderOrder = 4; this.puffs.visible = false; hill.g.add(this.puffs)
  }
  go() { this.R = Wave.FROM; this.on = true }
  tick(dt: number, you: THREE.Vector3) {
    if (this.on) { this.R += Wave.SPEED * this.fast * dt; if (this.R > this.end) this.on = false } this.m.visible = this.puffs.visible = this.on; if (!this.on) return
    const u = (this.m.material as THREE.ShaderMaterial).uniforms, C = Wave.CUT; u.k.value = smooth(Wave.FROM, 22, this.R) * smooth(this.end, this.end - 12, this.R); u.R.value = this.R; (u.you.value as THREE.Vector3).copy(you)
    let q = 0; for (let i = 0; i <= Wave.SEG; i++) { const a = (i / Wave.SEG) * Math.PI * 2, sx = Math.sin(a), sz = Math.cos(a), t = 0.8 + 0.3 * Math.sin(a * 23 + this.R * 0.35) + 0.18 * Math.sin(a * 57 - this.R * 0.5), o = 0.7 * Math.sin(a * 31 + 2); for (const [r, h] of C) { const x = sx * (this.R + r * this.tall + o), z = sz * (this.R + r * this.tall + o); this.p.setXYZ(q++, x, this.hill.low(x, z) + h * t * this.tall, z) } } this.p.needsUpdate = true
    // clouds on the crest, only on the side where you are
    const hx = you.x - this.m.parent!.position.x, hz = you.z - this.m.parent!.position.z, mid = Math.atan2(hx, hz); for (let i = 0; i < Wave.PUFFS; i++) { const a = mid + ((i / Wave.PUFFS) * 2 - 1) * Math.min(1.5, 34 / this.R), w = Math.sin(i * 12.9 + this.R * 0.22), r = this.R - 0.6 + w * 0.8 + 0.7 * Math.sin(a * 31 + 2), x = Math.sin(a) * r, z = Math.cos(a) * r; this.o.position.set(x, this.hill.low(x, z) + 0.75 * this.tall + 0.55 * this.tall * Math.sin(i * 7.7 + this.R * 0.4), z); this.o.scale.setScalar(this.tall * 0.85 + this.tall * 0.75 * Math.abs(Math.sin(i * 3.1 + this.R * 0.13))); this.o.updateMatrix(); this.puffs.setMatrixAt(i, this.o.matrix) } this.puffs.instanceMatrix.needsUpdate = true
  }
  hide() { this.on = false; this.m.visible = this.puffs.visible = false }
}
/** Steam over a warm place in the snow. The fire lights it from below, the moon from behind, and the wind takes it. You can find it again from everywhere.
 *  high: metres. lean: how far the wind carries the top. seed: no two are alike. */
export function beacon(color: string, o: { high?: number; lean?: number; seed?: number; wide?: number } = {}) {
  const H = o.high ?? 30, m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { ...air, k: { value: 1 }, col: { value: new THREE.Color(color).multiply(new THREE.Color(1, 0.86, 0.5)) }, sh: { value: new THREE.Vector4(H, o.lean ?? 9, o.seed ?? 0, o.wide ?? 1) } }, vertexShader: 'varying vec2 vU; varying float vD; varying vec3 vWP; uniform vec4 sh; uniform float time; void main(){ vU=uv; vec3 b=(modelMatrix*vec4(0.,0.,0.,1.)).xyz; vec2 to=cameraPosition.xz-b.xz; vD=length(to); to/=max(vD,.01); vec3 side=vec3(to.y,0.,-to.x); float t=clamp(uv.y,0.,1.), w=(1.5+t*13.)*sh.w+vD*.012; vec3 p=b+side*position.x*w+vec3(0.,t*sh.x-1.4,0.)+vec3(.93,0.,.36)*(sh.y*pow(max(t,1e-4),1.45)+sin(t*5.+sh.z*9.-time*.35)*t*1.5); vWP=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }',
    fragmentShader: `varying vec2 vU; varying float vD; varying vec3 vWP; uniform float k; uniform vec3 col; uniform vec4 sh; ${FOG}
void main(){ float x=(vU.x-.5)*2., t=clamp(vU.y,0.,1.), y=t*sh.x; vec2 q=vec2(x*(.10+t*.30)+sh.z,y*.030-time*.075+sh.z*3.1); float n=texture2D(tNoise,q).r, n2=texture2D(tNoise,q*vec2(2.3,2.7)+vec2(.3,-time*.05)).g, n3=texture2D(tNoise,q*vec2(5.1,6.)-vec2(0.,time*.09)).b;
 float b=n*.55+n2*.3+n3*.15, e=x+(n-.5)*1.3*smoothstep(0.,.35,t), a=smoothstep(.95,.1,abs(e)+(1.-b)*.55-.15)*smoothstep(.27,.62,b+.16*(1.-t)); a*=smoothstep(0.,.06,t)*pow(max(1.-t,0.),1.25)*(1.-smoothstep(.82,1.,abs(x)))*.62*smoothstep(2.5,13.,vD)*k;
 // from below the fire, from behind the moon
 vec3 v=normalize(vWP-cameraPosition), cold=airCol(v)*1.2+fSun*.06*b, warm=col*(2.3*exp(-y*.16)+.35)*(.45+.9*b); float hot=exp(-y*.075); gl_FragColor=vec4(mix(cold,warm,hot)*a,a*.85); }` })
  const g = new THREE.PlaneGeometry(1, 1, 1, 14); g.translate(0, 0.5, 0); const e = new THREE.Mesh(g, m); e.frustumCulled = false; e.renderOrder = 5; e.userData.moves = e.userData.beacon = true; return e
}

let jaws: THREE.Mesh | null = null
export async function loadMaw() { if (!jaws) (await model('maw')).scene.traverse((m) => { if ((m as THREE.Mesh).isMesh) jaws = m as THREE.Mesh }) }
/** The jaw of that mouth. a: how far the lower jaw has come up, in radians. */
export function jawed(o: Own, a: { value: number }, key: string) {
  const src = jaws!, H = src.userData.hinge as [number, number, number], m = own(src.material as THREE.MeshStandardMaterial, o), q = new THREE.Mesh(src.geometry, m)
  bend(q, m, { jawA: a }, 'uniform float jawA;', ` { float q_=_cav.a*jawA, c_=cos(q_), s_=sin(q_); vec2 h_=vec2(${H[1].toFixed(4)},${H[2].toFixed(4)}), d_=transformed.yz-h_; transformed.yz=h_+vec2(d_.x*c_+d_.y*s_,d_.y*c_-d_.x*s_); objectNormal.yz=vec2(objectNormal.y*c_+objectNormal.z*s_,objectNormal.z*c_-objectNormal.y*s_); }`, key); return { q, m, H }
}
/** The mouth that takes the sun: the same head, two hundred metres big. It comes up behind the hill, and the sun is between its teeth. */
export class Eater {
  g = new THREE.Group(); up = 0; to = 0; speed = 0.5; /** 1 open, 0 shut */ open = 1; private jaw = { value: 0 }; private neck: Neck; private head: THREE.Mesh; private static readonly S = 230
  constructor(private sun: THREE.Vector3) {
    const { q, m } = jawed({ sat: 0.4, val: 0.55, tint: '#a08078', dirt: 0.7, wear: 0.2, frost: 0, snow: 0.1, normal: 1.6, rim: 2.4, thin: 0.3, regs: [['#ffffff', 0.7, 0], ['#d8c0a0', 0.4, 0], ['#ffffff', 0.4, 0], ['#ffffff', 0.2, 0]] }, this.jaw, '|jaw'); this.head = q; q.scale.setScalar(Eater.S); q.rotation.order = 'YXZ'
    { const was = m.onBeforeCompile; m.onBeforeCompile = (sh, w) => { was.call(m, sh, w); sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', ' if(ri==3) outgoingLight+=vec3(3.,1.1,.2); if(ri==2) outgoingLight+=vec3(.2,.7,.5);\n#include <opaque_fragment>') } }
    this.neck = new Neck({ r0: 44, r1: 27, long: 60, rings: 64, round: 22, seed: 8, ruff: 0.5, look: { sat: 0.3, val: 0.4, tint: '#9a7a72', frost: 0, snow: 0, rim: 2, thin: 0.3 } }); this.g.add(q, this.neck.mesh); this.g.traverse((o) => { o.userData.moves = true; o.frustumCulled = false; o.castShadow = false }); this.g.visible = false; this.tick(0)
  }
  tick(dt: number) {
    this.up = damp(this.up, this.to, this.speed * 2, dt); this.jaw.value = 0.62 * (1 - this.open); this.g.visible = this.up > 0.03 || this.to > 0; if (!this.g.visible && dt) return
    const S = Eater.S, k = this.up, yaw = 0.88, q = this.head; q.rotation.set(0.5 - 0.35 * (1 - k), yaw, -0.08); q.updateMatrixWorld()
    // the middle of the open mouth stands where the sun is, a little nearer to you
    const mid = new V(0, -0.03, 0.30).multiplyScalar(S).applyEuler(q.rotation); q.position.copy(this.sun).multiplyScalar(1.0).sub(mid).add(new V(-95 * (1 - k), -230 * (1 - k), 0)); const P = this.neck.p, b = new V(0, 0.02, -0.24).multiplyScalar(S).applyEuler(q.rotation).add(q.position), back = new V(0, 0, -1).applyEuler(q.rotation); P[3].copy(b); P[2].copy(b).addScaledVector(back, 95).add(new V(0, 10, 0)); P[0].set(b.x - 120, -90, b.z - 60); P[1].set(b.x - 190, 90, b.z - 60); this.neck.back.set(0, 1, 0.2)
  }
}
/** The mouth that comes to the door. For a moment the open door itself has teeth. */
export class Maw {
  g = new THREE.Group(); neck: THREE.Mesh; /** 1 wide open, 0 shut */ open = 1; private static readonly SEG = 150; private static readonly R = 18; private jaw = { value: 0 }; private mats: THREE.Material[] = []; private head: THREE.Mesh
  constructor(road: THREE.Curve<THREE.Vector3>) {
    const S = 9.4, { q: head, m, H } = jawed({ sat: 0.55, val: 1.5, tint: '#a8b4c0', dirt: 0.6, wear: 0.35, wearCol: '#8d9aa4', frost: 0.12, snow: 0.35, slip: 0.2, normal: 1.4, rim: 2.2, regs: [['#ffffff', 0.62, 0], ['#d8c8a8', 0.4, 0], ['#ffffff', 0.4, 0], ['#ffffff', 0.2, 0]] }, this.jaw, '|jaw'); this.head = head; head.castShadow = head.receiveShadow = true
    // its eyes and the lamp on its forehead burn by themselves, and the snow lights it from below
    { const was = m.onBeforeCompile; m.onBeforeCompile = (sh, q) => { was.call(m, sh, q); sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', ' if(ri==3) outgoingLight+=vec3(2.6,1.15,.28); if(ri==2) outgoingLight+=vec3(.10,.42,.34)*(.8+.2*sin(time*3.))*(.4+max(0.,wn.y+.6));\n#include <opaque_fragment>') } }
    head.scale.setScalar(S); head.position.set(0, 1.1 - H[1] * S - 1.55, -0.36 * S - 0.1); this.g.add(head)
    // the neck: the same scales as everything that belongs to it, in folds
    const g = new THREE.TubeGeometry(road, Maw.SEG, 1.5, Maw.R), p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv, L = road.getLength(); for (let i = 0; i < p.count; i++) { const ring = Math.floor(i / (Maw.R + 1)), j = i % (Maw.R + 1), f = 1 - ((ring / 4) % 1), a = (j / Maw.R) * 6.283, k = 0.24 * f ** 0.7 + 0.12 * Math.sin(a * 3 + ring) + (ring % 4 === 1 && j % 3 === 0 ? 0.4 : 0); p.setXYZ(i, p.getX(i) + n.getX(i) * k, p.getY(i) + n.getY(i) * k, p.getZ(i) + n.getZ(i) * k); uv.setXY(i, (ring / Maw.SEG) * L / 3.2, (j / Maw.R) * 4) } g.computeVertexNormals()
    const skin = own(new THREE.MeshStandardMaterial({ map: tex('scales_d', true), normalMap: tex('scales_n') }), { sat: 0.3, val: 0.5, tint: '#8794a0', dirt: 0.9, wear: 0.4, frost: 0.1, snow: 0.3, slip: 0.2, normal: 1.5, rim: 1.6 }); this.neck = new THREE.Mesh(plain(g, 185, 130), skin); this.mats.push(m, skin)
    this.neck.frustumCulled = false; this.g.traverse((q) => { q.userData.moves = true; q.frustumCulled = false }); this.neck.userData.moves = true; this.set(1, 0)
  }
  /** How wide it is open, and how far along the road back to the hill it has gone. */
  set(open: number, k: number) { this.open = open; this.jaw.value = 0.46 * (1 - Math.min(1.25, open)); this.head.rotation.x = -0.16 * open; const from = Math.min(Maw.SEG, Math.floor((k + 0.03) * Maw.SEG)), q = Maw.R * 6; this.neck.geometry.setDrawRange(from * q, (Maw.SEG - from) * q) }
  gone() { this.g.removeFromParent(); this.neck.removeFromParent(); this.neck.geometry.dispose(); for (const m of this.mats) m.dispose() }
}
