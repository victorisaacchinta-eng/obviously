import * as THREE from 'three'
import { Sound } from './audio.js'
import { UI, wait } from './ui.js'
import { Prints, World, at, clamp, damp, kit, loadKit, many, rand, scanned, smooth, weather } from './engine.js'
import { Figure } from './figure.js'
import * as sets from './sets.js'
import { LINES } from './lines.js'
import * as oracle from './oracle.js'
import type { RealmId } from '../shared/rules.js'

type Mix = Parameters<import('./score.js').Score['only']>
const music = (m: Mix[0], o?: Mix[1]) => sound.score?.only(m, o), hush = (s: number) => sound.score?.hush(s), sting = (c: 'hook' | 'wail', l?: number, k?: number) => void sound.score?.sting(c, l, k)
const V = THREE.Vector3, Q = new URLSearchParams(location.search), TEST = Q.has('test')
const sound = new Sound(), ui = new UI(), world = new World(document.getElementById('stage') as HTMLCanvasElement, sound, ui), input = world.input
const $ = (id: string) => document.getElementById(id)!

// ---------------------------------------------------------------- the player
let hero!: Figure
const you = { x: 0, z: 0, vx: 0, vz: 0, vy: 0, y: 0, speed: 1, locked: true, heavy: 0, stun: 0, guard: 0, face: null as number | null, minX: -4, maxX: 4, minZ: -100, maxZ: 6 }
let groundY = (_x: number, _z: number) => 0, tick: (dt: number) => void = () => {}, wind = new V(1.6, 0, 1.2)
let blocks: { z: number; r: number; on: () => boolean }[] = []
const weight = { road: 0, roadLit: 0, ignored: 0, helped: 0, later: 0, coins: 0, blows: 0 }
interface Row { realm: RealmId; label: string; excuse: string; answer: string; facts: string; truth: string; q: string }
const ledger: Row[] = []

// ---------------------------------------------------------------- the camera
const cam = { yaw: 0, pitch: 0, pos: new V(), look: new V(), dist: 4.4, side: 0.85, high: 1.85, aim: 2.0, shot: null as null | { p: THREE.Vector3; l: THREE.Vector3; k: number; p2?: THREE.Vector3; l2?: THREE.Vector3; t: number; d: number }, blend: 0 }
function shot(p: [number, number, number], l: [number, number, number], d = 0, p2?: [number, number, number], l2?: [number, number, number], k = 2.2) { cam.shot = { p: new V(...p), l: new V(...l), p2: p2 && new V(...p2), l2: l2 && new V(...l2), t: 0, d, k } }
function camera(dt: number, snap = false) {
  const lk = you.locked ? 0 : 1; cam.yaw = damp(cam.yaw, -input.look.x * 0.5 * lk - you.vx * 0.02, 3, dt); cam.pitch = damp(cam.pitch, input.look.y * 0.5 * lk, 3, dt)
  const c = Math.cos(cam.yaw), s = Math.sin(cam.yaw), p = new V(you.x + cam.side * c + cam.dist * s, hero.pos.y + cam.high + cam.pitch * 0.7, you.z - cam.side * s + cam.dist * c), l = new V(you.x - 9 * s, hero.pos.y + cam.aim - cam.pitch * 1.5, you.z - 9 * c)
  p.y = Math.max(p.y, groundY(p.x, p.z) + 0.35)
  let kp = 7
  if (cam.shot) { const q = cam.shot; q.t += dt; const e = q.d ? smooth(0, 1, q.t / q.d) : 0; p.copy(q.p); l.copy(q.l); if (q.p2) p.lerp(q.p2, e); if (q.l2) l.lerp(q.l2, e); kp = q.k }
  const k = snap ? 1 : 1 - Math.exp(-kp * dt); cam.pos.lerp(p, k); cam.look.lerp(l, k); world.cam.position.copy(cam.pos)
  const br = world.reduced ? 0 : 1, t = world.time; world.shake = Math.max(0, world.shake - dt * 1.8); const h = world.shake * world.shake * 0.22 * br
  world.cam.position.x += Math.sin(t * 0.7) * 0.02 * br + (Math.random() - 0.5) * h; world.cam.position.y += Math.sin(t * 1.1) * 0.014 * br + (Math.random() - 0.5) * h
  world.cam.lookAt(cam.look)
  const o = world.film.mOut.uniforms, want = focus && world.film.useAO ? 1 : 0; o.dof.value = snap ? want * 1.1 : damp(o.dof.value, want * 1.1, 4, dt); if (o.dof.value < 0.01) o.dof.value = 0; if (focus) o.foc.value = world.cam.position.distanceTo(focus())
}

// ---------------------------------------------------------------- moving
function move(dt: number) {
  const a = input.axis(); let ax = 0, az = 0
  if (!you.locked && you.stun <= 0) { const c = Math.cos(cam.yaw), s = Math.sin(cam.yaw); ax = a.x * c + a.y * s; az = -a.x * s + a.y * c; const l = Math.hypot(ax, az); if (l > 1) { ax /= l; az /= l } }
  you.stun -= dt; const holding = !you.locked && input.held.has('hold'); you.guard = damp(you.guard, holding ? 1 : 0, 10, dt); hero.hold = damp(hero.hold, Math.max(holding ? 0.9 : 0, poseHold), 8, dt)
  const sp = 4.3 * you.speed * (1 - you.heavy * 0.62) * (holding ? 0.35 : 1) * (hero.striking ? 0.4 : 1)
  you.vx = damp(you.vx, ax * sp, 8, dt); you.vz = damp(you.vz, az * sp, 8, dt)
  let nx = clamp(you.x + you.vx * dt, you.minX, you.maxX), nz = clamp(you.z + you.vz * dt, you.minZ, you.maxZ)
  for (const b of blocks) if (b.on() && you.z > b.z && nz < b.z + b.r) { nz = Math.max(nz, b.z + b.r); you.vz *= 0.2 }
  you.x = nx; you.z = nz; const g = groundY(nx, nz)
  if (!you.locked && input.tapped('jump') && you.y <= 0.02 && you.stun <= 0) { you.vy = 4.6 - you.heavy * 1.6; sound.play('jump') } you.vy -= 12 * dt; you.y = Math.max(0, you.y + you.vy * dt); if (you.y === 0) you.vy = Math.max(0, you.vy)
  hero.pos.set(nx, g + you.y, nz); hero.floor = g; hero.ground = g; hero.vel.set(you.vx, 0, you.vz); if (holding && you.face !== null) hero.yawTo = you.face; else if (Math.hypot(ax, az) > 0.1 && Math.hypot(you.vx, you.vz) > 0.3) hero.yawTo = Math.atan2(ax, az)
}
let poseHold = 0, focus: null | (() => THREE.Vector3) = null
const others: Figure[] = []
function warp(x: number, z: number, yaw = Math.PI) { you.x = x; you.z = z; you.vx = you.vz = you.y = you.vy = 0; hero.place(x, groundY(x, z), z, yaw) }
async function walkTo(x: number, z: number, sp = 0.6) { // the game walks for a moment
  you.locked = true; await until(() => { const dx = x - you.x, dz = z - you.z, d = Math.hypot(dx, dz); if (d < 0.12) { auto = null; return true } auto = { x: (dx / d) * Math.min(1, d) * sp * 4.3, z: (dz / d) * Math.min(1, d) * sp * 4.3 }; return false }, 9)
  auto = null
}
let auto: { x: number; z: number } | null = null

// ---------------------------------------------------------------- waiting on the game clock
const waits: { f: () => boolean; r: (ok: boolean) => void; t: number }[] = []
const until = (f: () => boolean, max = Infinity) => new Promise<boolean>((r) => waits.push({ f, r, t: max }))
const secs = (s: number) => { let t = 0; const e = world.time + (TEST ? s * 0.25 : s); return until(() => (t = world.time) >= e) }

// ---------------------------------------------------------------- effects
class Bits { // stone and marble breaking
  private m: THREE.InstancedMesh; private p: { x: THREE.Vector3; v: THREE.Vector3; r: THREE.Euler; w: THREE.Vector3; s: number; t: number }[] = []; private i = 0; private o = new THREE.Object3D()
  constructor(n: number, mat: THREE.Material) { const g = new THREE.IcosahedronGeometry(1, 0); const a = g.attributes.position; for (let i = 0; i < a.count; i++) { const h = Math.sin(a.getX(i) * 91 + a.getY(i) * 57 + a.getZ(i) * 33) * 0.28 + 0.9; a.setXYZ(i, a.getX(i) * h, a.getY(i) * h * 0.7, a.getZ(i) * h) } g.computeVertexNormals(); this.m = new THREE.InstancedMesh(g, mat, n); this.m.frustumCulled = false; this.m.castShadow = true; for (let i = 0; i < n; i++) { this.p.push({ x: new V(0, -99, 0), v: new V(), r: new THREE.Euler(), w: new V(), s: 0, t: 9 }); this.m.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0)) } }
  add() { world.scene.add(this.m) }
  burst(c: THREE.Vector3, n: number, size: number, power: number, spread = 1) { for (let k = 0; k < n; k++) { const q = this.p[this.i++ % this.p.length]; q.x.copy(c).add(new V(rand(-1, 1) * spread, rand(-0.8, 0.8) * spread, rand(-0.3, 0.3))); q.v.set(rand(-1, 1), rand(0.2, 1.3), rand(-1, 0.5)).multiplyScalar(power); q.w.set(rand(-9, 9), rand(-9, 9), rand(-9, 9)); q.s = size * rand(0.35, 1); q.t = 0 } }
  tick(dt: number) { this.p.forEach((q, i) => { if (q.t > 6) return; q.t += dt; q.v.y -= 11 * dt; q.x.addScaledVector(q.v, dt); const g = groundY(q.x.x, q.x.z) + q.s * 0.4; if (q.x.y < g) { q.x.y = g; q.v.multiplyScalar(0.35); q.v.y = Math.abs(q.v.y) * 0.4; q.w.multiplyScalar(0.4) } q.r.x += q.w.x * dt; q.r.y += q.w.y * dt; this.o.position.copy(q.x); this.o.rotation.copy(q.r); this.o.scale.setScalar(q.s * (1 - smooth(4.5, 6, q.t))); this.o.updateMatrix(); this.m.setMatrixAt(i, this.o.matrix) }); this.m.instanceMatrix.needsUpdate = true }
}
class Puff { // dust, snow, sparks
  private g = new THREE.BufferGeometry(); private n: number; private v: Float32Array; private a: Float32Array; private i = 0; pts: THREE.Points
  constructor(n: number, color: string, size: number, glow = false, private grav = 0.5) { this.n = n; this.v = new Float32Array(n * 3); this.a = new Float32Array(n); this.g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); this.g.setAttribute('a', new THREE.BufferAttribute(this.a, 1))
    this.pts = new THREE.Points(this.g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: glow ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { c: { value: new THREE.Color(color).multiplyScalar(glow ? 4 : 1) }, s: { value: size }, g: { value: glow ? 1 : 0 } }, vertexShader: 'attribute float a; varying float k; uniform float s,g; void main(){ k=a; vec4 v=viewMatrix*vec4(position,1.); gl_Position=projectionMatrix*v; gl_PointSize=min(s*mix(1.8-a,.3+a,g)*900./max(-v.z,.4),420.); }', fragmentShader: 'uniform vec3 c; varying float k; uniform float g; void main(){ float r=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(c,pow(max(1.-r,0.),mix(1.4,.8,g))*k*mix(.4,1.,g)); }' })); this.pts.frustumCulled = false; this.pts.renderOrder = 6 }
  burst(c: THREE.Vector3, n: number, power: number, spread = 0.3, up = 0.4) { const p = this.g.attributes.position; for (let k = 0; k < n; k++) { const i = this.i++ % this.n; p.setXYZ(i, c.x + rand(-1, 1) * spread, c.y + rand(-1, 1) * spread, c.z + rand(-1, 1) * spread); this.v.set([rand(-1, 1) * power, (rand(-0.4, 1) + up) * power, rand(-1, 1) * power], i * 3); this.a[i] = rand(0.5, 1) } }
  tick(dt: number) { const p = this.g.attributes.position; for (let i = 0; i < this.n; i++) { if (this.a[i] <= 0) continue; this.a[i] = Math.max(0, this.a[i] - dt * 0.62); const j = i * 3, d = Math.exp(-1.9 * dt); this.v[j] *= d; this.v[j + 1] = this.v[j + 1] * d - this.grav * dt; this.v[j + 2] *= d; p.setXYZ(i, p.getX(i) + this.v[j] * dt, p.getY(i) + this.v[j + 1] * dt, p.getZ(i) + this.v[j + 2] * dt) } p.needsUpdate = true; this.g.attributes.a.needsUpdate = true }
}
let prints!: Prints, soft = false, foot = 1, bits!: Bits, dust!: Puff, sparks!: Puff
/** Words cut into stone. */
function carved(text: string, w: number, h: number, ink = 'rgba(12,14,18,.92)', edge = 'rgba(235,242,255,.34)', size = 156) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = Math.round((1024 * h) / w); const x = c.getContext('2d')!; x.textAlign = 'center'; x.textBaseline = 'middle'
  const words = text.split(' '); let lines: string[] = []; for (; size > 40; size -= 8) { x.font = `700 ${size}px 'Grenze Gotisch', Georgia, serif`; lines = ['']; for (const q of words) { const t = (lines[lines.length - 1] + ' ' + q).trim(); if (x.measureText(t).width > 900 && lines[lines.length - 1]) lines.push(q); else lines[lines.length - 1] = t } if (lines.length * size * 1.02 < c.height * 0.94 && lines.every((l) => x.measureText(l).width < 980)) break }
  lines.forEach((l, i) => { const y = c.height / 2 + (i - (lines.length - 1) / 2) * size * 1.0; x.fillStyle = edge; x.fillText(l, 512 + 3, y + 4); x.fillStyle = ink; x.fillText(l, 512, y) })
  const e = document.createElement('canvas'); e.width = 1024; e.height = c.height; const ex = e.getContext('2d')!; ex.textAlign = 'center'; ex.textBaseline = 'middle'; ex.font = x.font; ex.shadowColor = '#ff7a1c'; lines.forEach((l, i) => { const y = c.height / 2 + (i - (lines.length - 1) / 2) * size; ex.shadowBlur = 26; ex.fillStyle = '#ff8a2a'; ex.fillText(l, 512, y); ex.shadowBlur = 6; ex.fillStyle = '#ffd08a'; ex.fillText(l, 512, y) })
  const et = new THREE.CanvasTexture(e); et.colorSpace = THREE.SRGBColorSpace; x.globalCompositeOperation = 'lighter'; x.globalAlpha = 0.5; x.drawImage(e, 0, 0)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = weather(new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 1, emissive: '#ffffff', emissiveMap: et, emissiveIntensity: 2.2, polygonOffset: true, polygonOffsetFactor: -2 }), { macro: 0 }); return new THREE.Mesh(new THREE.PlaneGeometry(w, h), m)
}

// ---------------------------------------------------------------- scenes
async function enter(place: sets.Place, y: (x: number, z: number) => number, look: Partial<typeof you>) {
  for (const o of others.splice(0)) o.remove(); blocks = []; tick = () => {}; auto = null; cam.shot = null; focus = null; poseHold = 0; world.sky.u.stars.value = 0
  Object.assign(you, { speed: 1, heavy: 0, face: null, stun: 0, locked: true, minX: -4, maxX: 4, minZ: -200, maxZ: 6 }, look); world.clear(); groundY = y; hero.add(world.scene); hero.offYaw = 0; hero.bow = 0; hero.lamp = 1; input.flush()
  bits.add(); prints.clear(); soft = place === 'shore' || place === 'sloth' || place === 'wrath'; prints.col.set(place === 'sloth' ? '#3a4a60' : '#0c0a09'); world.scene.add(dust.pts, sparks.pts, prints.mesh); sound.setMood(place)
}
async function other(look: ConstructorParameters<typeof Figure>[0], x: number, z: number, yaw: number) { const f = await new Figure(look).build(); f.add(world.scene); f.place(x, groundY(x, z), z, yaw); others.push(f); return f }
/** Compile and upload everything while the screen is still dark. */
async function ready() { camera(0.016, true); world.follow(hero.pos); try { await world.renderer.compileAsync(world.scene, world.cam) } catch { /* the first frame will compile it */ } await secs(0.12) }
async function care<T>(f: () => Promise<T>, plain: T): Promise<T> { try { return await f() } catch (e) { if (!(e instanceof oracle.Care)) throw e; ui.thinking(false); input.enabled = false; await ui.care(); input.enabled = true; return plain } }
async function ask(o: Parameters<UI['ask']>[0]) { input.enabled = false; input.flush(); ui.hint(''); if (TEST && !Q.has('hands')) { await secs(1); input.enabled = true; return Q.get('say') ?? 'was scared it would not be good enough so I hid from it' } const a = await ui.ask(o); input.enabled = true; return a }

/** The kneeling. Hold the lamp out to share the light. Nothing tells you when you ignored them. */
function pleaders(k: sets.Kneelers, opt: { on?: (i: number) => void; teach?: boolean }) {
  const t = k.spots.map(() => 0), done = k.spots.map(() => false), seen = k.spots.map(() => false); let near = -1
  return { done, count: () => done.filter(Boolean).length, get near() { return near }, tick(dt: number) {
    near = -1; let best = 2.9; k.lamps.forEach((p, i) => { const d = Math.hypot(p.x - you.x, p.z - you.z); if (!done[i] && d < best) { best = d; near = i } if (d < 4) seen[i] = true })
    if (near >= 0 && you.guard > 0.6) { t[near] += dt; if (Math.random() < dt * 30) sparks.burst(hero.lantern!.position.clone().lerp(k.lamps[near], Math.random()), 1, 0.25, 0.05, 0.6); if (t[near] > 0.9) { done[near] = true; k.light(near); weight.helped++; sound.play('light'); sparks.burst(k.lamps[near].clone().setY(k.lamps[near].y + 0.3), 26, 1.3, 0.1, 0.9); opt.on?.(near) } }
    k.tick(dt) }, ignored: () => done.filter((d, i) => !d && seen[i]).length }
}

// ================================================================ The Ash Shore
let given = { name: 'the thing you put off', steps: [] as string[] }, stonesReady: Promise<unknown> = Promise.resolve()
async function shore(set: Awaited<ReturnType<typeof sets.buildShore>>) {
  you.minX = -2.9; you.maxX = 2.9; warp(0, 3); const pl = pleaders(set.kn, {}); let step = 0, tFlash = 4
  music({ unlit: 0.42 }, { tone: 9000, fade: 6 })
  tick = (dt) => { pl.tick(dt); tFlash -= dt; if (tFlash < 0) { tFlash = rand(9, 17); flicker = 1; if (Math.random() < 0.8) setTimeout(() => sound.play('thunder'), rand(700, 2200)) }
    if (step === 1 && you.z < -24) { step = 2; void ui.say('These are the ones who said tomorrow.', 4200) }
    if (step === 2 && you.z < -31) { step = 3; ui.hint(coarse ? 'Hold <b>Light</b> beside someone to share your flame' : 'Hold <kbd>E</kbd> beside someone to share your flame') }
    if (step === 3 && (pl.count() > 0 || you.z < -52)) { step = 4; ui.hint(''); music({ shore: 0.62 }, { from: 40, fade: 9 }); if (pl.count()) void ui.say('It costs you nothing. That is why it is easy to forget.', 4200) } }
  cam.shot = null; shot([3.2, 0.85, -21], [-1, 3.2, -60], 7, [1.6, 2.1, 9.5], [0, 3.2, -30], 9); camera(0, true); auto = null; const moved = () => { const a = input.axis(); return Math.hypot(a.x, a.y) > 0.3 }
  void ui.fade(false, 1600); void (async () => { await ui.say('Long ago the city had eight keepers, one for each night of the lamp.', 5200); await ui.say('One of them said: obviously, one night changes nothing.', 5000) })(); await secs(2.2); await until(moved, 8.6); step = 1; cam.shot = null; you.locked = false
  ui.hint(coarse ? 'Drag the ring to walk' : '<kbd>W</kbd> to walk. Move the mouse to look'); await until(() => you.z < -5 || step > 1); ui.hint('')
  void ui.say('The sun has not moved since. You carry the last light.', 4600)
  await until(() => you.z < -86); you.locked = true; ui.hint(''); void walkTo(0, -90.5, 0.5); shot([1.3, 1.5, -86.4], [0, 3.2, -96], 0, undefined, undefined, 1.6); await secs(1.1); hush(2.5); sound.play('bell'); await ui.say('The gate asks one thing before it lets you in.', 2600)
  const put = await ask({ kicker: 'The gate of the city', question: 'What did you put off today?', placeholder: 'an email, the gym, a call to your mother', button: 'Tell it', skip: "I'd rather not say" })
  stonesReady = care(() => oracle.stones(put), { name: 'the thing you put off', steps: ['Look at it', 'Open it', 'Do two minutes', 'Do the hard part', 'Tell someone'] }).then((s) => (given = s))
  weight.road = set.kn.spots.length; weight.roadLit = pl.count(); await stonesReadyOr(); void ui.say('Then it is already waiting for you inside.', 3200); you.maxZ = 99; void walkTo(0, -97, 0.55); await secs(1.5); ui.flash('light'); await ui.fade(true, 900)
}
const stonesReadyOr = () => Promise.race([stonesReady, wait(9500)])
let flicker = 0, stop = 0, punch = 0
/** Everything holds its breath for a few frames when something lands. */
function impact(t = 0.07, p = 1) { stop = Math.max(stop, t); punch = Math.max(punch, p) }

// ================================================================ the reckoning, after every realm
let turn = 0
async function reckon(realm: RealmId, label: string, who: string, first: string, facts: string) {
  you.locked = true; ui.hint(''); ui.meter('', null); music({ face: 0.34 }, { fade: 4, tone: 7000 }); sound.play('bell'); await secs(0.8)
  const said = await ask({ kicker: who, question: first, prefix: 'Obviously, I', placeholder: '', button: 'Say it' }); ui.thinking(true)
  const q = await care(() => oracle.choose(realm, facts, said, turn), (await import('../shared/questions.js')).QUESTIONS[realm][2]); turn++; ui.thinking(false); hush(1.6); await secs(0.5); sting('wail', 0.5)
  const answer = await ask({ kicker: said ? `"Obviously, I ${said.replace(/[."]+$/, '')}."` : 'You said nothing. It heard that too.', question: q.text, placeholder: 'No one else will read this', button: 'Answer' })
  let ok = answer; if (answer) ok = await care(async () => { if ((await import('../shared/rules.js')).soundsLikeDistress(answer)) throw new oracle.Care(); return answer }, null)
  ledger.push({ realm, label, excuse: said ?? '', answer: ok ?? '', facts, truth: '', q: q.text }); await ui.say(ok ? 'Something in the stone lets go.' : 'Then carry it a little further.', 2600)
}

// ================================================================ Sloth
async function sloth() {
  await enter('sloth', sets.snowY, { minX: -4.4, maxX: 4.4, minZ: -101 }); await sets.buildSloth(world); warp(0, 3); wind.set(1.2, 0, 1.6)
  const kn = await sets.Kneelers.make([[-3.9, 0, -20, 1.5, 1], [3.9, 0, -36, -1.6, 1], [-3.9, 0, -52, 1.6, 1], [3.9, 0, -68, -1.5, 1]].map(([x, , z, r, k]) => [x, sets.snowY(x, z) - 0.05, z, r, k]), '#6f7680', 0.7); world.scene.add(kn.group)
  let warm = 1; const pl = pleaders(kn, { on: () => { warm = Math.min(1, warm + 0.12); void ui.say('He breathes on his hands, and stands a little straighter.', 3000) } }), steps = given.steps.length === 5 ? given.steps : ['Look at it', 'Open it', 'Do two minutes', 'Do the hard part', 'Tell someone']
  const mat = scanned('dark_rock_02', { tint: '#a9b0b8', cover: 0.85, coverCol: '#e8eef6', macro: 0.6, normal: 1.3 })
  interface Stone { g: THREE.Group; z: number; hp: number; up: number; to: number; dead: boolean; text: string; big: number; shake: number }
  const mk = (text: string, z: number, big = 1): Stone => { const g = new THREE.Group(), m = new THREE.Mesh(kit.slab, mat); m.castShadow = m.receiveShadow = true; const t = carved(text, 2.3, 1.35); t.position.set(0, 2.32, 0.36); g.add(m, t); g.scale.setScalar(1.3 * big); g.position.set(0, -9, z); world.scene.add(g); return { g, z, hp: big > 1 ? 5 : 3, up: 0, to: 0, dead: false, text, big, shake: 0 } }
  const st = steps.map((t, i) => mk(t, -13 - i * 15)), late: Stone[] = []; let returned = false, broke = 0
  const wide = (s: Stone) => !s.dead && s.up > 0.4; blocks = st.map((s) => ({ z: s.z, r: 0.95, on: () => wide(s) })); let lastHit = false
  // drifts on both sides of each stone, so there is only one way through
  tick = (dt) => {
    pl.tick(dt); warm = Math.max(0, warm - dt / 95); you.speed = 0.72 + 0.28 * smooth(0, 0.35, warm); hero.lamp = 0.35 + 0.65 * warm; world.film.mOut.uniforms.ex.value = sets.MOODS.sloth.exposure * (0.62 + 0.38 * smooth(0, 0.4, warm)); ui.meter('Warmth', you.locked ? null : warm)
    if (hero.striking && !lastHit) lastHit = true; let near: Stone | null = null
    for (const s of [...st, ...late]) { if (!s.dead && s.to === 0 && you.z < s.z + 11 && s.big === 1) { s.to = 1; sound.play('rise') } s.up = damp(s.up, s.dead ? 0 : s.to, 3.2, dt); s.shake = Math.max(0, s.shake - dt * 4); s.g.position.set(Math.sin(world.time * 60) * s.shake * 0.05, sets.snowY(0, s.z) - 0.25 - (1 - s.up) * 4.6 * s.big, s.z); s.g.visible = s.up > 0.02; if (s.to && s.up < 0.9 && !s.dead && Math.random() < dt * 40) dust.burst(new V(rand(-1.4, 1.4), 0.3, s.z + 0.3), 2, 0.7, 0.2, 0.8); if (!s.dead && s.up > 0.5 && you.z - s.z < 3 && you.z > s.z) near = s }
    if (near && !you.locked) { const n = near as Stone; ui.hint(n.big > 1 ? (coarse ? 'Tap <b>Strike</b>. It is heavier now' : '<kbd>J</kbd> or click to strike. It is heavier now') : coarse ? '<b>Strike</b> it, or say <b>Later</b>' : '<kbd>J</kbd> or click to strike &nbsp; <kbd>L</kbd> Later')
      if (input.tapped('strike') && !hero.striking) { hero.strike(); hero.yawTo = Math.PI; sound.play('swing'); sound.effort('swing'); setTimeout(() => { if (n.dead) return; n.hp--; n.shake = 1; impact(n.hp <= 0 ? 0.13 : 0.07, n.hp <= 0 ? 1 : 0.6); world.shake = 0.55; const c = new V(rand(-0.6, 0.6), sets.snowY(0, n.z) + 1.7, n.z + 0.5); sound.play('stone'); bits.burst(c, 9, 0.13 * n.big, 3); dust.burst(c, 14, 1.4, 0.3); sparks.burst(c, 10, 3, 0.1); if (n.hp <= 0) { n.dead = true; n.up = 0; n.g.visible = false; broke++; world.shake = 1; sound.play('break'); bits.burst(c, 70, 0.34 * n.big, 5.5, 1.1); dust.burst(c, 60, 2.6, 1); warm = Math.min(1, warm + 0.1) } }, 170) }
      if (n.big === 1 && input.tapped('later')) { n.dead = true; weight.later++; sound.play('later'); late.push(mk(n.text, 0, 1.55)); void ui.say(['Later. The snow closes over it as if it was never there.', 'Later. That was easy.', 'Later. You are getting good at this.', 'Later. Nobody saw.', 'Later.'][Math.min(4, late.length - 1)], 3000) } }
    else if (!you.locked && ui.owner === 'stone') ui.hint(''); ui.owner = near ? 'stone' : ''
    if (!returned && you.z < -82) { returned = true; if (late.length) { late.forEach((s, i) => { s.z = -89 - i * 2.6; s.to = 1 }); blocks.push(...late.map((s) => ({ z: s.z, r: 1.2, on: () => wide(s) }))); hush(1.1); setTimeout(() => sting('hook', 0.85, 0.94), 700); world.shake = 1; sound.play('break'); void ui.say(late.length === 1 ? 'Later is here.' : `Later is here. All ${late.length} of them.`, 4000, '', 'n14') } else void ui.say('Nothing is waiting for you here. How strange that feels.', 4000) }
    if (warm < 0.02 && !cold) { cold = true; void ui.say('It would be so easy to sit down in the snow.', 3600) }
  }
  music({ unlit: 0.4 }, { rate: 0.9, tone: 5200, fade: 6 }); let cold = false; shot([0, 21, -44], [0, 14, -110], 6.5, [1.2, 3.0, 8.6], [0, 4.5, -30], 9); await ready(); void ui.fade(false, 1500); void ui.title('The Unrisen Nave', 'Here sleeps Dormis, who only meant to rest his eyes'); await secs(5.4); cam.shot = null; you.locked = false
  void ui.say(`Someone has cut ${given.name === 'the thing you put off' ? 'the thing you put off' : `"${given.name}"`} into five stones.`, 4400, '', 'n8')
  await until(() => you.z < -99.5); weight.ignored += pl.ignored(); you.locked = true; void walkTo(0, -101, 0.5); shot([2.4, 1.1, -95.5], [0.3, 9.5, -116], 7, [1.6, 1.4, -96.5], [0.3, 11, -116], 1.8); await secs(1)
  const L = late.length, facts = `${L ? `said "later" to ${L} of the 5 steps of ${given.name}` : `faced all five steps of ${given.name} without saying later`}. ${pl.ignored() ? `Walked past ${pl.ignored()} freezing people who held out a hand.` : 'Stopped for everyone who held out a hand.'}`
  await ui.say(L ? 'You said it so softly. Later. I said it too.' : 'You did not say later once. I have not seen that in a long time. So tell me about yesterday.', 4600, 'Dormis')
  await reckon('sloth', 'Sloth', 'Dormis is listening', L ? 'Why did you leave it for later?' : 'When you do put it off, what do you tell yourself?', facts); await ui.fade(true, 1100)
}

// ================================================================ Greed
async function greed() {
  await enter('greed', () => 0, { minX: -2.6, maxX: 2.6, minZ: -101 }); const set = await sets.buildGreed(world); warp(0, 3); wind.set(0.5, 0, 0.8)
  // the bridge
  const N = 25, mesh = many(kit.bridge, set.stone, Array.from({ length: N }, (_, i) => at(0, 0, 4 - i * 5))), seg = Array.from({ length: N }, () => ({ y: 0, v: 0, gone: false, t: 0 })); mesh.frustumCulled = false; world.scene.add(mesh)
  const segOf = (z: number) => clamp(Math.round((4 - z) / 5), 0, N - 1), o = new THREE.Object3D()
  // coins, in tempting lines
  const coins: { x: number; z: number; y: number; got: boolean }[] = []; for (let i = 0; i < 16; i++) { const z = -5 - i * 5.4, m = i % 4; for (let k = 0; k < 6; k++) coins.push({ x: m === 0 ? 0 : m === 1 ? Math.sin(k * 0.9) * 1.6 : m === 2 ? -1.7 : k % 2 ? 1.5 : -1.5, z: z - k * 0.8, y: 0.95, got: false }) }
  const cm = many(kit.coin, set.gold, coins.map((c) => at(c.x, c.y, c.z, 0, 0.6))); cm.frustumCulled = false; world.scene.add(cm)
  const child = await other({ cloak: '#8a5a3c', scale: 0.64 }, 0.9, 5.4, Math.PI); let held = 0, best = 0, dropped = 0, stranded = false, told = false, tMend = 0, lookBack = 0, chain = 0, tCoin = 0, called = 0
  you.maxZ = 5
  tick = (dt) => {
    you.heavy = damp(you.heavy, clamp(held / 46), 4, dt); hero.bow = you.heavy * 0.55; ui.meter('Gold', you.locked ? null : clamp(held / 60), String(held)); tCoin -= dt; if (tCoin < 0) chain = 0
    coins.forEach((c, i) => { if (!c.got && Math.hypot(c.x - you.x, c.z - you.z) < 0.95 && you.y < 1.2) { c.got = true; held++; best = Math.max(best, held); weight.coins++; chain++; tCoin = 1.1; sound.play('coin', chain); sparks.burst(new V(c.x, c.y, c.z), 7, 1.6, 0.1); if (held === 1) void ui.say('Take it. You earned it. Take all of it.', 3200, 'Aurex'); if (held === 22) void ui.say('Do not look back. Looking back is for people with nothing.', 3800, 'Aurex') }
      const s = c.got ? 0 : 1; o.position.set(c.x, c.y + Math.sin(world.time * 2 + i) * 0.06, c.z); o.rotation.set(Math.PI / 2, 0, world.time * 1.8 + i * 0.5); o.scale.setScalar(s * 0.62); o.updateMatrix(); cm.setMatrixAt(i, o.matrix) }); cm.instanceMatrix.needsUpdate = true
    // weight breaks the road behind you
    const me = segOf(you.z); if (held > 12) { const back = me - 1; if (back >= 1 && back < N - 4 && !seg[back].gone && !seg[back].t) { seg[back].t = 0.001; sound.play('crack') } }
    seg.forEach((s, i) => { if (s.t && !s.gone) { s.t += dt; if (Math.random() < dt * 14) dust.burst(new V(rand(-2.5, 2.5), -0.4, 4 - i * 5 + rand(-2, 2)), 2, 0.6); if (s.t > 0.7) { s.gone = true; s.v = 0; world.shake = Math.max(world.shake, 0.6); sound.play('break') } } if (s.gone && !s.t) { /* mending */ s.y = damp(s.y, 0, 3, dt); if (s.y > -0.05) { s.y = 0; s.gone = false } } else if (s.gone) { s.v -= 9 * dt; s.y = Math.max(-60, s.y + s.v * dt) }
      o.position.set(s.t && !s.gone ? Math.sin(world.time * 50) * 0.02 : 0, s.y, 4 - i * 5); o.rotation.set(s.gone && s.t ? s.y * 0.012 : 0, 0, s.gone && s.t ? s.y * 0.02 : 0); o.scale.setScalar(1); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix) }); mesh.instanceMatrix.needsUpdate = true
    you.maxZ = Math.max(...[...Array(N).keys()].filter((i) => i > 0 && i < me && seg[i].gone).map((i) => 4 - i * 5 - 2.7).concat([-999])); if (you.maxZ < -900) you.maxZ = 5
    // the child
    const want = you.z + 2.4 + held * 0.42, cs = segOf(child.pos.z - 2.6), hole = seg[cs].gone && cs > 0 && child.pos.z - 2.6 < 4 - cs * 5 + 2.6; const dz = want - child.pos.z, dx = you.x * 0.5 + 0.7 - child.pos.x; let vz = dz < -0.25 && !hole ? clamp(dz * 1.6, -4.4, 0) : 0; const vx = clamp(dx * 1.5, -1, 1) * (vz ? 1 : 0.3)
    child.vel.set(vx, 0, vz); child.pos.x += vx * dt; child.pos.z += vz * dt; if (Math.abs(vz) > 0.2) child.yawTo = Math.atan2(vx, vz); else child.yawTo = Math.PI; child.pos.y = 0; child.hold = hole ? 0.7 : 0
    if (hole && !stranded) { stranded = true; hush(3.2); void ui.say('Wait. I cannot jump that far.', 3800, 'The child'); lookBack = 2.8 } if (hole && stranded && you.z < child.pos.z - 26 && called < 1) { called = 1; void ui.say('It is alright. You go. You looked busy.', 4400, 'The child') } if (!hole && stranded && child.pos.z - you.z < 4) { stranded = false; void ui.say('You came back.', 3400, 'The child'); sound.play('light'); weight.helped++ }
    if (lookBack > 0) { lookBack -= dt; if (!cam.shot) shot([you.x + 0.7, 1.9, you.z - 1.6], [child.pos.x, 0.8, child.pos.z], 0, undefined, undefined, 6); if (lookBack <= 0) cam.shot = null }
    // letting go
    if (you.guard > 0.6 && held > 0) { tMend -= dt; if (tMend < 0) { tMend = 0.055; held--; dropped++; sound.play('drop', dropped % 20); const p = hero.chest; for (let k = 0; k < 2; k++) sparks.burst(p, 3, 1.8, 0.2, -0.4); if (held === 0) { seg.forEach((s) => { if (s.t) { s.t = 0; if (s.gone && s.y < -12) s.y = -12; if (!s.gone) s.y = 0 } }); sound.play('light'); void ui.say('The road comes back.', 3000) } } }
    if (!told && held > 14 && !you.locked) { told = true; ui.hint(coarse ? 'Hold <b>Light</b> to let the gold go' : 'Hold <kbd>E</kbd> to let the gold go'); setTimeout(() => ui.hint(''), 6000) }
    if (you.z < -96 && held > 0 && !you.locked) ui.hint(coarse ? 'The scales will not lift. Hold <b>Light</b> to let go' : 'The scales will not lift. Hold <kbd>E</kbd> to let go'), (ui.owner = 'gate'); else if (ui.owner === 'gate') { ui.owner = ''; ui.hint('') }
  }
  music({ behind: 0.42 }, { rate: 0.94, tone: 6000, fade: 6, from: 12 })
  blocks = [{ z: -98.5, r: 0.8, on: () => held > 0 }]
  shot([5.5, 13, -58], [0, 6, -122], 6.5, [1.4, 2.8, 8.4], [0, 3.6, -30], 9); await ready(); void ui.fade(false, 1500); void ui.title('The Counting House', 'Aurex weighs every man, and every man is short'); await secs(5.4); cam.shot = null; you.locked = false; void ui.say('Can I walk with you? It is dark behind.', 4200, 'The child')
  await until(() => you.z < -99.4); you.locked = true; const left = child.pos.z - you.z > 9; void walkTo(0, -101, 0.5); shot([2.6, 1.0, -95], [0.3, 9, -124], 7, [1.8, 1.3, -96], [0.3, 10.5, -124], 1.8); await secs(1); if (left) weight.ignored++
  const facts = `picked up ${best} gold coins at most. ${left ? 'Left the child who asked to walk with them stranded behind a broken bridge.' : stranded || dropped ? 'Let the gold go and the child caught up.' : 'Kept the child close.'}`
  await ui.say(left ? 'You came alone. I do not remember who was behind me either.' : best > 12 ? 'You put it down. My hands forgot how.' : 'You walked past gold. Then it is something else you count.', 4800, 'Aurex')
  await reckon('greed', 'Greed', 'Aurex is listening', left ? 'Why did you not turn around?' : 'What is it you can never have enough of, and why?', facts); await ui.fade(true, 1100)
}

// ================================================================ Wrath
async function shade(x: number, z: number, power = 1) { const f = await other({ cloak: '#3a1712', heat: 6 * power, scale: 1.04 }, x, z, 0); return f }
async function wrath() {
  await enter('wrath', sets.fieldY, { minX: -5.2, maxX: 5.2, minZ: -106 }); await sets.buildWrath(world); warp(0, 3); wind.set(2.6, 0, 2.2)
  interface Foe { f: Figure; x: number; z: number; t: number; mode: 'wait' | 'come' | 'wind' | 'hit' | 'fade'; life: number; op: number; split: boolean }
  const foes: Foe[] = [], groups = [[-18, 1], [-44, 2], [-72, 2]] as const; let gi = 0, active = false, resolve = 1, blows = 0, taken = 0, learned = false; const pool: Figure[] = []
  for (let i = 0; i < 6; i++) { const f = await shade(0, 60); f.opacity(0); f.frozen = true; pool.push(f) }
  const spawn = (x: number, z: number, life = 2, split = false) => { const f = pool.find((p) => p.frozen); if (!f) return; f.frozen = false; f.place(x, sets.fieldY(x, z), z, 0); f.opacity(0.01); foes.push({ f, x, z, t: rand(0.4, 1.4), mode: 'wait', life, op: 0, split }) }
  const wall = new THREE.Group(); world.scene.add(wall)
  tick = (dt) => {
    resolve = Math.min(1, resolve + dt * 0.03); ui.meter('Resolve', you.locked || !active ? null : resolve); you.speed = 0.7 + 0.3 * resolve
    if (!active && gi < groups.length && you.z < groups[gi][0] + 11) { active = true; const [z, n] = groups[gi]; for (let i = 0; i < n; i++) spawn((i - (n - 1) / 2) * 2.6, z - 1); sound.play('split'); sting('hook', 0.7); if (gi === 0) { void ui.say('He is standing in your way. You know what to do.', 3800, 'Irath'); ui.hint(coarse ? '<b>Strike</b>, or hold <b>Light</b> to stand' : '<kbd>J</kbd> or click to strike &nbsp; hold <kbd>E</kbd> to stand your ground') } }
    if (input.tapped('strike') && !you.locked && !hero.striking && you.stun <= 0) { hero.strike(); sound.play('swing'); sound.effort('swing'); const t = foes.filter((q) => q.mode !== 'fade').map((q) => ({ q, d: Math.hypot(q.x - you.x, q.z - you.z) })).sort((a, b) => a.d - b.d)[0]; if (t && t.d < 2.7) { hero.yawTo = Math.atan2(t.q.x - you.x, t.q.z - you.z); setTimeout(() => { if (t.q.mode === 'fade') return; blows++; weight.blows++; world.shake = 0.8; impact(0.1, 1); sound.play('split'); sparks.burst(t.q.f.chest, 40, 4, 0.3); sound.effort('shade', 0.9); dust.burst(t.q.f.chest, 14, 1.4); const s = foes.filter((q) => q.mode !== 'fade').length; t.q.z -= 1.6; t.q.x -= 0.9; t.q.mode = 'come'; t.q.life = 2; if (s < 6) spawn(clamp(t.q.x + 2.2, -5, 5), t.q.z - 0.4, 2, true); if (blows === 1) void ui.say('Good. Again.', 2400, 'Irath'); if (blows === 4) void ui.say('It felt like winning, did it not? Count them.', 3800, 'Irath') }, 170) } }
    const nf = foes.filter((q) => q.mode !== 'fade').sort((a, b) => Math.hypot(a.x - you.x, a.z - you.z) - Math.hypot(b.x - you.x, b.z - you.z))[0]; you.face = nf ? Math.atan2(nf.x - you.x, nf.z - you.z) : null
    for (const q of foes) {
      const dx = you.x - q.x, dz = you.z - q.z, d = Math.hypot(dx, dz); q.t -= dt; q.op = damp(q.op, q.mode === 'fade' ? 0 : 1, q.mode === 'fade' ? 1.6 : 4, dt); q.f.opacity(Math.min(1, q.op + 0.02)); let vx = 0, vz = 0; q.f.yawTo = Math.atan2(dx, dz)
      if (you.locked) { /* hold */ } else if (q.mode === 'wait') { if (q.t < 0) q.mode = 'come' } else if (q.mode === 'come') { const s = d > 1.75 ? 2.9 : 0; vx = (dx / d) * s; vz = (dz / d) * s; for (const e of foes) if (e !== q && e.mode !== 'fade') { const ex = q.x - e.x, ez = q.z - e.z, ed = Math.hypot(ex, ez) || 0.01; if (ed < 1.5) { vx += (ex / ed) * 1.6; vz += (ez / ed) * 1.6 } } if (d <= 1.9 && !foes.some((e) => e !== q && (e.mode === 'wind' || e.mode === 'hit'))) { q.mode = 'wind'; q.t = 0.62; sound.play('warn') } }
      else if (q.mode === 'wind') { q.f.hold = 0; q.f.bow = 0.25; if (Math.random() < dt * 40) sparks.burst(q.f.chest, 1, 0.8, 0.3, 0.8); if (q.t < 0) { q.mode = 'hit'; q.t = 0.9; q.f.bow = 0; q.f.strike(); setTimeout(() => { if (q.mode === 'fade') return; const dd = Math.hypot(you.x - q.x, you.z - q.z); if (dd > 2.8) return
          if (you.guard > 0.55) { taken++; q.life -= learned || q.split ? 2 : 1; sound.play('guard'); sound.effort('hold'); world.shake = 0.5; impact(0.06, 0.6); sparks.burst(hero.lantern!.position, 30, 3, 0.1); ui.flash('warm'); you.vz += 1.2; if (q.life <= 0) { q.mode = 'fade'; sound.play('fade'); hush(1.4); dust.burst(q.f.chest, 24, 0.9, 0.5, 0.9); if (!learned) { learned = true; void ui.say('He looks surprised. Then he looks tired. Then he is only smoke.', 4200) } } }
          else { resolve = Math.max(0.05, resolve - 0.24); sound.play('hurt'); sound.effort('hurt'); ui.flash('hurt'); world.shake = 1; impact(0.09, 1); you.stun = 0.45; you.vx += ((you.x - q.x) / (dd || 1)) * 6; you.vz += 5 } }, 190) } }
      else if (q.mode === 'hit') { if (q.t < 0) { q.mode = 'come'; q.t = 0 } }
      q.x = clamp(q.x + vx * dt, -5.4, 5.4); q.z += vz * dt; q.f.vel.set(vx, 0, vz); q.f.pos.set(q.x, sets.fieldY(q.x, q.z), q.z); q.f.floor = q.f.ground = q.f.pos.y }
    for (let i = foes.length - 1; i >= 0; i--) if (foes[i].mode === 'fade' && foes[i].op < 0.03) { foes[i].f.opacity(0); foes[i].f.frozen = true; foes.splice(i, 1) }
    if (blows >= 3 && gi === 0 && active && !you.locked) { ui.hint(coarse ? 'It only grows. Hold <b>Light</b> when he swings' : 'It only grows. Hold <kbd>E</kbd> when he swings') }
    if (active && !foes.length) { active = false; gi++; ui.hint(''); resolve = Math.min(1, resolve + 0.4); if (gi < 3) void ui.say(['The field is quieter.', 'You can hear your own breath.'][gi - 1], 2800) }
  }
  music({ behind: 0.4 }, { fade: 6 }); let heat = 0, hot = false, seenBlows = 0 // the battle music is the temptation: it only plays while you feed it
  const base = tick; tick = (dt) => { heat = Math.max(0, heat - dt); if (heat > 0 !== hot) { hot = heat > 0; music(hot ? { war: 0.72 } : { behind: 0.36 }, { fade: hot ? 0.8 : 4, from: hot ? 24 : 0 }) } if (blows !== seenBlows) { seenBlows = blows; heat = 9 } base(dt) }
  blocks = groups.map(([z], i) => ({ z: z - 7, r: 0.5, on: () => active && gi === i }))
  shot([-9, 5, -34], [6, 8, -120], 6.5, [1.4, 2.6, 8.6], [0, 3.6, -30], 9); await ready(); void ui.fade(false, 1500); void ui.title('The Won Field', 'Irath won every battle here, and no one is left to tell'); await secs(5.4); cam.shot = null; you.locked = false
  await until(() => you.z < -96 && !foes.length); you.locked = true; void walkTo(0, -101, 0.5); shot([-1.8, 1.1, -96], [0, 11, -138], 7, [-1.2, 1.4, -97], [0, 12.5, -138], 1.8); await secs(1)
  const facts = `struck ${blows} times, and every blow made another enemy. Stood still and took ${taken} blows without hitting back.`
  await ui.say(blows > 3 ? 'You hit well. Who taught you where it hurts?' : blows ? 'You stopped sooner than I did.' : 'You did not raise a hand. Then where did you put it?', 4600, 'Irath')
  await reckon('wrath', 'Wrath', 'Irath is listening', blows ? 'Why did you hit him?' : 'The last time you did lose your temper, why was it?', facts); await ui.fade(true, 1100)
}

// ================================================================ The Self
async function self() {
  await enter('self', () => 0, { minX: -7, maxX: 7, minZ: -14, maxZ: 9 }); const set = await sets.buildSelf(world); warp(0, 7); wind.set(0.4, 0, 0.3)
  const o = await other({ cloak: '#b9b3aa', lamp: 'dark', mask: true }, 0, -16, 0); let ox = 0, oz = -16, mode: 'mirror' | 'still' | 'wind' | 'lunge' | 'back' | 'gone' = 'mirror', t = 0, guards = 0, stepT = 0
  const key = new THREE.PointLight('#ffb070', 0, 9, 1.5), rim = new THREE.PointLight('#9fc0ff', 26, 14, 1.4); world.scene.add(key, rim); let glow = 0
  tick = (dt) => { t -= dt; stepT -= dt; const sp = Math.hypot(you.vx, you.vz); if (sp > 0.6 && stepT < 0) { stepT = 0.42; set.ripple(you.x, you.z, 0.7) }
    let vx = 0, vz = 0; const dx = you.x - ox, dz = you.z - oz, d = Math.hypot(dx, dz)
    if (mode === 'mirror') { vx = clamp((you.x - ox) * 3, -4, 4); const w = -you.z - 1; vz = clamp((w - oz) * 1.4, -3, 3) }
    if (mode === 'wind' && t < 0) { mode = 'lunge'; t = 0.6; o.strike(); sound.play('swing'); setTimeout(() => { if (you.guard > 0.55) { guards++; sound.play('guard'); sound.effort('hold'); world.shake = 0.6; sparks.burst(hero.lantern!.position, 40, 3.4, 0.1); ui.flash('warm') } else { sound.play('hurt'); sound.effort('hurt'); ui.flash('hurt'); world.shake = 1; you.stun = 0.5; you.vz += 6 } mode = 'back'; t = 0.9; set.ripple(you.x, you.z, 1.6) }, 210) }
    if (mode === 'lunge') { const k = Math.min(9, d * 6); if (d > 1.6) { vx = (dx / d) * k; vz = (dz / d) * k } } if (mode === 'back') { vz = -3.2; if (t < 0) mode = 'still' }
    you.face = Math.atan2(ox - you.x, oz - you.z); glow = damp(glow, you.locked ? 1 : 0.25, 2, dt); key.position.set(ox - 0.75, 1.25, oz + 1.25); key.intensity = glow * 9 * (0.93 + 0.07 * Math.sin(world.time * 12)); rim.position.set(ox + 1.3, 2.5, oz - 1.7)
    ox += vx * dt; oz += vz * dt; o.vel.set(vx, 0, vz); o.pos.set(ox, 0, oz); o.yawTo = Math.atan2(dx, dz); if (Math.hypot(vx, vz) > 0.6 && Math.random() < dt * 2.4) set.ripple(ox, oz, 0.6) }
  music({ face: 0.5 }, { fade: 7, tone: 3200, rate: 0.94 })
  shot([7, 1.2, 12], [-1, 3.5, -6], 6.5, [1.6, 1.7, 12], [0, 2, -12], 9); await ready(); void ui.fade(false, 2000); void ui.title('The Still Water', 'No one has ever got past the last guard'); await secs(5.6); cam.shot = null; you.locked = false
  await until(() => oz > -9 || you.z < 3.5, 9); hush(2.2); you.locked = true; await until(() => Math.abs(oz + you.z) < 9, 3); mode = 'still'
  const cut = () => camera(0, true), near = (a = 0) => { focus = () => o.face; shot([ox + 0.55 + a, 1.66, oz + 1.5], [ox - 0.1, 1.6, oz], 14, [ox + 0.4 + a * 0.8, 1.66, oz + 1.25], [ox - 0.06, 1.61, oz], 5); cut() }, two = () => { focus = () => o.face; shot([you.x + 1.15, 1.78, you.z + 2.2], [ox - 0.1, 1.5, oz], 0, undefined, undefined, 3); cut() }
  near(); sting('hook', 0.8, 0.88); await secs(1.2); const saw = weight.ignored; await ui.say('There you are. Everyone always expects a monster.', 4200, 'The Other'); if (weight.road) await ui.say(weight.roadLit ? `${weight.road} people knelt on the road in, holding out a hand. You stopped for ${weight.roadLit}. I counted, since you did not.` : `${weight.road} people knelt on the road in, holding out a hand. You did not stop once.`, 6000, 'The Other', 'o2'); await ui.say(saw ? `Inside, ${saw} more. ${saw === 1 ? 'You know which one' : 'You saw every one of them'}. You had somewhere to be.` : 'Inside, you left no one behind. So you do know how. That is what makes the rest of it interesting.', 6200, 'The Other', saw ? 'o3' : 'o4')
  if (!ledger.length) ledger.push({ realm: 'sloth', label: 'Sloth', excuse: 'was tired', answer: '', facts: 'walked on', truth: '', q: '' })
  for (let i = 0; i < ledger.length; i++) {
    const r = ledger[i]; cam.shot = null; focus = null; camera(0, true); you.locked = false; oz = Math.min(oz, you.z - 4.2)
    ui.hint(coarse ? 'Hold <b>Light</b>. You cannot win this by hitting' : 'Hold <kbd>E</kbd>. You cannot win this by hitting'); const before = guards, line = care(() => oracle.voice(r.realm, r.facts, r.excuse, r.answer), '"I am fine." Good. Let us leave it there.'); const need = i + 1
    for (let k = 0; k < 8 && guards - before < need; k++) { mode = 'wind'; t = 1.05 - i * 0.15; sound.play('warn'); o.bow = 0.2; await until(() => mode === 'still', 5); o.bow = 0; if (input.tapped('strike') || hero.striking) void ui.say('You only hit the water.', 2000); await secs(0.35) }
    ui.hint(''); you.locked = true; near(i % 2 ? -0.9 : 0); ui.thinking(true); await ui.say(['Listen.', 'You know this one.', 'This is yours. I kept it for you.'][i % 3], 1500, 'The Other'); const said = await line; ui.thinking(false); await ui.say(said, Math.max(5200, said.length * 70), 'The Other')
    for (let tries = 0; ; tries++) {
      ui.voice('', tries ? 'o10' : 'o9'); const a = await ask({ kicker: said, question: tries ? 'Say it without anyone else in the sentence.' : 'Answer yourself.', placeholder: 'What did you really do?', button: 'Say it', skip: 'Stay silent' }); two(); ui.thinking(!!a)
      const v = a ? await care(() => oracle.read(r.realm, r.facts, a, r.excuse), { named: true, owned: true, blamed: false, quote: '', reply: 'Then let it rest here.', breaks: true }) : { breaks: false, reply: 'Good. Quiet is where I live.', quote: '' }; ui.thinking(false)
      if (v.breaks || tries >= 2) { r.truth = v.breaks && a ? a : r.truth || (a ?? 'You stayed with the question.'); near(i % 2 ? -0.5 : 0.2); await secs(0.7); const c = o.crack() ?? o.face; sound.play('plate'); impact(0.22, 1); hush(2.6); music({ face: 0.5 + i * 0.12 }, { tone: 5000 + i * 5000, rate: 0.96 + i * 0.02, fade: 5 }); ui.flash('light'); world.shake = 1; bits.burst(c, 34, 0.035, 2.2, 0.12); sparks.burst(c, 50, 2.4, 0.1); set.ripple(ox, oz, 2.2); await ui.say(v.breaks ? ['You were not supposed to say that out loud.', 'That one hurt. Good.', 'You stayed. That will do. Nobody ever stays.'][i % 3] : 'You stayed. That will do. Nobody ever stays.', 2600, 'The Other'); if (v.breaks && v.reply) await ui.say(v.reply, Math.max(3600, v.reply.length * 66), 'The Other'); break }
      await ui.say(tries ? 'There. That is better. Stay with me.' : 'Yes. None of it was you.', 2400, 'The Other'); if (v.reply) await ui.say(v.reply, Math.max(3400, v.reply.length * 66), 'The Other'); sound.play('hurt'); ui.flash('hurt'); world.shake = 0.7 }
  }
  shot([ox + 1.7, 1.25, oz + 2.4], [ox, 1.35, oz], 9, [ox + 1.1, 1.5, oz + 1.7], [ox, 1.6, oz], 1.6); music({ shore: 0.3 }, { from: 0, fade: 6, tone: 3000 }); await secs(1.4); await ui.say('I was only ever trying to keep you from feeling it.', 4600, 'The Other'); await ui.say('I am very tired.', 3200, 'The Other')
  mode = 'gone'; two(); await secs(0.8); void ui.say('You could strike him now. You hold out the lamp instead.', 4600); poseHold = 1; void walkTo(ox, oz + 1.15, 0.35); await secs(2.6); o.lamp = 1; sound.play('light'); sparks.burst(o.lantern!.position, 60, 1.6, 0.1, 0.8); await secs(2.2); sound.play('bell'); ui.flash('light'); await ui.fade(true, 1500, true); poseHold = 0; return set
}

// ================================================================ Dawn
async function dawn() {
  await enter('shore', sets.shoreY, { minX: -2.9, maxX: 2.9, minZ: -86, maxZ: 6 }); sound.setMood('dawn'); music({ dawn: 0.75 }, { fade: 6 }); const set = await sets.buildShore(world, true); hero.lamp = 1
  set.kn.lit.fill(1); warp(0, -28); wind.set(1.2, 0, 1.0); you.speed = 0.55; let done = false; tick = (dt) => { set.kn.tick(dt * 0.5); done ||= you.z < -60 }
  shot([0.0, 1.0, -22], [0, 4, -60], 12, [2.4, 5.2, -16], [0, 6, -70], 9); await ready(); await ui.fade(false, 2600, true); await ui.say('The sun moved.', 4200); await secs(1); cam.shot = null; you.locked = false; ui.hint(coarse ? '' : '<kbd>W</kbd>'); await ui.say('No one cheers. A few of them look up.', 4200); ui.hint('')
  await until(() => done, 22); await ui.say('Most of what you broke, you broke without noticing. Most of what you mend, you will too.', 6200); you.locked = true; shot([0, 2.2, you.z + 6], [0, 5, you.z - 30], 14, [0, 13, you.z + 17], [0, 7, you.z - 30], 1.4); await secs(2.4)
  const rows = ledger.map((r) => ({ realm: r.label, excuse: r.excuse ? `Obviously, I ${r.excuse}` : 'You said nothing.', truth: r.truth || r.answer || 'You stayed with the question.' }))
  ui.end(rows, () => location.reload(), `${weight.helped} ${weight.helped === 1 ? 'person has' : 'people have'} a light because you stopped. ${weight.road - weight.roadLit + weight.ignored} held out a hand and watched you pass.`)
}

// ================================================================ start
const coarse = matchMedia('(pointer: coarse)').matches
let last = 0
function frame(now: number) {
  requestAnimationFrame(frame); const raw = Math.min(0.25, (now - last) / 1000 || 0.016); last = now; step(Math.min(raw, 0.05)); world.adapt(raw)
}
function step(real: number) {
  let dt = real; if (stop > 0) { stop -= real; dt = real * 0.06 } punch = Math.max(0, punch - real * 4.5); const fov = (world.cam.aspect < 1 ? 60 : 46) - punch * punch * 5 * (world.reduced ? 0 : 1) + Math.min(1, Math.hypot(you.vx, you.vz) / 5) * 3; if (Math.abs(fov - world.cam.fov) > 0.02) { world.cam.fov = damp(world.cam.fov, fov, 14, real); world.cam.updateProjectionMatrix() } world.film.mOut.uniforms.warp.value = punch * 0.6
  if (auto && you.locked) { you.vx = damp(you.vx, auto.x, 6, dt); you.vz = damp(you.vz, auto.z, 6, dt); const keep = [you.vx, you.vz]; you.x += keep[0] * dt; you.z += keep[1] * dt; const g = groundY(you.x, you.z); hero.pos.set(you.x, g, you.z); hero.floor = hero.ground = g; hero.vel.set(keep[0], 0, keep[1]); if (Math.hypot(...(keep as [number, number])) > 0.3) hero.yawTo = Math.atan2(keep[0], keep[1]); hero.hold = damp(hero.hold, poseHold, 4, dt) } else move(dt)
  tick(dt); if (flicker > 0) { flicker = Math.max(0, flicker - dt * 2.6); world.film.mOut.uniforms.ex.value = sets.MOODS.shore.exposure * (1 + (flicker > 0.7 || (flicker > 0.3 && flicker < 0.5) ? 1.1 : 0.15) * flicker * (world.reduced ? 0.2 : 1)) }
  hero.update(dt, world.time, wind); for (const f of others) f.update(dt, world.time, wind); bits.tick(dt); dust.tick(dt); sparks.tick(dt); camera(dt); world.follow(hero.pos); world.render(dt); input.endFrame()
  for (let i = waits.length - 1; i >= 0; i--) { const w = waits[i]; w.t -= dt; if (w.f()) { waits.splice(i, 1); w.r(true) } else if (w.t <= 0) { waits.splice(i, 1); w.r(false) } }
}
async function main() {
  ui.voice = (text, id) => { const k = id ?? LINES[text]; return k ? sound.speak(k, k[0] === 'o' ? 0.12 : k[0] === 'c' ? 0.7 : k[0] === 'n' ? 0.22 : 1.1) : 0 }
  const begin = $('begin') as HTMLButtonElement; $('mute').onclick = () => { $('mute').textContent = sound.toggle() ? 'Sound off' : 'Sound on' }; $('ideas').onclick = () => { $('ideatext').hidden = !$('ideatext').hidden }
  await Promise.all([loadKit(), document.fonts.ready])
  prints = new Prints(); bits = new Bits(260, scanned('worn_rock_natural_01', { tint: '#9aa0a8', macro: 0.4 })); dust = new Puff(420, '#c9d2dc', 0.34, false, 0.25); sparks = new Puff(420, '#ff9a3d', 0.03, true, 0.7)
  hero = await new Figure({ cloak: '#75604f', lamp: 'lit', sword: true }).build(); hero.onStep = () => { sound.play('step'); if (!soft) return; foot = -foot; const c = Math.cos(hero.yaw), q = Math.sin(hero.yaw), x = hero.pos.x + c * 0.1 * foot + q * 0.12, z = hero.pos.z - q * 0.1 * foot + c * 0.12, y = groundY(x, z); prints.add(x, y, z, hero.yaw, 0); dust.burst(new V(x, y + 0.04, z), world.mood === sets.MOODS.sloth ? 5 : 2, 0.32, 0.07, 0.5) }
  await enter('shore', sets.shoreY, {}); const set = await sets.buildShore(world); warp(0, -27); let idle = true; tick = (dt) => set.kn.tick(dt)
  shot([0.15, 0.95, -20.5], [0, 4.6, -60], 26, [-0.25, 1.35, -24.0], [0, 4.2, -60], 6); camera(0, true); world.follow(hero.pos); try { await world.renderer.compileAsync(world.scene, world.cam) } catch { /* compiled on first frame */ } last = performance.now(); requestAnimationFrame(frame)
  void ui.fade(false, 1800); begin.disabled = false; begin.textContent = 'Carry the lamp'; document.title = 'The Sevenfold'; if (TEST) Object.assign(window, { READY: 1 })
  const from = Q.get('realm'); if (!TEST) await new Promise<void>((r) => (begin.onclick = () => r())); sound.start(); sound.recorded = true; sound.setMood('shore'); for (const c of ['unlit', 'shore', 'hook', 'wail', 'face'] as const) void sound.score.load(c); sound.voices.preload(''); ui.show('title', false); ui.show('touch', true); idle = false; void idle
  await ui.fade(true, 700)
  const order = ['shore', 'sloth', 'greed', 'wrath', 'self', 'dawn'], go = Math.max(0, order.indexOf(from ?? 'shore'))
  if (go > 1 && TEST) for (const [realm, label, excuse, answer] of [['sloth', 'Sloth', 'was tired', 'my mother stopped asking'], ['greed', 'Greed', 'earned it', 'no'], ['wrath', 'Wrath', 'had no choice', 'my father']] as const) if (order.indexOf(realm) < go) ledger.push({ realm, label, excuse, answer, facts: 'walked past people', truth: '', q: '' })
  if (go <= 0) await shore(set); else given = { name: 'the assignment', steps: ['Open the file', 'Write one bad line', 'Fix that line', 'Ask one person', 'Send it'] }
  if (go <= 1) await sloth(); if (go <= 2) await greed(); if (go <= 3) await wrath(); if (go <= 4) await self(); await dawn()
}
if (TEST) Object.assign(window, { G: { world, you, hero: () => hero, input, step, cam, ledger, weight } })
main().catch((e) => { console.error(e); $('begin').textContent = 'The lamp will not light. Please reload.' })
