import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { Sound } from './audio.js'
import { UI, freeze, life, pace, wait } from './ui.js'
import { air, Drift, mist, Prints, World, fetchNext, fetchRest, loading, type Quality, at, clamp, damp, flame, kit, loadKit, hole, many, rand, scanned, seeded, shaft, smooth, tex, weather } from './engine.js'
import { Figure } from './figure.js'
import { Walls } from './walls.js'
import { Carving, HookWall, type Cut } from './wall.js'
import ROLL from '../shared/credits.json'
import * as sets from './sets.js'
import { between, buildHome, DAWN7, HIGH, FIELD, GORGE, inside, LAKE, PIT, type Home } from './home.js'
import type { Thing } from './room.js'
import { rockGeo, rockMat } from './scatter.js'
import { WARM } from './snow.js'
import { beacon, Hill, Maw, Wave } from './dragon.js'
import { own as surface, plain } from './own.js'
import { lay, surface as thing, type Spot } from './things.js'
import { Resters } from './resters.js'
import { Chest, Gold, gorge, loadGreed, onBridge } from './greed.js'
import { Angler, glass, Ice, Line, MIRROR, mirrored, spot } from './envy.js'
import { field, Helm, loadWrath } from './wrath.js'
import { burn7, Clouds, court, Crown, ember, Gaze, high, HOLD, holder, loadMarble, petrify, plaque, Plinth, Rope, Shell, STEP7, Steps, TOWER, wound } from './pride.js'
import { LINES } from './lines.js'
import { KEEPERS, OTHER, PASSAGE, STONES, VESPER, WRITINGS, type Keeper } from '../shared/keepers.js'
import * as oracle from './oracle.js'
import { PLAIN, THINGS, isThing, looksRandom, tidy } from '../shared/picks.js'
import type { RealmId } from '../shared/rules.js'

type Mix = Parameters<import('./score.js').Score['only']>
const music = (m: Mix[0], o?: Mix[1]) => sound.score?.only(m, o), hush = (s: number) => sound.score?.hush(s), sting = (c: 'hook' | 'wail', l?: number, k?: number) => void sound.score?.sting(c, l, k)
const V = THREE.Vector3, Q = new URLSearchParams(location.search), TEST = Q.has('test')
/** Without WebGL 2 there is nothing to show. Say so, and say what to do. */
{ const g = document.createElement('canvas').getContext('webgl2'); if (!g) { document.body.classList.add('nogl'); document.getElementById('nogl')!.hidden = false; throw new Error('WebGL 2 is not available') } g.getExtension('WEBGL_lose_context')?.loseContext() }
const sound = new Sound(), ui = new UI(), world = new World(document.getElementById('stage') as HTMLCanvasElement, sound, ui), input = world.input
const $ = (id: string) => document.getElementById(id)!

// ---------------------------------------------------------------- what the player likes. Kept in this browser
const TASTE = 'the-sevenfold-settings', taste = { mouse: 1, volume: 1, text: 1, calm: world.reduced, graphics: 'auto' as Quality }
try { const t = JSON.parse(localStorage.getItem(TASTE) ?? '{}') as Partial<typeof taste>; for (const k of ['mouse', 'volume', 'text'] as const) if (typeof t[k] === 'number' && isFinite(t[k])) taste[k] = t[k]; if (typeof t.calm === 'boolean') taste.calm = t.calm; if (['auto', 'high', 'medium', 'low'].includes(t.graphics as string)) taste.graphics = t.graphics as Quality } catch { /* nothing kept yet */ }
function liked(save = true) { sound.volume(taste.volume); world.reduced = taste.calm; document.documentElement.style.setProperty('--sub', String(taste.text)); document.body.classList.toggle('calm', taste.calm); if (save) try { localStorage.setItem(TASTE, JSON.stringify(taste)) } catch { /* a private window */ } }
for (const [k, show] of [['mouse', (v: number) => `${v.toFixed(1)}×`], ['volume', (v: number) => `${Math.round(v * 100)}%`], ['text', (v: number) => `${Math.round(v * 100)}%`]] as const) { const e = document.getElementById(`s-${k}`) as HTMLInputElement, o = e.nextElementSibling as HTMLElement, put = () => { o.textContent = show(taste[k]); e.style.setProperty('--at', `${((taste[k] - Number(e.min)) / (Number(e.max) - Number(e.min))) * 100}%`) }; e.value = String(taste[k]); put(); e.oninput = () => { taste[k] = Number(e.value); put(); liked() } }
{ const e = document.getElementById('s-calm') as HTMLInputElement; e.checked = taste.calm; e.onchange = () => { taste.calm = e.checked; liked() } } liked(false)
const LEVEL = ['High', 'High, fewer pixels', 'Medium', 'Medium, lighter', 'Low, richer', 'Low', 'Lowest']
/** Graphics: the player decides, or the game does. The picture behind the menu changes at once, so the choice can be seen. */
function graphics() { ($('gfxnow') as HTMLElement).textContent = taste.graphics === 'auto' ? `Now: ${LEVEL[world.level]}` : taste.graphics === 'low' ? 'Same light, fewer details' : '' }
{ const e = document.getElementById('s-gfx') as HTMLSelectElement; e.value = taste.graphics; world.choose(taste.graphics); e.onchange = () => { taste.graphics = e.value as Quality; world.choose(taste.graphics); liked(); graphics(); stale = true } }

// ---------------------------------------------------------------- the player
let hero!: Figure
const you = { x: 0, z: 0, vx: 0, vz: 0, vy: 0, y: 0, speed: 1, locked: true, heavy: 0, /** 1 on ice */ slip: 0, stun: 0, guard: 0, face: null as number | null, minX: -4, maxX: 4, minZ: -100, maxZ: 6 }
let groundY = (_x: number, _z: number) => 0, tick: (dt: number) => void = () => {}, wind = new V(1.6, 0, 1.2)
let posts: { x: number; z: number; r: number; on: () => boolean }[] = [], bound: null | ((x: number, z: number, ox: number, oz: number) => [number, number]) = null
const solid = (x: number, z: number, rad: number, on = () => true) => posts.push({ x, z, r: rad, on })
let blocks: { z: number; r: number; on: () => boolean }[] = []
/** Buildings: nobody walks into them, and the eye never looks out of one. */
let houses: { x: number; z: number; w: number; d: number }[] = []
/** How far a straight line from a to b gets before it meets a building, 0 to 1. */
function clear(ax: number, az: number, bx: number, bz: number, m: number) {
  let free = 1
  for (const h of houses) { let t0 = 0, t1 = 1; for (const [a, b, c, r] of [[ax, bx, h.x, h.w / 2 + m], [az, bz, h.z, h.d / 2 + m]]) { const d = b - a; if (Math.abs(d) < 1e-6) { if (Math.abs(a - c) > r) t1 = -1 } else { const p = (c - r - a) / d, q = (c + r - a) / d; t0 = Math.max(t0, Math.min(p, q)); t1 = Math.min(t1, Math.max(p, q)) } } if (t0 <= t1 && t0 < free) free = t0 }
  return free
}
const walls = new Walls()
const weight = { road: 0, roadLit: 0, ignored: 0, helped: 0, later: 0, coins: 0, blows: 0 }
interface Row { realm: RealmId; did: string; facts: string; truth: string }
const ledger: Row[] = []

// ---------------------------------------------------------------- the camera
const orbit = { yaw: 0, pitch: 0, idle: 9 }
let assist = true // the road pulls the eye back when you simply walk
/** The valley is open: nothing turns the eye except the player, and on a slope it looks up or down the slope. */
/** The new game. The old one is still there for comparing: ?old */
/** The first look at what comes next. It has its own address, so the full game never waits for it. */
const DRAGON = document.body.classList.contains('dragon')
let open7 = false
/** Who to keep in the picture during a fight, and how far to the side he may be. */
type Foeman = { x: number; z: number; slack: number; /** how far round to his side the eye stands, so the player's own back never hides him */ side?: number; /** one man alone: walking forward means walking at him */ lock?: boolean }
let watch: null | (() => Foeman | null) = null, flank = 1, flankT = 0, near1 = 0, met1 = false
const rival = { x: 0, z: 0 }, turnBy = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
/** Behind the player, a little above, and only a hand's width to the side. A fight steps back and to the side, so both are in the picture. */
const EYE = { dist: 4.6, side: 0.28, high: 2.1, aim: 1.86 }, FIGHT = { dist: 4.5, side: 0, high: 1.95, aim: 1.2 }
function stance(fight: boolean, dt: number, back = 0) { const e = fight ? FIGHT : EYE; for (const k of ['dist', 'side', 'high', 'aim'] as const) cam[k] = damp(cam[k], e[k] + (fight && (k === 'dist' || k === 'high') ? back * (k === 'dist' ? 1 : 0.45) : 0), 2.6, dt) }
const cam = { yaw: 0, pitch: 0, pos: new V(), look: new V(), ...EYE, shot: null as null | { p: THREE.Vector3; l: THREE.Vector3; k: number; p2?: THREE.Vector3; l2?: THREE.Vector3; t: number; d: number }, blend: 0 }
function shot(p: [number, number, number], l: [number, number, number], d = 0, p2?: [number, number, number], l2?: [number, number, number], k = 2.2) { cam.shot = { p: new V(...p), l: new V(...l), p2: p2 && new V(...p2), l2: l2 && new V(...l2), t: 0, d, k } }
const T4 = new V()
/** The giant under the snow: solid for feet and for the eye. And where the eye should turn when nobody moves the mouse. */
let rock7: null | ((x: number, z: number, y?: number) => boolean) = null, lead7: null | { x: number; z: number; t: number } = null
function camera(dt: number, snap = false) {
  const lk = you.locked ? 0 : 1, tx = input.turn.x, ty = input.turn.y, foe = lk && input.enabled ? watch?.() ?? null : null; input.turn.x = input.turn.y = 0; near1 = snap && !foe ? 0 : damp(near1, foe?.side ? 1 : 0, 3, dt); if (foe) { rival.x = foe.x; rival.z = foe.z; if (foe.lock && !met1) { orbit.yaw = cam.yaw = Math.atan2(you.x - foe.x, you.z - foe.z) + flank * (foe.side ?? 0); orbit.pitch = cam.pitch = 0; near1 = 1 } } met1 = !!foe?.lock // a fight begins with both of them in the picture
  if (lk && input.enabled) { // the mouse turns the world; walking sideways swings the camera round after you
    orbit.yaw -= tx * 0.0026 * taste.mouse; orbit.pitch = clamp(orbit.pitch + ty * 0.0021 * taste.mouse, -0.55, 0.62); orbit.idle = tx || ty ? 0 : orbit.idle + dt; const ax = input.axis()
    if (foe) { // in a fight the eye stays on the one who is about to swing, unless the player is looking somewhere on purpose
      const back = Math.atan2(you.x - foe.x, you.z - foe.z), a = foe.side ?? 0, rel = turnBy(orbit.yaw - back), room = (q: number) => walls.see(you.x, you.z, you.x + Math.sin(back + q * a) * cam.dist, you.z + Math.cos(back + q * a) * cam.dist)
      flankT -= dt; if (a && flankT < 0) { if (Math.abs(rel) > 0.3 && Math.abs(rel) < 2.2) flank = Math.sign(rel); if (room(-flank) > room(flank) + 0.25) { flank = -flank; flankT = 1.5 } } // whichever side the eye is already on, unless a wall is in the way there
      const off = turnBy(back + flank * a - orbit.yaw); if (orbit.idle > (a ? 0.2 : 0.5) && Math.abs(off) > foe.slack) orbit.yaw += (off - Math.sign(off) * foe.slack) * (1 - Math.exp(-3.4 * dt)); if (orbit.idle > 1) orbit.pitch = damp(orbit.pitch, 0, 0.8, dt)
    } else if (lead7 && (lead7.t -= dt) > 0 && orbit.idle > 0.12) { const o = turnBy(Math.atan2(you.x - lead7.x, you.z - lead7.z) - orbit.yaw); orbit.yaw += o * (1 - Math.exp(-2.1 * dt)); if (Math.hypot(you.vx, you.vz) < 0.5) hero.yawTo = Math.atan2(lead7.x - you.x, lead7.z - you.z) } else if (orbit.idle > 0.5) orbit.yaw -= ax.x * dt * (open7 ? 0.3 : 1.15)
    if (!input.can && input.fresh && Math.abs(input.look.x) > 0.86 && !TEST) orbit.yaw -= Math.sign(input.look.x) * (Math.abs(input.look.x) - 0.86) * dt * 9
    if (assist && !open7 && !foe && orbit.idle > 1.6 && ax.y < -0.3 && Math.abs(ax.x) < 0.2) { orbit.yaw = damp(orbit.yaw, Math.round(orbit.yaw / (Math.PI * 2)) * Math.PI * 2, 0.9, dt); orbit.pitch = damp(orbit.pitch, 0, 0.6, dt) } }
  const edge = input.can ? 0 : lk; cam.yaw = damp(cam.yaw, orbit.yaw - input.look.x * 0.35 * edge, 9, dt); cam.pitch = damp(cam.pitch, orbit.pitch + input.look.y * 0.3 * edge, 9, dt) // a loose cursor never turns the view, unless this browser cannot hold the mouse
  const c = Math.cos(cam.yaw), s = Math.sin(cam.yaw), p = new V(you.x + cam.side * c + cam.dist * s, hero.pos.y + cam.high + cam.pitch * 0.7, you.z - cam.side * s + cam.dist * c), l = new V(you.x - 9 * s, hero.pos.y + cam.aim - cam.pitch * 1.5, you.z - 9 * c); if (near1 > 0.01) { const d = Math.hypot(rival.x - you.x, rival.z - you.z), k = Math.min(0.5, 1.9 / (d || 1)); l.lerp(new V(you.x + (rival.x - you.x) * k, hero.pos.y + 1.15 - cam.pitch * 1.2, you.z + (rival.z - you.z) * k), near1) } // in a fight the eye looks between the two of them
  if (open7) l.y += clamp((groundY(l.x, l.z) - hero.pos.y) * 0.42, -3.2, 2.6)
  for (const b of posts) if (b.r > 0.9 && b.on()) { const dx = p.x - b.x, dz = p.z - b.z, d = Math.hypot(dx, dz), m = b.r + 0.35; if (d < m) { p.x = b.x + (dx / (d || 1)) * m; p.z = b.z + (dz / (d || 1)) * m } }
  p.y = Math.max(p.y, groundY(p.x, p.z) + 0.35)
  let kp = 7; let far1 = 1; if (rock7) for (let i = 1; i <= 7; i++) { const k = i / 7, x = you.x + (p.x - you.x) * k, z = you.z + (p.z - you.z) * k; if (rock7(x, z, hero.pos.y + 1.6 + (p.y - hero.pos.y - 1.6) * k - 0.3)) { far1 = Math.max(0.28, (i - 1) / 7); break } } const free = Math.min(open7 ? far1 : walls.see(you.x, you.z, p.x, p.z), houses.length ? clear(you.x, you.z, p.x, p.z, 0.3) : 1); if (free < 1) { p.set(you.x + (p.x - you.x) * free, Math.max(p.y, hero.pos.y + 1.9), you.z + (p.z - you.z) * free); kp = 16 } // the eye stays on this side of the stone
  if (cam.shot) { const q = cam.shot; q.t += dt; const e = q.d ? smooth(0, 1, q.t / q.d) : 0; p.copy(q.p); l.copy(q.l); if (q.p2) p.lerp(q.p2, e); if (q.l2) l.lerp(q.l2, e); kp = q.k }
  const k = snap ? 1 : 1 - Math.exp(-kp * dt); cam.pos.lerp(p, k); cam.look.lerp(l, k); world.cam.position.copy(cam.pos)
  const br = world.reduced ? 0 : 1, t = world.time; world.shake = Math.max(0, world.shake - dt * 1.8); const h = world.shake * world.shake * 0.22 * br
  world.cam.position.x += Math.sin(t * 0.7) * 0.02 * br + (Math.random() - 0.5) * h; world.cam.position.y += Math.sin(t * 1.1) * 0.014 * br + (Math.random() - 0.5) * h
  world.cam.lookAt(cam.look); if (open7) { world.cam.updateMatrixWorld(); hole.value.w = you.locked ? 0 : 1; T4.set(you.x, hero.pos.y + 1.1, you.z).applyMatrix4(world.cam.matrixWorldInverse); hole.value.set(T4.x, T4.y, T4.z, hole.value.w) }
  const o = world.film.mOut.uniforms, want = focus && world.film.useDof ? 1 : 0; o.dof.value = snap ? want * 1.1 : damp(o.dof.value, want * 1.1, 4, dt); if (o.dof.value < 0.01) o.dof.value = 0; if (focus) o.foc.value = world.cam.position.distanceTo(focus())
}

// ---------------------------------------------------------------- moving
/** While anyone is talking or a question is open, the player stands still, whatever is typed. */
const still = () => you.locked || talking || !input.enabled
function move(dt: number) {
  const a = input.axis(); let ax = 0, az = 0
  if (!still() && you.stun <= 0) { const foe = watch?.(), back = foe?.lock ? Math.atan2(you.x - foe.x, you.z - foe.z) : cam.yaw, yaw = Math.abs(turnBy(back - cam.yaw)) < 1.25 ? back : cam.yaw, c = Math.cos(yaw), s = Math.sin(yaw); ax = a.x * c + a.y * s; az = -a.x * s + a.y * c; const l = Math.hypot(ax, az); if (l > 1) { ax /= l; az /= l } if (stroll && !ax && !az) az = -1 }
  you.stun -= dt; const holding = !still() && !aloft && input.held.has('hold'); you.guard = damp(you.guard, holding ? 1 : 0, 10, dt); hero.hold = damp(hero.hold, Math.max(holding ? 0.9 : 0, poseHold), 8, dt)
  const sp = (open7 && inside(you.x, you.z) ? 1.75 : 5.4) * (input.held.has('run') && !holding ? 1.55 : 1) * you.speed * (1 - you.heavy * 0.62) * (holding ? 0.35 : 1) * (hero.striking ? 0.4 : 1)
  const grip = you.slip ? 3.4 : 8; you.vx = damp(you.vx, ax * sp, grip, dt); you.vz = damp(you.vz, az * sp, grip, dt)
  let [nx, nz] = walls.slide(you.x, you.z, clamp(you.x + you.vx * dt, you.minX, you.maxX), clamp(you.z + you.vz * dt, you.minZ, you.maxZ), 0.34)
  for (const b of blocks) if (b.on() && you.z > b.z && nz < b.z + b.r) { nz = Math.max(nz, b.z + b.r); you.vz *= 0.2 }
  for (const b of posts) if (b.on()) { const dx = nx - b.x, dz = nz - b.z, d = Math.hypot(dx, dz), m = b.r + 0.32; if (d < m) { nx = b.x + (dx / (d || 1)) * m; nz = b.z + (dz / (d || 1)) * m } }
  for (const h of houses) { const dx = nx - h.x, dz = nz - h.z, w = h.w / 2 + 0.34, d = h.d / 2 + 0.34; if (Math.abs(dx) < w && Math.abs(dz) < d) { if (w - Math.abs(dx) < d - Math.abs(dz)) nx = h.x + Math.sign(dx || 1) * w; else nz = h.z + Math.sign(dz || 1) * d } }
  if (rock7 && !rock7(you.x, you.z)) { if (rock7(nx, nz)) { if (!rock7(nx, you.z)) nz = you.z; else if (!rock7(you.x, nz)) nx = you.x; else { nx = you.x; nz = you.z } } }
  if (bound) [nx, nz] = bound(nx, nz, you.x, you.z)
  you.x = nx; you.z = nz; resting = Math.hypot(you.vx, you.vz) < 0.4 ? resting + dt : 0; const g = groundY(nx, nz)
  if (!still() && input.tapped('jump') && you.y <= 0.02 && you.stun <= 0) { you.vy = 4.6 - you.heavy * 1.6; sound.play('jump'); if (DRAGON && !hero.striking) hero.play('jump', { from: 0.12, speed: 1.25, fade: 0.08 }) } you.vy -= 12 * dt; you.y = Math.max(0, you.y + you.vy * dt); if (you.y === 0) you.vy = Math.max(0, you.vy)
  hero.pos.set(nx, g + you.y, nz); hero.floor = g; hero.ground = g; hero.vel.set(you.vx, 0, you.vz); if (holding && you.face !== null) hero.yawTo = you.face; else if (Math.hypot(ax, az) > 0.1 && Math.hypot(you.vx, you.vz) > 0.3) hero.yawTo = Math.atan2(ax, az)
}
let stroll = false // nobody has touched the keys for a while on the last road, so he walks on by himself
let poseHold = 0, focus: null | (() => THREE.Vector3) = null
/** What he has done once already. The full words appear the first time. After that a small mark is enough, and the words come back only if he stops and waits. */
const can = { light: false, wall: false, stop: false }; let resting = 0
const others: Figure[] = []
/** What to do now, always on screen, and where: every place that matters carries its name. */
type Place = { x: number; y?: number; z: number; label: string }
let quest: { text: string; at?: () => Place[] } | null = null
const setGoal = (text: string, at?: () => Place[]) => { quest = text ? { text, at } : null }
function guide() {
  if (words && !you.locked && !talking) ui.mark(...words); else ui.mark(''); words = null
  ui.cut = (you.locked || talking) && !solemn && input.enabled; document.body.classList.toggle('cut', ui.cut)
  const on = !!quest && !you.locked && !talking && input.enabled; ui.goal(on ? quest!.text : ''); document.body.classList.toggle('free', !you.locked && !talking && input.enabled)
  const c = world.cam, list = on && quest!.at ? quest!.at() : [], w = innerWidth, h = innerHeight; ui.places(list.slice(0, 3).map((q) => { const p = new V(q.x, q.y ?? groundY(q.x, q.z) + 3.4, q.z), d = Math.hypot(q.x - you.x, q.z - you.z), v = p.project(c); let x = v.x, y = v.y; const back = v.z > 1; if (back) { x = -x; y = -1 } const off = back || Math.abs(x) > 0.9 || y > 0.72 || y < -0.8; if (off) { const k = Math.max(Math.abs(x) / 0.9, y > 0 ? y / 0.72 : -y / 0.8, back ? 1 : 0.001); x /= Math.max(1, k); y /= Math.max(1, k); if (back && Math.abs(x) < 0.9) x = Math.sign(x || 1) * 0.9 } return { label: q.label, d: Math.round(d), x: ((x + 1) / 2) * w, y: ((1 - y) / 2) * h, turn: off ? (Math.abs(x) > 0.85 ? (x > 0 ? 0 : Math.PI) : y > 0 ? -Math.PI / 2 : Math.PI / 2) : null } }))
}
/** The keys at the bottom go away one by one, once he has used them. If he stays in one place for a long time they all come back. */
const keysUsed = [0, 0, 0, 0, 0, 0], KEYS_ENOUGH = [2.5, 1, 0.8, 0.9, 0.8, 1], anchor = { x: 0, z: 0, t: 0, goal: '' }, barKeys = [...document.querySelectorAll('#legend span')]
function bar(dt: number) {
  if (you.locked || talking || !input.enabled) return; const a = input.axis(), go = Math.hypot(a.x, a.y) > 0.1, g = quest?.text ?? ''
  ;[go, go && input.held.has('run'), Math.hypot(input.turn.x, input.turn.y) > 2, hero.striking, input.held.has('hold') && you.guard > 0.5, false].forEach((on, i) => { if (on) keysUsed[i] += dt }); if (can.light || met.size) keysUsed[5] = 1
  if (g !== anchor.goal || Math.hypot(you.x - anchor.x, you.z - anchor.z) > 5) { anchor.x = you.x; anchor.z = you.z; anchor.t = 0; anchor.goal = g } anchor.t += dt
  barKeys.forEach((q, i) => q.classList.toggle('used', keysUsed[i] >= KEYS_ENOUGH[i] && anchor.t < 40))
}
/** Put words beside something in the world. */
let words: null | [string, number, number, boolean, boolean] = null
const at3 = (p: THREE.Vector3, html: string, hot = false, tiny = false) => { const q = p.clone().project(world.cam), away = q.z > 1 ? -1 : 1; if (tiny && away < 0) return; words = [html, 0.5 + (q.x * away) / 2, away < 0 ? 0.72 : 0.5 - q.y / 2, hot, tiny] }
/** Put words beside someone's head. */
const beside = (f: Figure, html: string, hot = false, up = 0.35) => { if (!html) return; const p = f.face.clone(); p.y += up; at3(p.add(new V(1, 0, 0).applyQuaternion(world.cam.quaternion).multiplyScalar(0.95)), html, hot) }
/** Two bodies cannot stand in the same place. */
function shove(x: number, z: number, r = 0.95) { const dx = you.x - x, dz = you.z - z, d = Math.hypot(dx, dz) || 0.01; if (d < r) { you.x = x + (dx / d) * r; you.z = z + (dz / d) * r } }
function warp(x: number, z: number, yaw = Math.PI) { you.x = x; you.z = z; you.vx = you.vz = you.y = you.vy = 0; hero.place(x, groundY(x, z), z, yaw) }
async function walkTo(x: number, z: number, sp = 0.6) { // the game walks for a moment
  you.locked = true; await until(() => { const dx = x - you.x, dz = z - you.z, d = Math.hypot(dx, dz); if (d < 0.12) { auto = null; return true } auto = { x: (dx / d) * Math.min(1, d) * sp * 4.3, z: (dz / d) * Math.min(1, d) * sp * 4.3 }; return false }, 9)
  auto = null
}
let auto: { x: number; z: number } | null = null

// ---------------------------------------------------------------- waiting on the game clock
const waits: { f: () => boolean; r: (ok: boolean) => void; t: number }[] = []
const until = (f: () => boolean, max = Infinity) => new Promise<boolean>((r) => waits.push({ f, r, t: max }))
/** ?test&at=hill goes straight to the hill, to look at it again and again. */ let rushing = TEST && Q.has('at')
const QUICK = TEST && !Q.has('hands'), secs = (s: number) => { let t = 0; const e = world.time + (rushing ? 0.01 : QUICK ? s * 0.25 : s); return until(() => (t = world.time) >= e) }

/** A pause in a scene. Any key ends it. The big moments use secs() instead, and cannot be hurried. */
let hurried = 0; const beat = (s: number) => { const n = hurried; return until(() => hurried > n, QUICK ? s * 0.25 : s) }
let solemn = false
for (const k of ['keydown', 'pointerdown'] as const) addEventListener(k, (e) => { if ((e as KeyboardEvent).repeat || !ui.cut || paused || (e as KeyboardEvent).code === 'Escape' || (e.target as HTMLElement)?.closest?.('#menu, #mute')) return; if (ui.skip()) { hurried++; sound.voices?.stop() } })

// ---------------------------------------------------------------- effects
class Bits { // stone and marble breaking
  private m: THREE.InstancedMesh; private tone = new THREE.Color(); private p: { x: THREE.Vector3; v: THREE.Vector3; r: THREE.Euler; w: THREE.Vector3; s: number; t: number }[] = []; private i = 0; private o = new THREE.Object3D()
  constructor(n: number, mat: THREE.Material) { const g = new THREE.IcosahedronGeometry(1, 0); const a = g.attributes.position; for (let i = 0; i < a.count; i++) { const h = Math.sin(a.getX(i) * 91 + a.getY(i) * 57 + a.getZ(i) * 33) * 0.28 + 0.9; a.setXYZ(i, a.getX(i) * h, a.getY(i) * h * 0.7, a.getZ(i) * h) } g.computeVertexNormals(); this.m = new THREE.InstancedMesh(g, mat, n); this.m.frustumCulled = false; this.m.castShadow = true; this.m.userData.moves = true; for (let i = 0; i < n; i++) { this.p.push({ x: new V(0, -99, 0), v: new V(), r: new THREE.Euler(), w: new V(), s: 0, t: 9 }); this.m.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0)); this.m.setColorAt(i, this.tone.set('#ffffff')) } }
  /** Real small stones, once they are loaded. */
  real(g: THREE.BufferGeometry, mat: THREE.Material) { this.m.geometry = g; this.m.material = mat }
  /** A new place starts swept clean, so no piece of an old stone can stand in anyone's way. */
  add() { const none = new THREE.Matrix4().makeScale(0, 0, 0); this.p.forEach((q, i) => { q.t = 9; this.m.setMatrixAt(i, none) }); this.m.instanceMatrix.needsUpdate = true; world.scene.add(this.m) }
  burst(c: THREE.Vector3, n: number, size: number, power: number, spread = 1, tone = '#ffffff') { this.tone.set(tone); for (let k = 0; k < n; k++) { const j = this.i++ % this.p.length, q = this.p[j]; this.m.setColorAt(j, this.tone); q.x.copy(c).add(new V(rand(-1, 1) * spread, rand(-0.8, 0.8) * spread, rand(-0.3, 0.3))); q.v.set(rand(-1, 1), rand(0.2, 1.3), rand(-1, 0.5)).multiplyScalar(power); q.w.set(rand(-9, 9), rand(-9, 9), rand(-9, 9)); q.s = size * rand(0.35, 1); q.t = 0 } }
  tick(dt: number) { this.p.forEach((q, i) => { if (q.t > 6) return; q.t += dt; q.v.y -= 11 * dt; q.x.addScaledVector(q.v, dt); const g = groundY(q.x.x, q.x.z) + q.s * 0.4; if (q.x.y < g) { q.x.y = g; q.v.multiplyScalar(0.35); q.v.y = Math.abs(q.v.y) * 0.4; q.w.multiplyScalar(0.4) } q.r.x += q.w.x * dt; q.r.y += q.w.y * dt; this.o.position.copy(q.x); this.o.rotation.copy(q.r); this.o.scale.setScalar(q.s * (1 - smooth(4.5, 6, q.t))); this.o.updateMatrix(); this.m.setMatrixAt(i, this.o.matrix) }); if ((this.m.visible = this.p.some((q) => q.t <= 6))) this.m.instanceMatrix.needsUpdate = true }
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
  loaded = false; walls.clear(); ui.mark(''); ui.call(''); ui.count('', null); setGoal(''); brake = null; slow = 0; watch = null; ui.foe('', null); Object.assign(cam, EYE)
  for (const o of others.splice(0)) o.remove(); blocks = []; tick = () => {}; auto = null; cam.shot = null; focus = null; poseHold = 0; world.sky.u.stars.value = 0
  Object.assign(you, { speed: 1, heavy: 0, face: null, stun: 0, locked: true, minX: -4, maxX: 4, minZ: -200, maxZ: 6 }, look); world.clear(); groundY = y; hero.add(world.scene); hero.root.visible = hero.world.visible = halo.g.visible = true; hero.offYaw = 0; hero.bow = 0; hero.lamp = 1; hero.power = 1 + 0.09 * story.lights.length; input.flush()
  houses = []; rock7 = lead7 = null; bits.add(); prints.clear(); soft = place === 'shore' || place === 'sloth' || place === 'wrath'; prints.col.set(place === 'sloth' ? '#3a4a60' : '#0c0a09'); world.scene.add(dust.pts, sparks.pts, prints.mesh, halo.g, glint.m); sound.setMood(place === 'crossing' || place === 'void' ? 'self' : place === 'home' ? 'dawn' : place); sound.floor = place === 'sloth' ? 'snow' : place === 'greed' ? 'marble' : place === 'wrath' ? 'earth' : place === 'self' ? 'water' : place === 'crossing' ? 'hall' : 'stone'; posts = []; bound = null; folk.length = 0; marks.length = 0; orbit.yaw = orbit.pitch = 0; cam.yaw = 0; assist = place !== 'crossing'; input.fresh = false; input.look.x = input.look.y = 0; shatter.add()
}
async function other(look: ConstructorParameters<typeof Figure>[0], x: number, z: number, yaw: number) { const f = await new Figure(look).build(); f.add(world.scene); f.place(x, groundY(x, z), z, yaw); others.push(f); return f }
/** Compile and upload everything while the screen is still dark. */
let loaded = false
async function ready(box: Parameters<Walls['build']>[1] = you) { walls.build(world.scene, box, groundY); camera(0.016, true); world.follow(hero.pos); world.scene.updateMatrixWorld(); world.lamps(0); try { await world.renderer.compileAsync(world.scene, world.cam) } catch { /* the first frame will compile it */ } await secs(0.12); world.thin(); loaded = true }
async function care<T>(f: () => Promise<T>, plain: T): Promise<T> { const my = life.n; try { const v = await f(); return my === life.n ? v : await new Promise<T>(() => {}) } catch (e) { if (!(e instanceof oracle.Care)) throw e; ui.thinking(false); input.enabled = false; await ui.care(); input.enabled = true; return plain } }
async function ask(o: Parameters<UI['ask']>[0]) { input.enabled = false; input.free(); input.flush(); ui.hint(''); if (TEST && !Q.has('hands')) { await secs(1); input.enabled = true; const say = Q.get('say'); return say ? { text: say, i: -1 } : { text: o.options[0] ?? '', i: o.options.length ? 0 : -2 } } const a = await ui.ask(o); input.flush(); input.enabled = true; input.grab(); return a }
/** The same card everywhere: where the player is in the story, in words anyone can follow. Any key moves on. */
async function card(small: string, big: string, lines: string[], ms = 6500) { you.locked = true; ui.hint(''); await ui.card(small, big, lines, TEST ? 400 : ms) }

// ------------------------------------------------------------------ people off the path
interface Soul { f: Figure; k: Keeper; met: boolean; hailed: boolean }
const folk: Soul[] = [], told: { name: string; told: string }[] = [], met = new Set<string>(); let talking = false
async function keeper(id: keyof typeof KEEPERS, x: number, z: number, yaw: number) {
  const k = KEEPERS[id], f = await other({ cloak: k.cloak, lamp: 'dark', mask: true, cover: world.mood === sets.MOODS.sloth ? 0.7 : 0, coverCol: '#dfe8f2' }, x, z, yaw); f.bow = 0.35; solid(x, z, 0.45); if (met.has(id)) f.lamp = 1; folk.push({ f, k, met: met.has(id), hailed: false }); return f
}
/** Frame a face from beside the listener's shoulder. */
function face(f: Figure, side = 1, near = 1.5) { const h = f.face, dx = you.x - f.pos.x, dz = you.z - f.pos.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d; focus = () => f.face; shot([h.x + ux * near - uz * 0.42 * side, h.y - 0.02, h.z + uz * near + ux * 0.42 * side], [h.x, h.y - 0.06, h.z], 9, [h.x + ux * (near - 0.28) - uz * 0.3 * side, h.y + 0.02, h.z + uz * (near - 0.28) + ux * 0.3 * side], [h.x, h.y - 0.04, h.z], 7); camera(0, true) }
/** Look back at the one who is being asked. */
function mine(f: Figure) { const h = hero.face, dx = f.pos.x - you.x, dz = f.pos.z - you.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d; focus = () => hero.face; shot([h.x + ux * 1.35 + uz * 0.5, h.y + 0.02, h.z + uz * 1.35 - ux * 0.5], [h.x, h.y - 0.08, h.z], 6, [h.x + ux * 1.15 + uz * 0.4, h.y, h.z + uz * 1.15 - ux * 0.4], [h.x, h.y - 0.06, h.z], 7); camera(0, true) }
async function choose(who: string, text: string, opts: string[], voice?: string) { input.enabled = false; input.free(); input.flush(); if (voice) ui.voice('', voice); if (TEST && !Q.has('hands')) { await secs(1.4); input.enabled = true; return Number(Q.get('pick') ?? 1) } const i = await ui.choose(who, text, opts); input.flush(); input.enabled = true; input.grab(); return i }
function stage(on: boolean) { if (on && !talking) sound.play('talk'); talking = on; you.locked = on; ui.bars(on); ui.hint(''); if (!on) { cam.shot = null; focus = null } }
/** Both of them in the picture, always: over the shoulder of the one who listens, or from the side. The eye takes the side with more room. */
function both(f: Figure, a = 1, side = false) {
  const fx = f.pos.x, fz = f.pos.z, d = Math.hypot(you.x - fx, you.z - fz) || 0.01, ux = (you.x - fx) / d, uz = (you.z - fz) / d, mx = (you.x + fx) / 2, mz = (you.z + fz) / 2, y = hero.pos.y, W = 0.6 + d * 1.32, H = (f.face.y - y + 1.55) / 2 - 0.17
  const P = (u: number, p: number, h: number, q: number): [number, number, number] => [(side ? mx : you.x) + ux * u + uz * q * p, y + h, (side ? mz : you.z) + uz * u - ux * q * p], room = (q: number) => { const [x, , z] = side ? P(0.2, W, 0, q) : P(1.35, 0.95, 0, q); return walls.see(mx, mz, x, z) }
  if (room(-a) > room(a) + 0.15) a = -a; const k = Math.max(0.55, room(a)), L: [number, number, number] = side ? [mx, y + H, mz] : [fx + ux * 0.55 + uz * a * 0.1, y + 1.42, fz + uz * 0.55 - ux * a * 0.1]; focus = () => f.face
  if (side) shot(P(0.2 * k, W * k, H + 0.12, a), L, 9, P(0.05, W * 0.93 * k, H + 0.1, a), L, 3); else shot(P(1.35 * k, 0.95 * k, 1.74, a), L, 9, P(1.15 * k, 0.85 * k, 1.72, a), L, 3)
  camera(0, true)
}
/** Two people who talk stand a step apart, so neither blocks the view of the other. */
function apart(x: number, z: number, gap = 2.1) { const dx = you.x - x, dz = you.z - z, d = Math.hypot(dx, dz) || 0.01; if (d >= gap) return; let nx = clamp(x + (dx / d) * gap, you.minX, you.maxX), nz = clamp(z + (dz / d) * gap, you.minZ, you.maxZ); if (bound) [nx, nz] = bound(nx, nz, you.x, you.z); warp(nx, nz, hero.yaw) }
async function converse(s: Soul) {
  const { f, k } = s; stage(true); auto = null; apart(f.pos.x, f.pos.z); const back = hero.yawTo; hero.yawTo = Math.atan2(f.pos.x - you.x, f.pos.z - you.z); f.yawTo = hero.yawTo + Math.PI; f.bow = 0; sting('hook', 0.4, 0.9)
  both(f, 1); if (!s.hailed) { s.hailed = true; await ui.say(k.greet, 3000, k.name) }
  both(f, -1, true); const i = await choose(k.name, k.ask, k.choices.map((c) => c.say), k.id === 'b' ? 'b4' : k.id + 2), c = k.choices[i]; told.push({ name: k.name, told: c.told })
  mine(f); await beat(1.1); both(f, 1); hush(1.2); await ui.say(c.reply, 3200, k.name)
  f.lamp = 1; sound.play('light'); for (let n = 0; n < 24; n++) sparks.burst(f.lantern!.position.clone().lerp(hero.lantern!.position, n / 24), 2, 0.4, 0.06, 0.6); s.met = true; met.add(k.name.toLowerCase()); weight.helped++
  both(f, -1, true); await ui.say(k.clue, 3400, k.name); hero.yawTo = back; stage(false); toast(`${k.name}${k.sin ? `, who was ${k.sin === 'The one who obeyed' ? 'only following orders' : k.sin}` : ''}. Keepers found: ${met.size} of 5`)
}
let toastT = 0; function toast(t: string) { ui.hint(t); ui.owner = 'toast'; toastT = 5 }
// ------------------------------------------------------------------ writing only the lamp can show
const marks: { m: THREE.Mesh; k: number; done: boolean; t: string }[] = [], seenMarks = new Set<string>()
function writing(t: string, x: number, y: number, z: number, ry: number, w = 2.6) { const m = carved(t, w, w * 0.55, 'rgba(12,14,18,.5)', 'rgba(235,242,255,.0)', 130), q = m.material as THREE.MeshStandardMaterial; q.opacity = 0.0; q.emissiveIntensity = 0; m.position.set(x, y, z); m.rotation.y = ry; world.scene.add(m); marks.push({ m, k: 0, done: seenMarks.has(t), t }) }
function around(dt: number) {
  if (ui.owner === 'toast') { toastT -= dt; if (toastT < 0) { ui.owner = ''; ui.hint('') } }
  for (const q of marks) { const d = Math.hypot(q.m.position.x - you.x, q.m.position.z - you.z), want = q.done && d < 9 ? 0.55 : d < 5 ? (you.guard > 0.5 ? 1 : 0.13) : 0; q.k = damp(q.k, want, want > q.k ? 1.6 : 2.5, dt); const a = q.m.material as THREE.MeshStandardMaterial; a.opacity = Math.min(1, q.k * 1.2); a.emissiveIntensity = q.k * 2.6; q.m.visible = q.k > 0.01
    if (you.guard > 0.5 && d < 5 && Math.random() < dt * 24) sparks.burst(q.m.position.clone().add(new V(rand(-1, 1), rand(-0.5, 0.5), 0)), 1, 0.3, 0.1, 0.5); if (!q.done && q.k > 0.86) { q.done = true; can.wall = true; seenMarks.add(q.t); sound.play('light'); sting('hook', 0.3); toast(`Writing on the wall. ${seenMarks.size} of 8`) } }
  if (talking || you.locked) return; let near: Soul | null = null, best = 3.1
  for (const s of folk) { const dx = you.x - s.f.pos.x, dz = you.z - s.f.pos.z, d = Math.hypot(dx, dz); if (d < 7.5) { s.f.yawTo = Math.atan2(dx, dz); s.f.bow = damp(s.f.bow, 0, 2, dt); if (!s.met && !s.hailed && d < 6.2) { s.hailed = true; sting('hook', 0.35, 0.94); void ui.say(s.k.greet, 3400, s.k.name) } } if (!s.met && d < best) { best = d; near = s } }
  if (!near && !words) { const q = marks.find((m) => !m.done && Math.hypot(m.m.position.x - you.x, m.m.position.z - you.z) < 4.6); if (q) { const full = !can.wall || resting > 0.8; at3(q.m.position.clone().setY(q.m.position.y - 0.9), you.guard > 0.4 ? 'Keep holding' : full ? '{hold}hold to read the wall' : '{hold}', false, !full && you.guard <= 0.4) } }
  if (near) { beside(near.f, `{hold}talk to ${near.k.name}`); if (input.tapped('hold')) void converse(near) }
}
// ------------------------------------------------------------------ the stones: one small step each, with its words cut into it
interface Stone { g: THREE.Group; x: number; z: number; hp: number; up: number; to: number; dead: boolean; text: string; big: number; shake: number; hit: number; glow: THREE.Group; ink: number }
let slab: THREE.Material | null = null, ice: THREE.Material | null = null, block: THREE.BufferGeometry | null = null
const wide = (s: Stone) => !s.dead && s.up > 0.4
/** On the hill the small steps are frozen into it: stone under old ice, with a light inside that wants to get out. */
function frozen() {
  if (ice) return ice; const m = surface(new THREE.MeshStandardMaterial({ map: tex('dark_rock_02_d', true), normalMap: tex('dark_rock_02_n') }), { tint: '#93a9bd', sat: 0.35, val: 1.15, dirt: 0.7, dirtCol: '#0d1218', wear: 0.6, wearCol: '#c3d2e0', frost: 0.75, snow: 1, rough: 0.34, normal: 1.7, rim: 2.2 }), was = m.onBeforeCompile, key = m.customProgramCacheKey.call(m)
  m.onBeforeCompile = (sh, r) => { was.call(m, sh, r); sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', ` { float a=texture2D(tNoise,vWP.xy*.055+vWP.z*.03).r, v=(1.-smoothstep(.002,.022,abs(a-.5))); outgoingLight+=vec3(1.,.47,.15)*(v*.9*smoothstep(.52,.74,n1*.6+n2*.4)+.20*smoothstep(.35,.8,n2))*(.75+.25*sin(time*1.1+vWP.x))*(1.-cv)*(1.-fr*.6); }\n#include <opaque_fragment>`) }; m.customProgramCacheKey = () => key + '|ice'; return (ice = m)
}
const iced = () => (block ??= plain(kit.slab.clone(), 205, 140))
function mkStone(text: string, x: number, z: number, big = 1): Stone {
  const skin = open7 ? frozen() : (slab ??= scanned('dark_rock_02', { tint: '#a9b0b8', cover: 0.85, coverCol: '#e8eef6', macro: 0.6, normal: 1.3 })); const g = new THREE.Group(), m = new THREE.Mesh(open7 ? iced() : kit.slab, skin); m.castShadow = m.receiveShadow = true; const t = carved(text, 2.3, 1.35); t.position.set(0, 2.32, 0.36); g.add(m, t); g.scale.setScalar(1.3 * big); g.position.set(x, -9, z); g.userData.moves = true
  const glow = shaft(new V(x, 26, z), new V(0, -1, 0), 1.6, 27, '#ffb468', big > 1 || open7 ? 0 : 0.13); world.scene.add(g, glow); return { g, x, z, hp: big > 1 ? 4 : 3, up: 0, to: 0, dead: false, text, big, shake: 0, hit: 0, glow, ink: 1 }
}
/** New words burn their way into a stone. */
function recarve(s: Stone, text: string) { s.g.children[1].removeFromParent(); const t = carved(text, 2.3, 1.35), m = t.material as THREE.MeshStandardMaterial; t.position.set(0, 2.32, 0.36); m.opacity = 0; m.emissiveIntensity = 0; s.g.add(t); s.text = text; s.ink = 0 }
/** It rises when you come near and shakes when it is hit. True when you are close enough to hit it. */
function stand(s: Stone, dt: number): boolean {
  const d = Math.hypot(you.x - s.x, you.z - s.z), gy = groundY(s.x, s.z); if (!s.dead && s.to === 0 && d < 13 && s.big === 1) { s.to = 1; sound.play('rise'); world.shake = Math.max(world.shake, 0.45) }
  s.up = damp(s.up, s.dead ? 0 : s.to, 3.2, dt); s.shake = Math.max(0, s.shake - dt * 4); s.g.position.set(s.x + Math.sin(world.time * 60) * s.shake * 0.06, gy - 0.25 - (1 - s.up) * 4.6 * s.big, s.z); s.g.visible = s.up > 0.02 && !s.dead; s.glow.visible = !s.dead
  if (s.ink < 1) { s.ink = Math.min(1, s.ink + dt / 1.5); const m = (s.g.children[1] as THREE.Mesh).material as THREE.MeshStandardMaterial; m.opacity = smooth(0, 0.35, s.ink); m.emissiveIntensity = 2.2 + 11 * Math.sin(Math.PI * Math.min(1, s.ink * 1.05)); if (Math.random() < dt * 70) sparks.burst(new V(s.x + rand(-1.1, 1.1) * s.big, gy + rand(2.2, 3.7) * s.big, s.z + 0.5), 2, 0.7, 0.05, 0.3) }
  if (s.to && s.up < 0.9 && !s.dead && Math.random() < dt * 60) { dust.burst(new V(s.x + rand(-1.4, 1.4), gy + 0.3, s.z + 0.3), 3, 0.9, 0.2, 0.8); bits.burst(new V(s.x + rand(-1.4, 1.4), gy + 0.2, s.z + 0.4), 1, 0.12, 2) }
  return !s.dead && s.up > 0.5 && d < (open7 ? 4.7 : 3.8) * (s.big > 1 ? 1.15 : 1)
}
/** The two things you can do to it, written where you are looking. */
const tag = (n: Stone) => at3(new V(n.x + 1.9 * n.big, groundY(n.x, n.z) + 2.5 * n.big, n.z + 0.4), n.big > 1 ? '{hit}click to hit it' : '{hit}click to hit it<small>or walk past, and leave it for later</small>')
/** One blow. */
function chip(n: Stone, broken: () => void) {
  hero.strike(); hero.yawTo = Math.atan2(n.x - you.x, n.z - you.z); sound.play('swing'); sound.effort('swing'); after(0.19, () => { if (n.dead) return; n.hp--; n.hit++; n.shake = 1; const last = n.hp <= 0, gy = groundY(n.x, n.z), sg = Math.sign(you.z - n.z) || 1, c = new V(n.x + rand(-0.6, 0.6), gy + 1.7, n.z + 0.5 * sg); impact(last ? 0.2 : 0.08, last ? 1 : 0.65); world.shake = 0.6; sound.play('stone'); bits.burst(c, 14, 0.15 * n.big, 3.4); dust.burst(c, 18, 1.6, 0.3); sparks.burst(c, 26, 3.6, 0.1); shatter.crack(new V(n.x, 0, n.z), 1.3 * n.big, n.hit, gy - 0.25)
    if (last) { n.dead = true; n.up = 0; world.shake = 1; sound.play('break'); shatter.burst(new V(n.x, 0, n.z), gy - 0.2, 1.3 * n.big, new V(you.x, 0, you.z)); bits.burst(c, 60, 0.26 * n.big, 6, 1.1); dust.burst(c, 90, 3.2, 1.2); sparks.burst(c, 90, 5, 0.6, 0.6); ui.flash('warm'); broken() } })
}
// ------------------------------------------------------------------ stone that truly comes apart
class Shatter {
  g = new THREE.Group(); private p: { m: THREE.Mesh; v: THREE.Vector3; w: THREE.Vector3; c: THREE.Vector3; rad: number }[] = []; private t = 99; private ring: THREE.Mesh; private light = new THREE.PointLight('#ffb468', 0, 26, 1.5); private cracks: THREE.Mesh; private cc = document.createElement('canvas'); private ct: THREE.CanvasTexture
  constructor(mat: THREE.Material) {
    this.g.userData.moves = true; const NX = 4, NY = 6, W = 1.32, H = 3.36, rx = (i: number, j: number) => { const e = i === 0 || i === NX, top = j / NY, arch = top > 0.62 ? Math.sqrt(Math.max(0.02, 1 - ((top - 0.62) / 0.4) ** 2)) : 1; return (((i / NX) * 2 - 1) * W + (e ? 0 : Math.sin(i * 7.1 + j * 3.7) * 0.2)) * arch }, ry = (i: number, j: number) => (j === 0 ? 0 : (j / NY) * H + (j === NY ? 0 : Math.sin(i * 5.3 + j * 9.1) * 0.17))
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const q = [[rx(i, j), ry(i, j)], [rx(i + 1, j), ry(i + 1, j)], [rx(i + 1, j + 1), ry(i + 1, j + 1)], [rx(i, j + 1), ry(i, j + 1)]], cx = q.reduce((a, b) => a + b[0], 0) / 4, cy = q.reduce((a, b) => a + b[1], 0) / 4, sh = new THREE.Shape(q.map(([a, b]) => new THREE.Vector2(a - cx, b - cy))), g = new THREE.ExtrudeGeometry(sh, { depth: 0.5, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.04, bevelSegments: 1 }); g.translate(0, 0, -0.25); const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; this.g.add(m); this.p.push({ m, v: new V(), w: new V(), c: new V(cx, cy, 0), rad: 0.24 }) }
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffb870').multiplyScalar(3), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); this.cc.width = 512; this.cc.height = 700; this.ct = new THREE.CanvasTexture(this.cc)
    this.cracks = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 3.4).translate(0, 1.7, 0), new THREE.MeshBasicMaterial({ map: this.ct, color: new THREE.Color('#ffa24a').multiplyScalar(2.6), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })); this.g.visible = false }
  add() { this.t = 99; this.g.visible = this.ring.visible = this.cracks.visible = false; this.light.intensity = 0; world.scene.add(this.g, this.ring, this.light, this.cracks) }
  /** The pieces are real stones, each as big as the piece it stands for. The ring of light stays away: on a slope it would cut into the snow. */
  real(geo: (i: number) => THREE.BufferGeometry, mat: THREE.Material) { this.soft = true; this.p.forEach((q, i) => { q.m.geometry.computeBoundingBox(); const b = q.m.geometry.boundingBox!.getSize(new V()), g = geo(i).clone(); g.center(); if (i % 2) g.rotateY(Math.PI / 2); if (i % 3 === 1) g.rotateZ(Math.PI / 2); g.computeBoundingBox(); const c = g.boundingBox!.getSize(new V()); g.scale((b.x * 1.2) / c.x, (b.y * 1.25) / c.y, (b.z * 1.25) / c.z); q.m.geometry = g; q.m.material = mat }) }
  private soft = false
  /** Light finds its way out a little further with every blow. */
  crack(at: THREE.Vector3, scale: number, n: number, y: number) { const x = this.cc.getContext('2d')!; if (n === 1) x.clearRect(0, 0, 512, 700); const grow = (a: number, b: number, d: number, len: number, w: number) => { x.lineWidth = w; x.beginPath(); x.moveTo(a, b); for (let i = 0; i < len; i++) { d += rand(-0.55, 0.55); a += Math.cos(d) * 17; b += Math.sin(d) * 17; x.lineTo(a, b); if (w > 1.5 && Math.random() < 0.2) { x.stroke(); grow(a, b, d + rand(-1.2, 1.2), len * 0.5, w * 0.6); x.lineWidth = w; x.beginPath(); x.moveTo(a, b) } } x.stroke() }; x.strokeStyle = '#fff'; x.shadowColor = '#fff'; x.shadowBlur = 9; const cx = 256 + rand(-90, 90), cy = 330 + rand(-90, 90); for (let i = 0; i < 4 + n; i++) grow(cx, cy, (i / (4 + n)) * 6.28 + rand(-0.3, 0.3), 7 + n * 5, 3.6); this.ct.needsUpdate = true; this.cracks.visible = true; this.cracks.scale.setScalar(scale); this.cracks.position.set(at.x, y, at.z + 0.38 * scale); this.light.position.set(at.x, y + 1.8, at.z + 1.3); this.light.intensity = 26 * n }
  hide() { this.cracks.visible = false; if (this.t > 9) this.light.intensity = 0 }
  burst(at: THREE.Vector3, y: number, scale: number, from: THREE.Vector3) { this.t = 0; this.g.visible = this.ring.visible = true; this.cracks.visible = false; this.g.position.set(0, 0, 0); const dir = at.clone().sub(from).setY(0).normalize(); for (const q of this.p) { q.m.position.set(at.x + q.c.x * scale, y + q.c.y * scale, at.z); q.m.rotation.set(0, 0, 0); q.m.scale.setScalar(scale); const k = 1.6 + Math.random() * 3.4, out = new V(q.c.x * 1.5, (q.c.y - 1.2) * 0.9 + 1.2, 0); q.v.copy(dir).multiplyScalar(k * 1.3).add(out.multiplyScalar(rand(0.7, 1.5))); q.w.set(rand(-5, 5), rand(-4, 4), rand(-5, 5)); q.rad = 0.22 * scale } this.ring.position.set(at.x, y + 0.25, at.z); this.light.position.set(at.x, y + 1.6, at.z); this.light.intensity = this.soft ? 380 : 900; if (this.soft) this.ring.visible = false }
  tick(dt: number) { if (this.t > 60) return; this.t += dt; const e = this.t; if (this.soft && e >= 7) { if (e > 50) this.t = 50; for (const q of this.p) q.m.position.y = groundY(q.m.position.x, q.m.position.z) + q.rad * 0.7 } // the hill breathes, and they breathe with it
    this.ring.scale.setScalar(1 + e * 15); (this.ring.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.8 - e * 1.1); if (e > 0.8) this.ring.visible = false; this.light.intensity = damp(this.light.intensity, 34, 3.4, dt)
    if (e < 7) for (const q of this.p) { q.v.y -= 12 * dt; q.m.position.addScaledVector(q.v, dt); const g = groundY(q.m.position.x, q.m.position.z) + q.rad * 0.7; if (q.m.position.y < g) { if (q.v.y < -2.4) dust.burst(q.m.position.clone().setY(g), 2, 0.6, 0.2); q.m.position.y = g; q.v.y = Math.abs(q.v.y) > 1.4 ? Math.abs(q.v.y) * 0.24 : 0; q.v.x *= 0.62; q.v.z *= 0.62; q.w.multiplyScalar(0.5); if (Math.abs(q.v.y) < 0.1) { q.w.set(0, 0, 0); q.m.rotation.x = damp(q.m.rotation.x, Math.round(q.m.rotation.x / Math.PI - 0.5) * Math.PI + Math.PI / 2, 9, dt) } } q.m.rotation.x += q.w.x * dt; q.m.rotation.y += q.w.y * dt; q.m.rotation.z += q.w.z * dt } }
}
let shatter!: Shatter

/** The kneeling. Hold the lamp out to share the light. Nothing tells you when you ignored them. */
function pleaders(k: sets.Kneelers, opt: { on?: (i: number) => void }) {
  const t = k.spots.map(() => 0), done = k.spots.map(() => false), seen = k.spots.map(() => false); let near = -1
  return { done, count: () => done.filter(Boolean).length, get near() { return near }, tick(dt: number) {
    near = -1; let best = 2.9; k.lamps.forEach((p, i) => { const d = Math.hypot(p.x - you.x, p.z - you.z); if (!done[i] && d < best) { best = d; near = i } if (d < 4) seen[i] = true })
    if (near >= 0 && you.guard > 0.6) { t[near] += dt; if (Math.random() < dt * 30) sparks.burst(hero.lantern!.position.clone().lerp(k.lamps[near], Math.random()), 1, 0.25, 0.05, 0.6); if (t[near] > 0.9) { done[near] = true; k.light(near); weight.helped++; sound.play('light'); can.light = true; sparks.burst(k.lamps[near].clone().setY(k.lamps[near].y + 0.3), 26, 1.3, 0.1, 0.9); opt.on?.(near) } }
    if (near >= 0 && !you.locked) { const full = !can.light || resting > 0.8, l = k.lamps[near].clone(); if (you.guard > 0.4) at3(l.setY(l.y + 1.1), 'Keep holding'); else at3(l.setY(l.y + (full ? 1.1 : 0.62)), full ? '{hold}hold to light the lamp' : '{hold}', false, !full) } k.tick(dt) }, ignored: () => done.filter((d, i) => !d && seen[i]).length }
}

// ================================================================ The Ash Shore
let given: oracle.Stones = oracle.NOTHING, stonesReady: Promise<unknown> = Promise.resolve()
/** "my DBMS assignment" is said back as "your DBMS assignment". Anything harder to turn around is quoted as it was typed. */
const yours = (t: string) => (/\b(i|i'm|i've|me|mine|myself|we|our)\b/i.test(t) ? `“${t}”` : /\bmy\b/i.test(t) ? t.replace(/\bmy\b/gi, 'your') : /^(the|a|an|\w{2,}ing)\b/i.test(t) ? t[0].toLowerCase() + t.slice(1) : `“${t}”`)
/** Has he come in through the city gate? Not when a test starts further on. */
const cameIn = () => story.first !== ''
/** What has happened on the way, for everyone who remembers it later. */
const story = { first: '' as '' | 'broken' | 'left' | 'freed', chose: '', lights: [] as string[], gate: false, road: [] as number[] }
/** The lights that people gave away. They stay with you, and circle you, so you can always see what you have done. */
class Halo {
  g = new THREE.Group(); private s = Array.from({ length: 7 }, () => { const f = flame(0.26, 0, '#ffc27a'); f.visible = false; this.g.add(f); return f }); private from: THREE.Vector3 | null = null; private fly = 1
  give(name: string, from: THREE.Vector3) { if (story.lights.includes(name)) return; story.lights.push(name); this.from = from.clone(); this.fly = 0; hero.power = 1 + 0.09 * story.lights.length; sound.play('light'); toast(`${name} gave you ${name === 'The child' ? 'a' : 'her'} light. You carry ${story.lights.length} of 7`) }
  tick(dt: number, t: number) { const n = story.lights.length; this.fly = Math.min(1, this.fly + dt / 1.6); this.s.forEach((f, i) => { f.visible = i < n; if (!f.visible) return; const a = t * 0.75 + (i / Math.max(3, n)) * Math.PI * 2, r = 0.72 + 0.07 * Math.sin(t * 0.9 + i * 2), p = new V(hero.pos.x + Math.cos(a) * r, hero.pos.y + 1.32 + 0.22 * Math.sin(t * 1.15 + i * 1.9), hero.pos.z + Math.sin(a) * r); (f.material as THREE.ShaderMaterial).uniforms.p.value = 5
    if (i === n - 1 && this.from && this.fly < 1) { const e = this.fly * this.fly * (3 - 2 * this.fly), q = this.from.clone().lerp(p, e); q.y += Math.sin(Math.PI * e) * 1.1; p.copy(q); (f.material as THREE.ShaderMaterial).uniforms.p.value = 9; sparks.burst(p, 1, 0.25, 0.04, 0.2) } else if (Math.random() < dt * 1.6) sparks.burst(p, 1, 0.08, 0.02, 0.15); f.position.copy(p) }) }
}
let halo!: Halo
/** A man you fight is lit from the front, on the side you see him from, and has a cold edge behind him. */
class FoeLight {
  key = new THREE.PointLight('#ffb070', 0, 9, 1.5); rim = new THREE.PointLight('#a9c6ff', 0, 14, 1.4); private on = 0
  constructor() { world.scene.add(this.key, this.rim) }
  at(f: THREE.Vector3, on: number, dt: number) { this.on = damp(this.on, on, 3, dt); const dx = you.x - f.x, dz = you.z - f.z, d = Math.hypot(dx, dz) || 0.01, ux = dx / d, uz = dz / d, q = flank; this.key.position.set(f.x + ux * 1.1 + uz * q * 1.25, f.y + 1.75, f.z + uz * 1.1 - ux * q * 1.25); this.key.intensity = this.on * 11 * (0.95 + 0.05 * Math.sin(world.time * 12)); this.rim.position.set(f.x - ux * 1.7 - uz * q * 1.1, f.y + 2.6, f.z - uz * 1.7 + ux * q * 1.1); this.rim.intensity = this.on * 42 }
}
/** A star of light runs up the blade. It is the only warning he gives. */
class Glint {
  private u = { k: { value: 0 }, s: { value: 1 } }; m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: this.u, vertexShader: 'varying vec2 vU; uniform float s; void main(){ vU=uv; vec4 v=modelViewMatrix*vec4(0.,0.,0.,1.); v.xy+=position.xy*s; gl_Position=projectionMatrix*v; }', fragmentShader: 'varying vec2 vU; uniform float k; void main(){ vec2 q=(vU-.5)*2.; float r=length(q); float h=exp(-abs(q.y)*30.)*smoothstep(1.,0.,abs(q.x)),v=exp(-abs(q.x)*30.)*smoothstep(1.,0.,abs(q.y)); gl_FragColor=vec4(vec3(1.,.84,.6)*(h+v+exp(-r*r*20.)*1.3)*k*5.,1.); }' }))
  private f: Figure | null = null; private t = 9
  constructor() { this.m.renderOrder = 9; this.m.frustumCulled = false }
  on(f: Figure) { this.f = f; this.t = 0 }
  tick(dt: number) { this.t += dt; const e = this.t / 0.5, b = this.f?.blade; this.m.visible = e < 1 && !!b; if (!this.m.visible) return; b!.updateWorldMatrix(true, false); this.m.position.copy(b!.localToWorld(new V(0, -0.15 - 0.75 * Math.min(1, e * 1.6), 0))); this.u.k.value = Math.sin(Math.PI * e); this.u.s.value = 0.3 + 0.65 * Math.sin(Math.PI * e) }
}
let glint!: Glint
/** The smallest beginning of anything, in words an old stone could carry. */
const FIRST = 'Sit down to it'
const capital = (s: string) => s.replace(/^[“"]?./, (c) => c.toUpperCase())
/** Who, what and why, in three pictures and three sentences. Any key moves on. */
let wall!: HookWall, dark!: THREE.Scene // the wall with the eight hooks, in a small scene of its own
/** Stands far enough back that all eight hooks fit, whatever the shape of the window. */
const whole = () => Math.max(7.7, 5.7 / (0.4245 * world.cam.aspect) + 0.6)
let opened = false
/** The opening. The title is already in the stone, and the light finds it. No names here: they stand at the end. Any key ends all of it at once. */
async function prologue() {
  const W = wall, calm = world.reduced, t0 = world.time, was = tick; let over = false, k = 0; opened = true
  const K = (e: Event) => { const q = e as KeyboardEvent; if (paused || q.repeat || q.code === 'Escape' || (e.target as HTMLElement)?.closest?.('#menu, #mute')) return; over = true }, to = async (t: number) => { await until(() => over || world.time - t0 >= t); return over }
  you.locked = true; hero.offYaw = 0; world.stage = dark; W.morning(0); W.flare(0.12); W.lamps.forEach((q, i) => { q.on = q.to = 0; q.g.visible = i < 7 }); tick = (dt) => { was(dt); W.tick(dt, world.time, calm) }; const drift = <T>(v: T) => (calm ? undefined : v)
  addEventListener('keydown', K); addEventListener('pointerdown', K)
  await (async () => {
    // seven lamps, one after another. The light goes over the letters
    void ui.say('Long ago the city had eight keepers, one for each night of the lamp.', 5000); shot([-2.35, 1.3, 5.3], [-2.0, 1.22, 0], 6.8, drift([-0.35, 1.3, 5.0]), drift([-0.2, 1.22, 0]), 9); camera(0, true); sound.gust(1.6); void ui.fade(false, 500)
    if (calm) W.lamps.forEach((q, i) => { q.on = q.to = i < 7 ? 1 : 0 }); for (k = 0; k < 7; k++) { if (await to(0.2 + k * 0.5)) return; W.lamps[k].to = 1; if (!calm) sound.play('wick') }
    if (await to(6.6)) return
    // the eighth hook
    void ui.say('One of them said: obviously, one night changes nothing.', 4600); shot([4.5, 1.4, 3.1], [3.2, 1.45, 0], 4.6, [5.2, 1.5, 1.62], [4.12, 1.66, 0.06], 9); W.flare(0.5); camera(0, true)
    if (await to(11.7)) return; sound.still(1.0); if (await to(12.4)) return
    const d = whole(); shot([0.35, 1.75, d + 0.25], [0.35, 2.3, 0], 4, drift([0.35, 1.75, d]), undefined, 9); camera(0, true); sting('hook', 0.95, 1)
    for (k = 0; k < 20; k++) { W.flare(0.5 + (k / 19) * 3.7); if (await to(12.4 + (calm ? 0 : k * 0.035))) return }
    if (await to(14.4)) return; void ui.say('The sun has not moved since. You carry the last light.', 4800)
    for (k = 6; k >= 0; k--) { if (await to(14.6 + (6 - k) * 0.14)) return; W.lamps[k].to = 0; W.flare(4 * (k / 7)); if (!calm) sound.play('puff') } if (await to(15.8)) return
  })()
  removeEventListener('keydown', K); removeEventListener('pointerdown', K); tick = was; world.stage = null; if (over) { ui.hush(); sound.voices.stop() } return over
}
async function shore(set: Awaited<ReturnType<typeof sets.buildShore>>) {
  const again = story.first !== '' // picked up again after the stone
  you.minX = -2.9; you.maxX = 2.9; warp(0, story.gate ? -83 : again ? -22 : 3); for (const q of set.fires) q.now = q.to = 0
  const sela = await other({ cloak: '#8d6b4c', pose: 'kneel', lamp: 'dark' }, 1.3, -17.7, 0.25), he = await other({ cloak: '#b9b3aa', lamp: 'dark', mask: true, armour: true, sword: true, fighter: true }, 0, -55, 0), child = await other({ cloak: '#8a5a3c', scale: 0.64, pose: 'kneel' }, 2.0, -82.4, -0.5)
  he.opacity(0); he.frozen = true; const lit = (i: number) => { const z = set.kn.lamps[i].z; for (const q of set.fires) if (!q.to && Math.abs(q.at.z - z) < 9) catchFire(q) }, catchFire = (q: sets.Fire) => { q.to = 1; sound.play('light'); sparks.burst(q.at, 40, 2.2, 0.3, 0.8); world.shake = Math.max(world.shake, 0.25) }
  const pl = pleaders(set.kn, { on: (i) => { story.road.push(i); lit(i) } }); let part: 'sealed' | 'ask' | 'thing' | 'step' | 'done' | 'left' = again ? 'done' : 'sealed', tFlash = 4, one: Stone | null = null, big: Stone | null = null, spoke = story.gate ? 2 : 0, seen = story.gate, gated = story.gate, through = story.gate, rising: Figure | null = null, extra: null | ((dt: number) => void) = null; const beams: { m: THREE.Group; t: number }[] = []
  if (again) { sela.kneel = 1e-4; sela.lamp = 1 }
  const onward = () => setGoal('Go through the gate, and take his three excuses away', () => [{ x: 0, y: 7, z: -95, label: 'The gate' }])
  const road = () => story.gate ? onward() : setGoal(seen ? 'Follow the man in the mask' : 'Walk to the city gate', () => [{ x: 0, y: 7, z: -95, label: 'The gate' }])
  /** Walking past it was also an answer. It waits further on, and it has grown. */
  const leave = (s: Stone) => { story.first = 'left'; part = 'left'; s.dead = true; shatter.hide(); weight.later++; sound.play('later'); ui.call('You walked past it. It will wait for you, and it will be bigger.', 'loud'); unsay(4.5); sela.place(1.5, groundY(1.5, -71), -71, 0.25); big = mkStone('Later', 0, -68, 1.45); blocks.push({ z: -68, r: 1.2, on: () => wide(big!) }); road() }
  /** The stone has to know whose it is. The words are burned into it while you watch. */
  const own = async (s: Stone) => {
    const gy = groundY(s.x, s.z), k = s.big, front = Math.sign(you.z - s.z) || 1; hush(2); shot([s.x - 1.9, gy + 1.5, s.z + 5.0 * front], [s.x + 0.15, gy + 2.5 * k, s.z], 8, [s.x - 1.4, gy + 1.75, s.z + 4.3 * front], [s.x + 0.1, gy + 2.7 * k, s.z], 4)
    void ui.say('Everything people leave for later turns to stone here. This one is yours.', 5200, '', 'n60'); await beat(3.4)
    const o = { kicker: 'This stone is yours', question: 'What is one thing you keep putting off?', help: 'Say it, and it is written here. The whole game is about this one thing.', options: THINGS.map((t) => t.say), own: 'Something else', skip: null, button: 'Write it in the stone', placeholder: 'For example: my maths homework' }
    let a = await ask(o); if (a.i === -1 && !isThing(a.text)) a = await ask({ ...o, help: 'Name one real thing, in a few words. For example: “my maths homework”.', open: true })
    const t = THINGS[a.i], mine = a.text.replace(/^(i (keep|kept|always) (putting|put) off|i put off)\s+/i, '').replace(/[.!]+$/, '').trim(), plain: oracle.Stones = t ? { ...oracle.NOTHING, name: t.name, steps: t.steps } : { ...oracle.NOTHING, name: isThing(mine) ? yours(mine) : oracle.NOTHING.name }
    given = plain; stonesReady = care(() => oracle.stones(t ? t.say : plain.name === oracle.NOTHING.name ? null : mine, plain), plain).then((q) => { given = t ? { ...q, name: t.name, steps: t.steps } : plain.name[0] !== '“' && plain.name.split(' ').length < 7 && plain.name !== oracle.NOTHING.name ? { ...q, name: plain.name } : q }) // their own words, when they already fit the sentence
    recarve(s, capital(t ? t.name : isThing(mine) ? mine : 'The thing you put off').slice(0, 60)); s.shake = 0.8; world.shake = 0.8; sound.play('rise'); sting('hook', 0.5, 0.9); await beat(2.6)
    cam.shot = null; you.locked = false; part = 'thing'; setGoal('Break the stone, one small step at a time', () => [{ x: s.x, z: s.z, label: 'Your stone' }]); ui.call('Too big to break at once. {hit} Break off one small step.', 'loud')
  }
  const blow = (s: Stone) => {
    if (part === 'step') { chip(s, () => void win(s)); return }
    if (part !== 'sealed' && part !== 'left' && part !== 'thing') return
    const thing = part === 'thing', c = new V(s.x + rand(-0.4, 0.4), groundY(s.x, s.z) + 1.8, s.z + 0.6 * (Math.sign(you.z - s.z) || 1)); hero.strike(); hero.yawTo = Math.atan2(s.x - you.x, s.z - you.z); sound.play('swing'); sound.effort('swing'); ui.call('')
    if (!thing) { part = 'ask'; you.locked = true; setGoal(''); after(0.19, () => { s.shake = 1; impact(0.17, 1.2); world.shake = 1; sound.play('guard'); sound.play('stone'); sparks.burst(c, 80, 4.6, 0.15); dust.burst(c, 16, 1.4, 0.3) }); after(0.95, () => void own(s)) } // the first blow does nothing at all
    else { part = 'step'; after(0.19, () => { s.shake = 1; impact(0.16, 1); world.shake = 0.9; sound.play('stone'); sound.play('break'); bits.burst(c, 46, 0.22 * s.big, 5, 1.1); dust.burst(c, 60, 2.6, 0.9); sparks.burst(c, 60, 4.4, 0.4); s.hp = 2; s.hit = 0; s.g.scale.setScalar(1.3 * s.big * 0.84); recarve(s, FIRST); ui.call('One small step. {hit} Break it.', 'loud') }) }
  }
  /** The first thing that goes right. What was shut in comes out, the road catches fire lamp by lamp, and someone gets up. */
  const win = async (s: Stone) => {
    const left = story.first === 'left'; story.first = left ? 'freed' : 'broken'; part = 'done'; you.locked = true; ui.call(''); setGoal(''); slow = 0.9; const beam = shaft(new V(s.x, 48, s.z), new V(0, -1, 0), 3.6, 50, '#ffcf98', 1.5); world.scene.add(beam); beams.push({ m: beam, t: 0 }); ui.flash('light')
    music({ dawn: 0.62 }, { from: 6, fade: 1.6 }); shot([you.x + 2.0, 1.0, you.z + 3.2], [s.x, 4.2, s.z], 2.6, [you.x + 1.7, 1.5, you.z + 3.8], [s.x, 5.6, s.z - 4], 9); camera(0, true); await beat(1.7)
    const list = set.fires.filter((q) => !q.to || left).sort((a, b) => Math.abs(a.at.z - s.z) - Math.abs(b.at.z - s.z)); shot([1.9, 3.3, s.z + 5.5], [0, 2.6, s.z - 34], 4.4, [1.2, 4.2, s.z + 2.0], [0, 2.4, s.z - 44], 7); camera(0, true); for (const q of list) { catchFire(q); await beat(0.55) } await beat(0.9)
    const x = clamp(s.x + 1.1, -2.6, 2.6), z = s.z + 1.0; warp(x - 1.3, z - 0.4, Math.atan2(sela.pos.x - x + 1.3, sela.pos.z - z + 0.4)); stage(true); rising = sela; sela.lamp = 0; apart(sela.pos.x, sela.pos.z, 2.0); hero.yawTo = Math.atan2(sela.pos.x - you.x, sela.pos.z - you.z); sela.yawTo = hero.yawTo + Math.PI; both(sela, 1); await beat(0.9)
    await ui.say(left ? 'I heard you walk past. Everyone does. You are the first one who came back.' : 'You broke it. Nobody ever breaks them.', left ? 5000 : 3400, 'Sela', left ? 's4' : 's1'); both(sela, -1, true); await ui.say('I sat down behind it for one night. How long was that?', 4200, 'Sela', 's2'); both(sela, 1)
    sela.lamp = 1; sound.play('light'); void ui.say('Take my light. I was saving it for later.', 4000, 'Sela', 's3'); await beat(1.1); halo.give('Sela', sela.lantern!.position); await beat(3.2); stage(false); sela.yawTo = -0.6; music({ unlit: 0.42 }, { tone: 9000, fade: 6 }); road(); keep('shore')
  }
  /** He walks ahead, and wherever he has been it is dark. */
  const appear = async () => {
    seen = true; stage(true); ui.hush(); hush(2.6); const y = groundY(0, -52); he.frozen = false; he.opacity(1); he.place(0, y, -52, 0); he.hold = 0; const lit = set.fires.filter((q) => q.to).sort((a, b) => a.at.z - b.at.z)
    shot([you.x + 0.8, hero.pos.y + 1.75, you.z + 2.3], [0, y + 1.7, -52], 3, [you.x * 0.3 + 0.35, y + 1.75, you.z - 5], [0, y + 1.6, -52], 5); camera(0, true); sting('hook', 0.95, 0.84); await beat(1.5)
    const drink = (from: THREE.Vector3) => { for (let k = 0; k < 26; k++) sparks.burst(from.clone().lerp(he.lantern!.position, k / 26), 2, 0.35, 0.12, 0.1) }; let lift = 1; extra = (dt) => { he.hold = damp(he.hold, lift, 5, dt); he.lamp = damp(he.lamp, 0, 2.4, dt) }
    for (const q of lit) { q.to = 0; he.lamp = 0.9; sound.play('fade'); drink(q.at); world.shake = 0.3; await beat(0.5) } face(he, 1, 1.75); await beat(0.5)
    if (story.first === 'left') await ui.say('You left it. Good.', 2200, 'The Other', 'o27'); await ui.say('One night changes nothing.', 3000, 'The Other', 'o20'); lift = 0; shot([0.9, y + 1.8, -44.5], [0, y + 1.2, -56], 3, [0.7, y + 1.7, -45.5], [0, y + 1.1, -62], 5); camera(0, true); const t0 = world.time; extra = (dt) => { he.hold = damp(he.hold, 0, 5, dt); he.yawTo = Math.PI; if (world.time - t0 > 0.5) { he.vel.set(0, 0, -5.2); he.pos.z -= 5.2 * dt; he.pos.y = he.floor = he.ground = groundY(0, he.pos.z) } }; await beat(2.2)
    dust.burst(he.chest, 60, 1.2, 0.8, 0.6); extra = null; he.vel.set(0, 0, 0); he.opacity(0); he.frozen = true; stage(false); road(); music({ shore: 0.55 }, { from: 40, fade: 6 })
  }
  /** The gate: a child who waits, and the man who will not let anyone in. */
  const follow = (dt: number) => { const dx = you.x + 0.9 - child.pos.x, dz = you.z + 1.7 - child.pos.z, d = Math.hypot(dx, dz), v = d > 0.7 ? Math.min(6, d * 2) : 0; child.vel.set((dx / (d || 1)) * v, 0, (dz / (d || 1)) * v); child.pos.x += child.vel.x * dt; child.pos.z += child.vel.z * dt; child.pos.y = child.floor = child.ground = groundY(child.pos.x, child.pos.z); if (v > 0.3) child.yawTo = Math.atan2(child.vel.x, child.vel.z) }
  if (story.gate) { child.place(1.4, groundY(1.4, -81), -81, Math.PI); child.kneel = 1e-4; extra = follow }
  const atGate = async () => {
    gated = true; stage(true); setGoal(''); ui.hush(); rising = child; apart(child.pos.x, child.pos.z, 1.9); hero.yawTo = Math.atan2(child.pos.x - you.x, child.pos.z - you.z); child.yawTo = hero.yawTo + Math.PI; both(child, 1); await beat(0.8)
    await ui.say('Are you him? No. He had a light like that.', 3800, 'The child', 'c5'); both(child, -1, true); await ui.say('He is a keeper, and it was his night. He told me to wait here. Five minutes, he said.', 5800, 'The child', 'c6')
    const i = await choose('The child', 'What do you say?', ['How long ago was that?', 'What was his name?', 'I will find him.']); both(child, 1); await ui.say(['Before it got dark.', 'I forgot it. I said it every day, and then one day it was gone.', 'That is what he said, too.'][i], 4000, 'The child', ['c7', 'c8', 'c9'][i])
    const y = groundY(0, -90); he.frozen = false; he.opacity(1); he.place(0, y, -90, 0); hush(2); sting('hook', 0.95, 0.84); shot([1.7, 1.5, -80.2], [0, 2.2, -90], 3, [1.1, 1.5, -82.4], [0, 1.9, -90], 6); camera(0, true); void ui.say('He is back. The one who puts out the lights.', 3400, 'The child', 'c10'); await beat(3); child.place(3.7, groundY(3.7, -79.4), -79.4, Math.PI - 0.5); watch = () => (you.locked ? null : { x: he.pos.x, z: he.pos.z, slack: 0.06, side: 0.74, lock: true }); stage(false)
    const f = duel(he, -86.2, 5.4), l1 = new FoeLight(); extra = (dt) => { f.tick(dt); l1.at(he.pos, 0.8, dt) }; setGoal('Do not let him send you away'); await until(() => f.over); watch = null; extra = null; ui.call(''); setGoal(''); f.end(); await secs(0.9)
    // what he stands on, written in the air around him
    stage(true); you.guard = 0; warp(0, -83.6, Math.PI); he.release(0.3); he.place(0, groundY(0, -87), -87, 0); he.ready = 0; hero.ready = hero.brace = 0; both(he, 1); await ui.say('You can stop my sword. You cannot stop me.', 3600, 'The Other', 'o21'); const base = groundY(0, -87), W = ([['Later', -87.3, 2.72, 1.9], ['I wanted something else more', -85.2, 3.1, 2.7], ['It is their fault', -83.2, 2.66, 1.9]] as const).map(([w, z, h, s]) => { const m = carved(w, s, s * 0.42, 'rgba(0,0,0,0)', 'rgba(0,0,0,0)', 190); m.position.set(0.9, base + h, z); m.rotation.y = -Math.PI / 2; (m.material as THREE.MeshStandardMaterial).opacity = 0; world.scene.add(m); return m })
    focus = null; shot([-5.9, base + 1.45, -85.0], [0, base + 1.95, -85.2], 8, [-5.3, base + 1.55, -85.2], [0, base + 2.0, -85.2], 9); camera(0, true); let shown = 0; extra = () => W.forEach((m, k) => { const q = m.material as THREE.MeshStandardMaterial; q.opacity = damp(q.opacity, k < shown ? 1 : 0, 6, 1 / 60); q.emissiveIntensity = 3 + Math.sin(world.time * 5 + k * 2) * 0.7 })
    for (const [k, w] of (['Later.', 'I wanted something else more.', 'It is their fault.'] as const).entries()) { shown = k + 1; sound.play('plate'); world.shake = 0.35; await ui.say(w, 1900, 'The Other', `o2${k + 2}`) } face(he, 1, 1.7); await ui.say('As long as you need those, you need me.', 4200, 'The Other', 'o25'); shot([1.5, base + 1.6, -81.4], [0, base + 1.5, -88], 3, [1.2, base + 1.6, -82.4], [0, base + 1.4, -92], 5); camera(0, true)
    shown = 0; he.yawTo = Math.PI; const t0 = world.time, was = extra; extra = (dt) => { was(dt); if (world.time - t0 > 0.35) { he.vel.set(0, 0, -5); he.pos.z -= 5 * dt; he.pos.y = he.floor = he.ground = groundY(0, he.pos.z) } }; await beat(1.9); extra = null; W.forEach((m) => world.scene.remove(m)); he.opacity(0); he.frozen = true; ui.flash('warm'); sound.play('bell'); child.place(1.7, groundY(1.7, -81.9), -81.9, 0)
    apart(child.pos.x, child.pos.z, 1.9); hero.yawTo = Math.atan2(child.pos.x - you.x, child.pos.z - you.z); child.yawTo = hero.yawTo + Math.PI; both(child, 1); await ui.say('Can I walk with you? It is dark behind.', 3800, 'The child'); stage(false); bound = null; through = true
    extra = follow; story.gate = true; onward(); keep('shore')
  }
  tick = (dt) => { if (watch) set.kn.tick(dt); else pl.tick(dt); sets.burn(set.fires, dt, world.time); tFlash -= dt; if (tFlash < 0) { tFlash = rand(9, 17); flicker = 1; if (Math.random() < 0.8) after(rand(0.7, 2.2), () => sound.play('thunder')) }
    for (const b of beams) { b.t += dt; const k = b.t < 0.4 ? b.t / 0.4 : Math.max(0.14, 1 - (b.t - 0.4) / 5); b.m.traverse((o) => { const u = ((o as THREE.Mesh).material as THREE.ShaderMaterial)?.uniforms; if (u?.col) { o.userData.c ??= u.col.value.clone(); u.col.value.copy(o.userData.c).multiplyScalar(k) } }) }
    if (rising && rising.kneel > 1e-4) rising.kneel = Math.max(1e-4, rising.kneel - dt / 1.1); extra?.(dt); if (extra && !you.locked && !through) stance(true, dt); else stance(false, dt)
    if (!one && part === 'sealed' && you.z < 0) { const s = (one = mkStone('Later', 0, -15)); solid(0, -15, 1.25, () => wide(s)); setGoal('A stone blocks the road. Break it', () => [{ x: 0, z: -15, label: 'The stone' }]) }
    if (big && big.to === 0 && you.z < -54) { big.to = 1; world.shake = 1; sound.play('rise'); sting('hook', 0.7); ui.call('This is the stone you walked past. It is bigger now. {hit} Hit it.', 'loud') }
    for (const s of [one, big]) if (s && stand(s, dt) && !you.locked) { at3(new V(s.x + 1.9 * s.big, groundY(s.x, s.z) + 2.5 * s.big, s.z + 0.4), part === 'sealed' && s.big === 1 ? '{hit}click to hit it<small>or walk past it</small>' : '{hit}click to hit it'); if (input.tapped('strike') && !hero.striking) blow(s) }
    if (one && !one.dead && part === 'sealed' && you.z < -20) leave(one)
    if (!seen && (part === 'done' || part === 'left') && you.z < -28 && !you.locked) void appear()
    if (spoke === 0 && seen && you.z < -33 && !talking) { spoke = 1; void ui.say('These are the ones who said tomorrow.', 4200) } if (spoke === 1 && pl.count() > 0) { spoke = 2; void ui.say('It costs you nothing. That is why it is easy to forget.', 4200) }
    if (!gated && you.z < -77.5 && !you.locked && !(big && wide(big))) void atGate() }
  await ready(); music({ unlit: 0.42 }, { tone: 9000, fade: 6 })
  if (again) { camera(0, true); void ui.fade(false, 900) } else if (opened || (await prologue())) { cam.shot = null; camera(0, true); void ui.fade(false, 600) } else { shot([1.3, 1.05, -0.1], [-0.1, 1.42, 3], 1.6, [0.95, 1.3, 0.7], [-0.05, 1.5, 3], 9); camera(0, true); await beat(1.3) } cam.shot = null; you.locked = false; road()
  await until(() => through && you.z < -90.5); you.locked = true; setGoal(''); weight.road = set.kn.spots.length; weight.roadLit = pl.count(); sound.play('bell'); void walkTo(0, -97, 0.9); shot([1.3, 1.5, -86.4], [0, 3.2, -96], 0, undefined, undefined, 1.6); await stonesReadyOr(); await beat(1.6); ui.flash('light'); await ui.fade(true, 700)
}
/** His first fight with you. It teaches one thing: light stops his sword, and a sword does not. It cannot be lost. */
function duel(he: Figure, MID: number, R: number) {
  let ox = he.pos.x, oz = he.pos.z, kx = 0, kz = 0, mode: 'near' | 'wind' | 'hit' | 'reel' = 'near', t = 1.1, stops = 0, misses = 0, own = 0, lastHold = -9, late = 0, side = 1, shown = false; const QUICK = 1.1, dist = () => Math.hypot(you.x - ox, you.z - oz) || 0.01
  let ring = Math.max(R, Math.hypot(you.x, you.z - MID)) // nobody is pulled into the ring: it closes behind you as you walk in
  bound = (x, z) => { const d = Math.hypot(x, z - MID); ring = Math.max(R, Math.min(ring, d + 0.02)); return d <= ring ? [x, z] : [(x / d) * ring, ((z - MID) / d) * ring + MID] }
  const stopped = () => { stops++; misses = 0; hero.play('blocked', { fade: 0.04 }); sound.play('guard'); sound.effort('hold'); world.shake = 0.8; impact(0.12, 1.1); sparks.burst(hero.lantern!.position, 70, 4, 0.1); ui.flash('warm'); const d = dist(); kx = ((ox - you.x) / d) * 9; kz = ((oz - you.z) / d) * 9; mode = 'reel'; t = 1.3; he.play('gut', { speed: 0.95, fade: 0.05 }); ui.call(stops < 2 ? 'Your light stopped his sword. Once more.' : '', 'loud') }
  const struck = () => { misses++; world.shake = 1; impact(0.1, 1); hero.play('hit', { speed: 1.3, fade: 0.05 }); const d = dist(); you.vx += ((you.x - ox) / d) * 7; you.vz += ((you.z - oz) / d) * 7; ui.flash('hurt'); sound.play('hurt'); sound.effort('hurt'); you.stun = 0.35; ui.call('He hit you. Hold {block} when he swings.', 'loud') }
  /** A sword cannot hurt a reflection. */
  const land = () => { if (mode === 'reel' && stops > 1) return; own++; const at = hero.chest, d = dist(), p = hero.face.clone().project(world.cam); impact(0.2, 1.3); world.shake = 1.2; sound.play('plate'); for (let n = 0; n <= 28; n++) sparks.burst(he.chest.lerp(at, n / 28), 3, 0.5, 0.05, 0.3); hero.play('hit', { speed: 1.1, fade: 0.04 }); you.vx += ((you.x - ox) / d) * 9; you.vz += ((you.z - oz) / d) * 9; ui.pop('You hurt yourself', (p.x + 1) / 2, (1 - p.y) / 2 - 0.05, 'bad'); ui.flash('hurt'); sound.play('hurt'); sound.effort('hurt'); you.stun = 0.35; ui.call(own === 1 ? 'You hit him, and it hurt you. Hold {block} when he swings.' : 'Your sword only hurts you. Hold {block} when he swings.', 'loud') }
  return { get over() { return stops >= 2 }, end() { bound = null }, tick(dt: number) {
    const dx = you.x - ox, dz = you.z - oz, d = Math.hypot(dx, dz) || 0.01; let vx = 0, vz = 0; t -= dt; hero.ready = damp(hero.ready, 1, 7, dt); hero.brace = damp(hero.brace, you.guard > 0.3 ? 1 : 0, 14, dt); he.ready = damp(he.ready, 1, 5, dt); you.face = Math.atan2(-dx, -dz)
    if (input.held.has('hold')) lastHold = world.time; if (late > 0) { late -= dt; if (world.time - lastHold < 0.05) { late = 0; stopped() } else if (late <= 0) struck() }
    if (mode === 'near') { if (d > 2.5) { const s = Math.min(3.4, (d - 1.9) * 2.4); vx = (dx / d) * s; vz = (dz / d) * s } else { vx = (-dz / d) * side; vz = (dx / d) * side; if (d < 1.7) { vx -= dx / d; vz -= dz / d } } if (t < 0 && d < 2.9) { const [name, at] = SWINGS[stops % 2]; mode = 'wind'; t = QUICK * (misses > 1 ? 1.4 : 1); he.play(name, { speed: at / t, fade: 0.14 }); sound.play('warn'); glint.on(he) } }
    else if (mode === 'wind') { if (d > 1.8) { const s = Math.min(6, (d - 1.7) * 6); vx = (dx / d) * s; vz = (dz / d) * s }
      if (!shown && t < QUICK * 0.5) { shown = true; const back = Math.atan2(dx, dz); if (Math.abs(turnBy(cam.yaw - back)) < 0.45) { orbit.yaw = cam.yaw = back + flank * 0.74; camera(0, true) } /* he is never hidden behind you in the one moment that matters */ let held = 0, waited = 0; hush(1); ui.call('Hold {block}. Your light stops his sword.', 'stop'); brake = (real) => { waited += real; held = input.held.has('hold') ? held + real : 0; if (held < 0.3 && waited < 9) return true; ui.call(held ? 'Good. Keep holding.' : 'Hold {block} when he swings.', 'loud'); return false } }
      if (t < 0) { mode = 'hit'; t = 0.8; he.tempo = 1.1; sound.play('swing'); if (dist() < 3.3) { if (you.guard > 0.5 || world.time - lastHold < 0.4 || misses > 2) stopped(); else late = 0.2 } } }
    else if (t < 0) { mode = 'near'; t = rand(0.5, 0.9); side = -side }
    if (input.tapped('strike') && !you.locked && !hero.striking && you.stun <= 0) { hero.strike(); sound.play('swing'); sound.effort('swing'); if (d < 3.1) { hero.yawTo = Math.atan2(-dx, -dz); after(0.18, land) } }
    kx *= Math.exp(-5 * dt); kz *= Math.exp(-5 * dt); ox += (vx + kx) * dt; oz += (vz + kz) * dt; const od = Math.hypot(ox, oz - MID), lim = Math.max(R - 0.8, ring - 1); if (od > lim) { ox = (ox / od) * lim; oz = ((oz - MID) / od) * lim + MID } if (!you.locked) shove(ox, oz, 1.3)
    if (mode === 'wind' && shown && (stops < 1 || misses > 1)) beside(he, you.guard > 0.4 ? 'Keep holding' : '{rmb}hold to stop him', you.guard < 0.4)
    he.vel.set(vx, 0, vz); he.pos.set(ox, groundY(ox, oz), oz); he.floor = he.ground = he.pos.y; he.yawTo = Math.atan2(dx, dz) } }
}
const stonesReadyOr = () => { const my = life.n; return new Promise<void>((r) => { const go = () => { if (my === life.n) r() }; void stonesReady.then(go); void wait(9500).then(go) }) }
let flicker = 0, stop = 0, punch = 0, slow = 0, fovUp = 0, fovTo = 0, fovK = 1.1
/** While this returns true the world all but stops, and only the player's hands are watched. */
let brake: null | ((real: number) => boolean) = null
/** Do something later, on the game's own clock. */
const after = (s: number, f: () => void) => void until(() => false, s).then(f)
/** Take the big line away again after a while, unless a newer one has taken its place. */
const unsay = (s: number) => { const t = ui.said; after(s, () => { if (ui.said === t) ui.call('') }) }
/** Everything holds its breath for a few frames when something lands. */
function impact(t = 0.07, p = 1) { stop = Math.max(stop, t); punch = Math.max(punch, p) }

// ================================================================ the reckoning, after every realm
/** What he did that night, shown where he did it. Every excuse puts one piece of the mask on his face, and his lamp does not live long after it. */
async function memory(realm: RealmId) {
  const k = realm === 'sloth' ? 0 : realm === 'greed' ? 1 : 2, z = [-60, -60, -93][k], HIM = { cloak: '#b9b3aa', lamp: 'dark', mask: true, armour: true } as const, KID = { cloak: '#8a5a3c', scale: 0.64 }
  await ui.fade(true, 450); ui.hush(); hero.root.visible = hero.world.visible = halo.g.visible = false; cam.shot = null; focus = null
  const he = await other(HIM, 0.1, z, Math.PI), kid = await other(k === 1 ? { ...KID, lamp: 'dark' } : KID, k === 1 ? -0.95 : 1.05, z - 0.45, Math.PI), her = k === 2 ? await other({ cloak: '#4b4a45', lamp: 'lit', mask: true, scale: 0.94 }, -1.75, z - 1.1, 0.9) : null, was = tick, all = [he, kid, ...(her ? [her] : [])]
  let snow = 0, snowTo = 0, sit = 0, kidSit = 0, lamp = k === 2 ? 0 : 1, give = 0, go = false, puffed = false; he.plates.forEach((q, i) => (q.visible = i < k)); if (kid.lantern) kid.lantern.visible = false
  const y = groundY(0, z), wind0 = wind.clone(), eye = (x: number, h: number, dz: number): [number, number, number] => [x, y + h, z + dz], piece = () => { he.plates[k].visible = true; sound.play('plate'); impact(0.12, 1); world.shake = 0.5; sparks.burst(he.face, 46, 2.2, 0.1); hush(1.4) }
  tick = (dt) => {
    he.kneel = damp(he.kneel, sit, 2.6, dt); if (!sit && he.kneel < 0.01) he.kneel = 0; if (k === 0) { kid.kneel = damp(kid.kneel, kidSit, 2.2, dt); if (!kidSit) kid.kneel = 0 }
    he.lamp = damp(he.lamp, give ? 0 : lamp, 2, dt); if (kid.lantern) { kid.lamp = damp(kid.lamp, give ? lamp : 0, 2.2, dt); kid.hold = give ? 0.25 : 0 } if (!puffed && lamp === 0 && k < 2 && (give ? kid : he).lamp < 0.08) { puffed = true; (give ? kid : he).lamp = 0; sound.play('puff') }
    if (snow !== snowTo) { snow = Math.min(snowTo, snow + dt / 3.2); for (const f of [he, kid]) for (const m of f.mats) { const u = m.userData.u; if (u?.sCover) u.sCover.value = snow * (f === he ? 1.5 : 0.8) } if (Math.random() < dt * 40) dust.burst(new V(rand(-2.6, 2.6), y + rand(1.4, 3), z + rand(-1.6, 1.6)), 5, 1.6, 0.5, 0.3) }
    if (go) { he.vel.set(0, 0, 1.5); he.pos.z += 1.5 * dt; he.yawTo = 0; he.pos.y = he.floor = he.ground = groundY(he.pos.x, he.pos.z) } }
  warp(-0.75, z - 2.5, 0); he.lamp = lamp
  if (k === 0) {
    shot(eye(-1.9, 1.35, -4.3), eye(0.35, 1.05, 0), 8, eye(-1.35, 1.2, -3.4), eye(0.4, 0.95, 0), 0.5); camera(0, true); void ui.fade(false, 600); await ui.say('The first excuse was very small.', 2600, '', 'n61')
    sit = 1; await ui.say('Five minutes. I will do it later.', 3200, 'The Other', 'o30'); piece(); await beat(0.9)
    wind.set(3.2, 0, 2.4); sound.gust(4); kidSit = 1; snowTo = 1; lamp = 0; shot(eye(-1.5, 0.95, -3.1), eye(0.45, 0.62, 0), 9, eye(-0.9, 0.8, -2.5), eye(0.45, 0.6, 0), 0.35); await beat(3.4); await ui.say('It is five minutes now.', 2600, 'The child', 'c20'); await beat(0.6)
  } else if (k === 1) {
    shot(eye(1.7, 1.4, -4.2), eye(-0.3, 1.1, 0), 8, eye(1.25, 1.3, -3.5), eye(-0.35, 1.05, 0), 0.5); camera(0, true); void ui.fade(false, 600); he.hold = 0.35; await ui.say('The second one was warm, and full of light.', 3000, '', 'n62')
    he.yawTo = -Math.PI * 0.62; kid.yawTo = Math.PI * 0.38; const l = ui.say('Hold my lamp. There is something I want more.', 3500, 'The Other', 'o31'); await beat(1.3); give = 1; kid.lantern!.visible = true; kid.lamp = 1; he.lamp = 0; he.lantern!.visible = false; sound.play('light'); sparks.burst(kid.chest, 26, 1.2, 0.1); await l; piece(); await beat(0.7)
    go = true; kid.yawTo = 0; await beat(1.5); kid.yawTo = Math.PI; shot(eye(-0.2, 0.95, -2.7), eye(-0.85, 0.72, 0), 9, eye(-0.45, 0.85, -2.1), eye(-0.9, 0.7, 0), 0.4); camera(0, true); lamp = 0; await ui.say('He gave me his lamp to hold. Then it went out.', 4000, 'The child', 'c23'); await beat(0.5)
  } else {
    he.yawTo = -Math.PI * 0.68; kid.yawTo = -Math.PI * 0.62; shot(eye(1.5, 1.5, -4.4), eye(-0.5, 1.25, -0.3), 8, eye(1.0, 1.45, -3.8), eye(-0.55, 1.2, -0.3), 0.5); camera(0, true); void ui.fade(false, 600); await ui.say("The third one had somebody else's name on it.", 3200, '', 'n63')
    he.play('roar', { from: 0.1, speed: 0.8, fade: 0.25 }); await ui.say('It is her fault. She never rang the bell.', 3400, 'The Other', 'o32'); face(he, 1, 1.35); await beat(0.35); piece(); await beat(1.1)
    focus = null; sound.play('bell'); her!.yawTo = 0.5; shot(eye(-0.5, 1.3, -4.2), eye(-0.6, 1.1, -0.7), 9, eye(-0.75, 1.25, -3.6), eye(-0.7, 1.1, -0.7), 0.4); camera(0, true); await ui.say('She did ring it. I heard it.', 2700, 'The child', 'c27'); her!.bow = 0.3; await ui.say('I rang it three times. He told them I never did.', 4200, 'Vesper', 'b14')
  }
  wind.copy(wind0); tick = was; void all
}

async function reckon(realm: RealmId, facts: string, did: string) {
  you.locked = true; ui.hint(''); ui.meter('', null); music({ face: 0.34 }, { fade: 4, tone: 7000 }); sound.play('bell'); await beat(0.7); const P = PLAIN[realm], left = 2 - done.size
  ledger.push({ realm, did, facts, truth: '' }); ui.beaten(ledger.length)
  await card(`Excuse ${done.size + 1} of 3, beaten`, `“${P.excuse}”`, [P.lesson, did, left > 0 ? `${left === 1 ? 'One more excuse' : 'Two more excuses'}. Then you face the one who makes them.` : 'That was the last one. Now face the one who makes them: you.'], 10000)
}

// ================================================================ Sloth
async function sloth() {
  await enter('sloth', sets.snowY, { minX: -14.6, maxX: 14.6, minZ: -101 }); await sets.buildSloth(world); warp(0, 3); wind.set(1.2, 0, 1.6)
  for (let i = 0; i <= 13; i++) for (const q of [-1, 1]) solid(q * 8.4, 8 - i * 10, 2.0)
  const kn = await sets.Kneelers.make([[-3.9, 0, -20, 1.5, 1], [12.4, 0, -26, -1.6, 1], [-12.6, 0, -54, 1.6, 1], [3.9, 0, -68, -1.5, 1]].map(([x, , z, r, k]) => [x, sets.snowY(x, z) - 0.05, z, r, k]), '#6f7680', 0.7); world.scene.add(kn.group)
  await keeper('invara', 12.2, -47, -Math.PI / 2); await keeper('superba', -12.4, -79, Math.PI / 2); writing(WRITINGS.sloth[0], -15.2, 3.0, -27, Math.PI / 2, 3.4); writing(WRITINGS.sloth[1], 15.2, 3.0, -77, -Math.PI / 2, 3.4)
  let warm = 1; const pl = pleaders(kn, { on: () => { warm = Math.min(1, warm + 0.12); void ui.say('He breathes on his hands, and stands a little straighter.', 3000) } }), steps = given.steps.length === 5 ? given.steps : ['Look at it', 'Open it', 'Do two minutes', 'Do the hard part', 'Tell someone']
  // five steps, anywhere in the hall, in any order
  const spots = [[0, -14], [11.8, -13], [-12, -36], [1.5, -52], [11.6, -66]] as const, st = steps.map((t, i) => mkStone(t, spots[i][0], spots[i][1])), late: Stone[] = []; let returned = false, broke = 0
  st.forEach((s) => solid(s.x, s.z, 1.25, () => wide(s)))
  bound = (x, z) => [z < -84 ? clamp(x, -4.2 - Math.max(0, z + 88) * 3, 4.2 + Math.max(0, z + 88) * 3) : x, z]
  tick = (dt) => {
    pl.tick(dt); warm = Math.max(0, warm - dt / 190); you.speed = 0.8 + 0.2 * smooth(0, 0.35, warm); hero.lamp = 0.35 + 0.65 * warm; world.film.mOut.uniforms.ex.value = sets.MOODS.sloth.exposure * (0.62 + 0.38 * smooth(0, 0.4, warm)); ui.meter('Warmth', you.locked ? null : warm); let near: Stone | null = null
    for (const s of [...st, ...late]) if (stand(s, dt)) near = s
    if (near && !you.locked) { const n = near as Stone; tag(n)
      if (input.tapped('strike') && !hero.striking) chip(n, () => { broke++; warm = Math.min(1, warm + 0.3); wake(n); if (n.big === 1) void ui.say(STONES[(told0++) % 5], 4200); aim() })
      if (n.big === 1 && input.tapped('later')) { n.dead = true; shatter.hide(); weight.later++; sound.play('later'); dust.burst(new V(n.x, sets.snowY(n.x, n.z) + 0.6, n.z), 50, 1.2, 1); late.push(mkStone(n.text, 0, 0, 1.45)); ui.call('It will come back at the end, bigger.', 'soft'); unsay(3.4); void ui.say(['Later. The snow closes over it as if it was never there.', 'Later. That was easy.', 'Later. You are getting good at this.', 'Later. Nobody saw.', 'Later.'][Math.min(4, late.length - 1)], 3000); aim() } }
    if (!returned && you.z < -84) { returned = true; for (const s of st) if (!s.dead) { s.dead = true; weight.later++; late.push(mkStone(s.text, 0, 0, 1.45)) } // walking past it was also an answer
      if (late.length) { late.forEach((s, i) => { s.z = -89.5 - i * 2.2; s.to = 1 }); blocks.push(...late.map((s) => ({ z: s.z, r: 1.2, on: () => wide(s) }))); hush(1.1); after(0.7, () => sting('hook', 0.85, 0.94)); world.shake = 1; sound.play('break'); void ui.say(late.length === 1 ? 'Later is here.' : `Later is here. All ${late.length} of them.`, 4000, '', 'n14'); ui.call(`Everything you left for later is here, and it is bigger. Break ${late.length === 1 ? 'it' : 'them'}.`, 'loud'); unsay(5); aim() } else void ui.say('Nothing is waiting for you here. How strange that feels.', 4000) }
    if (warm < 0.02 && !cold) { cold = true; void ui.say('It would be so easy to sit down in the snow.', 3600) }
  }
  let told0 = 0; const warmed: THREE.PointLight[] = []
  /** Which stone next, and how many are left. */
  function aim() { const left = [...st, ...late].filter((s) => !s.dead), n = st.length - left.filter((s) => s.big === 1).length - late.filter((s) => !s.dead).length; if (left.length) setGoal(`Break the stones. Each one is a step you put off. ${Math.max(0, n)}\u00a0of\u00a05`, () => left.filter((s) => s.big === 1 || returned).map((s) => ({ x: s.x, z: s.z, label: 'Stone' })).sort((a, b) => Math.hypot(a.x - you.x, a.z - you.z) - Math.hypot(b.x - you.x, b.z - you.z)).slice(0, 1).concat(left.some((s) => s.big === 1 || returned) ? [] : [{ x: 0, z: -100, label: 'The end of the hall' }])); else setGoal('All the steps are done. Walk to the end of the hall', () => [{ x: 0, z: -100, label: 'The end of the hall' }]) }
  aim()
  /** The hall answers. A window catches, and stays lit. */
  function wake(n: Stone) { const q = n.x < 0 ? -1 : 1, z = Math.round((n.z - 3) / 10) * 10 + 3, beam = shaft(new V(q * 15, 30, z), new V(-q * 0.55, -0.8, 0.1).normalize(), 6.5, 40, '#ffc07a', 0.2); world.scene.add(beam); const l = new THREE.PointLight('#ffb068', 0, 34, 1.4); l.position.set(q * 13, 9, z); if (warmed.length < 3) { world.scene.add(l); warmed.push(l) } const t0 = world.time, old = tick; tick = (dt) => { old(dt); const e = smooth(0, 2.4, world.time - t0); l.intensity = 160 * e } }
  music({ unlit: 0.4 }, { rate: 0.9, tone: 5200, fade: 6 }); let cold = false; shot([0, 21, -44], [0, 14, -110], 3.2, [1.2, 3.0, 8.6], [0, 4.5, -30], 9); await ready(); void ui.fade(false, 900); void ui.title('The Unrisen Nave', 'Here sleeps Dormis, who only meant to rest his eyes'); await beat(3); cam.shot = null; you.locked = false
  void ui.say(`Someone has cut ${given.name} into five stones.`, 4400, '', 'n8')
  await until(() => you.z < -99.5); weight.ignored += pl.ignored(); shatter.hide(); you.locked = true; setGoal(''); void walkTo(0, -101, 0.7); shot([2.4, 1.1, -95.5], [0.3, 9.5, -116], 7, [1.6, 1.4, -96.5], [0.3, 11, -116], 1.8); await beat(0.8)
  const L = late.length, facts = `${L ? `said "later" to ${L} of the 5 steps of ${given.name}` : `faced all five steps of ${given.name} without saying later`}. ${pl.ignored() ? `Walked past ${pl.ignored()} freezing people who held out a hand.` : 'Stopped for everyone who held out a hand.'}`
  await ui.say(L ? 'You said it so softly. Later. I said it too.' : 'You did not say later once. I have not seen that in a long time. So tell me about yesterday.', 4600, 'Dormis')
  await memory('sloth'); await reckon('sloth', facts, L ? `You left ${L} of the 5 steps for later, and ${L === 1 ? 'it' : 'they'} came back bigger.` : 'You broke all 5 steps, and left nothing for later.'); await ui.fade(true, 1100)
}

// ================================================================ Greed
const PILES = ['Games', 'Scrolling', 'Videos']
async function greed() {
  await enter('greed', () => 0, { minX: -2.6, maxX: 2.6, minZ: -101 }); const set = await sets.buildGreed(world); warp(0, 3); wind.set(0.5, 0, 0.8)
  // the bridge
  const N = 25, mesh = many(kit.bridge, set.stone, Array.from({ length: N }, (_, i) => at(0, 0, 4 - i * 5))), seg = Array.from({ length: N }, () => ({ y: 0, v: 0, gone: false, t: 0 })); mesh.frustumCulled = false; world.scene.add(mesh)
  // where a ledge leads off to someone, the parapet is open
  const gap = (side: number) => { const g = kit.bridge.index ? kit.bridge.toNonIndexed() : kit.bridge.clone(), p = g.attributes.position, keep: number[] = []; for (let i = 0; i < p.count; i += 3) if (!(((p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3) * side > 2.7 && Math.max(p.getY(i), p.getY(i + 1), p.getY(i + 2)) > 0.05)) keep.push(i, i + 1, i + 2); g.setIndex(keep); const m = new THREE.Mesh(g, set.stone); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; world.scene.add(m); return m }
  const open = new Map([[9, gap(-1)], [17, gap(1)]]), none = new THREE.Matrix4().makeScale(0, 0, 0); for (const [i, m] of open) { m.matrixAutoUpdate = false; m.matrix.copy(at(0, 0, 4 - i * 5)); mesh.setMatrixAt(i, none) }
  const segOf = (z: number) => clamp(Math.round((4 - z) / 5), 0, N - 1), o = new THREE.Object3D()
  // coins, in tempting lines
  const coins: { x: number; z: number; y: number; got: boolean }[] = []; for (let i = 0; i < 16; i++) { const z = -5 - i * 5.4, m = i % 4; if (i === 0) { PILES.forEach((_, p) => { for (let k = 0; k < 5; k++) coins.push({ x: (p - 1) * 1.8 + [0, 0.32, -0.32, 0.32, -0.32][k], z: -8 + [0, 0.3, 0.3, -0.3, -0.3][k], y: 0.95, got: false }) }); continue } for (let k = 0; k < 6; k++) coins.push({ x: m === 0 ? 0 : m === 1 ? Math.sin(k * 0.9) * 1.6 : m === 2 ? -1.7 : k % 2 ? 1.5 : -1.5, z: z - k * 0.8, y: 0.95, got: false }) }
  const cm = many(kit.coin, set.gold, coins.map((c) => at(c.x, c.y, c.z, 0, 0.6))); cm.frustumCulled = false; cm.userData.moves = true; world.scene.add(cm)
  const child = await other({ cloak: '#8a5a3c', scale: 0.64 }, 0.9, 5.4, Math.PI); let held = 0, best = 0, dropped = 0, stranded = false, returned = false, told = false, tMend = 0, lookBack = 0, chain = 0, tCoin = 0, called = 0
  you.maxZ = 5; you.minX = -10; you.maxX = 10
  // the first three piles have names. The one you take is what all the gold here is made of
  let kind = ''; const signs = PILES.map((t, p) => { const m = carved(t, 1.7, 0.6, 'rgba(0,0,0,0)', 'rgba(0,0,0,0)', 260); (m.material as THREE.Material).depthWrite = false; m.position.set((p - 1) * 1.8, 1.95, -8); world.scene.add(m); return m })
  const side = many(kit.bridge, set.stone, [at(-5.6, 0, -41, Math.PI / 2), at(-9.4, 0, -41, Math.PI / 2), at(5.6, 0, -81, Math.PI / 2), at(9.4, 0, -81, Math.PI / 2)]); side.frustumCulled = false; world.scene.add(side)
  bound = (x, z, ox) => { if (Math.abs(x) < 3.3 && ((x > 0 && (z < -82.6 || z > -79.4)) || (x < 0 && (z < -42.6 || z > -39.4)))) return [clamp(x, -2.6, 2.6), z]; const L = z < -39.2 && z > -42.8, R = z < -79.2 && z > -82.8; if (ox < -2.7 || (L && x < -2.6)) return [clamp(x, -9.8, 2.6), x < -2.6 ? clamp(z, -42.6, -39.4) : z]; if (ox > 2.7 || (R && x > 2.6)) return [clamp(x, -2.6, 9.8), x > 2.6 ? clamp(z, -82.6, -79.4) : z]; return [clamp(x, -2.6, 2.6), z] }
  await keeper('gulan', -9.2, -41, Math.PI / 2); await keeper('luxen', 9.2, -81, -Math.PI / 2); writing(WRITINGS.greed[0], -9.55, 2.4, -32.0, Math.PI / 2 - 0.5, 2.6); writing(WRITINGS.greed[1], 9.55, 2.4, -62.0, -Math.PI / 2 + 0.5, 2.6)
  let was = ''; const point = () => { const far = child.pos.z - you.z, now = you.z < -94 && held > 0 ? 'shut' : held > 0 && stranded && far > 4 ? 'stuck' : held === 0 && far > (was === 'wait' ? 4.5 : 9) && you.z < -20 ? 'wait' : 'go'; if (now === was) return; was = now; if (now === 'stuck') setGoal('The child is stuck behind you. Drop the gold and the bridge comes back', () => [{ x: child.pos.x, y: 1.9, z: child.pos.z, label: 'The child' }]); else if (now === 'shut') setGoal(`The gate is shut while you carry gold. Drop all of it${stranded ? ', and the child can follow' : ''}`, () => [{ x: 0, y: 6, z: -101, label: 'The gate' }]); else if (now === 'wait') setGoal('The road is whole again. Wait for the child, or go on alone', () => [{ x: child.pos.x, y: 1.9, z: child.pos.z, label: 'The child' }, { x: 0, y: 6, z: -101, label: 'The gate' }]); else setGoal('Cross the bridge, and do not leave the child behind', () => [{ x: 0, y: 6, z: -101, label: 'The gate' }]) }
  tick = (dt) => {
    point(); you.heavy = damp(you.heavy, clamp(held / 46), 4, dt); hero.bow = you.heavy * 0.55; signs.forEach((m, p) => { const q = m.material as THREE.MeshStandardMaterial, mine = kind === PILES[p].toLowerCase(), near = clamp((world.cam.position.z + 8 - 1.6) / 2.4), to = near * (!kind ? 1 : mine ? 1.6 : 0); q.opacity = damp(q.opacity, Math.min(1, to), 3, dt); q.emissiveIntensity = damp(q.emissiveIntensity, 2.2 * to, 3, dt); if (mine) m.position.y += dt * 0.12; m.visible = q.opacity > 0.02 }); ui.meter(kind ? `Gold: hours of ${kind}` : 'Gold', you.locked ? null : clamp(held / 60), String(held)); tCoin -= dt; if (tCoin < 0) chain = 0
    coins.forEach((c, i) => { if (!c.got && Math.hypot(c.x - you.x, c.z - you.z) < 0.95 && you.y < 1.2) { c.got = true; if (!kind && i < 15) { kind = story.chose = PILES[Math.floor(i / 5)].toLowerCase(); after(3.6, () => { if (!ui.said && !you.locked) { ui.call(`Every coin here is an hour of ${kind}.`, 'soft'); unsay(4.5) } }) } held++; best = Math.max(best, held); weight.coins++; chain++; tCoin = 1.1; sound.play('coin', chain); sparks.burst(new V(c.x, c.y, c.z), 7, 1.6, 0.1); if (held === 1) void ui.say('Take it. You earned it. Take all of it.', 3200, 'Aurex'); if (held === 22) void ui.say('Do not look back. Looking back is for people with nothing.', 3800, 'Aurex') }
      const s = c.got ? 0 : 1; o.position.set(c.x, c.y + Math.sin(world.time * 2 + i) * 0.06, c.z); o.rotation.set(Math.PI / 2, 0, world.time * 1.8 + i * 0.5); o.scale.setScalar(s * 0.62); o.updateMatrix(); cm.setMatrixAt(i, o.matrix) }); cm.instanceMatrix.needsUpdate = true
    // weight breaks the road behind you
    const me = segOf(you.z); if (held > 12) { const back = me - 1; if (back >= 1 && back < N - 4 && !seg[back].gone && !seg[back].t) { seg[back].t = 0.001; sound.play('crack') } }
    seg.forEach((s, i) => { if (s.t && !s.gone) { s.t += dt; if (Math.random() < dt * 14) dust.burst(new V(rand(-2.5, 2.5), -0.4, 4 - i * 5 + rand(-2, 2)), 2, 0.6); if (s.t > 0.7) { s.gone = true; s.v = 0; world.shake = Math.max(world.shake, 0.6); sound.play('break') } } if (s.gone && !s.t) { /* mending */ s.y = damp(s.y, 0, 3, dt); if (s.y > -0.05) { s.y = 0; s.gone = false } } else if (s.gone) { s.v -= 9 * dt; s.y = Math.max(-60, s.y + s.v * dt) }
      o.position.set(s.t && !s.gone ? Math.sin(world.time * 50) * 0.02 : 0, s.y, 4 - i * 5); o.rotation.set(s.gone && s.t ? s.y * 0.012 : 0, 0, s.gone && s.t ? s.y * 0.02 : 0); o.scale.setScalar(1); o.updateMatrix(); const q = open.get(i); if (q) q.matrix.copy(o.matrix); else mesh.setMatrixAt(i, o.matrix) }); mesh.instanceMatrix.needsUpdate = true
    you.maxZ = Math.max(...[...Array(N).keys()].filter((i) => i > 0 && i < me && seg[i].gone).map((i) => 4 - i * 5 - 2.7).concat([-999])); if (you.maxZ < -900) you.maxZ = 5
    // the child
    const want = you.z + 2.4 + held * 0.42, cs = segOf(child.pos.z - 2.6), hole = seg[cs].gone && cs > 0 && child.pos.z - 2.6 < 4 - cs * 5 + 2.6; const dz = want - child.pos.z, dx = you.x * 0.5 + 0.7 - child.pos.x; let vz = dz < -0.25 && !hole ? clamp(dz * 1.6, -9, 0) : 0; const vx = clamp(dx * 1.5, -1, 1) * (vz ? 1 : 0.3)
    child.vel.set(vx, 0, vz); child.pos.x += vx * dt; child.pos.z += vz * dt; if (Math.abs(vz) > 0.2) child.yawTo = Math.atan2(vx, vz); else child.yawTo = Math.PI; child.pos.y = 0; child.hold = hole ? 0.7 : 0
    if (you.locked) { /* it is over, and nothing more is said */ } else if (hole && !stranded) { stranded = true; hush(3.2); void ui.say('Wait. I cannot jump that far.', 3800, 'The child', 'c25'); lookBack = 2.8 } else if (hole && stranded && you.z < child.pos.z - 26 && called < 1) { called = 1; void ui.say('It is alright. You go. You looked busy.', 4400, 'The child', 'c26') } else if (!hole && stranded && child.pos.z - you.z < 4) { stranded = false; void ui.say('You came back.', 3400, 'The child', 'c24'); sound.play('light'); if (!returned) weight.helped++; returned = true }
    if (lookBack > 0) { lookBack -= dt; if (!cam.shot) shot([you.x + 0.7, 1.9, you.z - 1.6], [child.pos.x, 0.8, child.pos.z], 0, undefined, undefined, 6); if (lookBack <= 0) cam.shot = null }
    // letting go
    if (you.guard > 0.6 && held > 0) { tMend -= dt; if (tMend < 0) { tMend = 0.055; held--; dropped++; sound.play('drop', dropped % 20); const p = hero.chest; for (let k = 0; k < 2; k++) sparks.burst(p, 3, 1.8, 0.2, -0.4); if (held === 0) { seg.forEach((s) => { if (s.t) { s.t = 0; if (s.gone && s.y < -12) s.y = -12; if (!s.gone) s.y = 0 } }); sound.play('light'); void ui.say('The road comes back.', 3000); if (ui.said.startsWith('Your gold')) ui.call('') } } }
    if (!told && held > 14 && !you.locked) { told = true; ui.call('Your gold is breaking the bridge. Hold {hold} to drop it.', 'loud'); unsay(6) }
    if (you.z < -96 && held > 0 && !you.locked) ui.call('Hold {hold} to drop the gold.', 'loud'), (ui.owner = 'gate'); else if (ui.owner === 'gate') { ui.owner = ''; ui.call('') }
  }
  music({ behind: 0.42 }, { rate: 0.94, tone: 6000, fade: 6, from: 12 })
  blocks = [{ z: -98.5, r: 0.8, on: () => held > 0 }]
  shot([5.5, 13, -58], [0, 6, -122], 3.2, [1.4, 2.8, 8.4], [0, 3.6, -30], 9); await ready(); void ui.fade(false, 900); void ui.title('The Counting House', 'Aurex weighs every man, and every man is short'); await beat(3); cam.shot = null; you.locked = false; void ui.say('Are we going to the feast? Is it far?', 3600, 'The child', 'c22')
  await until(() => you.z < -99.4); you.locked = true; setGoal(''); ui.call(''); const left = child.pos.z - you.z > 9; void walkTo(0, -101, 0.5); shot([2.6, 1.0, -95], [0.3, 9, -124], 7, [1.8, 1.3, -96], [0.3, 10.5, -124], 1.8); await beat(0.8); if (left) weight.ignored++
  const load = kind ? `${best} ${best === 1 ? 'hour' : 'hours'} of ${kind}` : `${best} gold`, facts = `picked up ${best} gold coins at most${kind ? `, and every coin was an hour of ${kind}` : ''}. ${left ? 'Left the child who asked to walk with them stranded behind a broken bridge.' : stranded || dropped ? 'Let the gold go and the child caught up.' : 'Kept the child close.'}`
  await ui.say(left ? 'You came alone. I do not remember who was behind me either.' : best > 12 ? 'You put it down. My hands forgot how.' : 'You walked past gold. Then it is something else you count.', 4800, 'Aurex')
  await memory('greed'); await reckon('greed', facts, left ? `You carried ${load}, and left the child behind.` : best > 12 ? `You carried ${load}. Then you let go, and the child could follow.` : 'You kept your hands free, and the child stayed with you.'); await ui.fade(true, 1100)
}

// ================================================================ Wrath
interface Foe { sign?: THREE.Mesh; f: Figure; x: number; z: number; kx: number; kz: number; t: number; mode: 'wait' | 'come' | 'wind' | 'hit' | 'reel' | 'fade'; heat: number; flash: number; op: number; side: number; smoke?: boolean }
/** Never more than this many at once. After the count has been reached, hitting them stops adding to it. */
const CROWD = 5
/** The ways he swings, and how far into each one the blade arrives. */
const SWINGS = [['slash', 0.62], ['slash2', 0.72], ['lunge', 0.62]] as const
const BLAME = ['My teacher', 'My phone', 'My friends', 'The weather', 'My family', 'Bad luck', 'The deadline', 'Everyone else']
async function wrath() {
  await enter('wrath', sets.fieldY, { minX: -19, maxX: 19, minZ: -106 }); await sets.buildWrath(world); await keeper('corvan', 14.5, -57, -Math.PI / 2); writing(WRITINGS.wrath[0], -15.5, 2.6, -28.5, 0.9, 3.2); writing(WRITINGS.wrath[1], -14, 2.6, -84, 0.7, 3.2); warp(0, 3); wind.set(2.6, 0, 2.2)
  const lamp1 = new FoeLight(); let mark1: Foe | null = null; const foes: Foe[] = [], pool: Figure[] = [], groups = [[-18, 1], [-44, 2], [-72, 3]] as const
  let gi = 0, active = false, resolve = 1, blows = 0, taken = 0, learned = false, falls = 0
  let here = { blows: 0, sealed: false, stopped: false }, since = 9, fallen = false
  for (let i = 0; i < CROWD + 3; i++) { const f = await other({ cloak: '#241210', heat: 6, scale: 1.04, angry: true, sword: true }, 0, 60, 0); f.opacity(0); f.frozen = true; pool.push(f) }
  // each of them is somebody you blame. The last one is you
  const signs = [...BLAME, 'Me'].map((t) => { const m = carved(t, 1.9, 0.56, 'rgba(0,0,0,0)', 'rgba(0,0,0,0)', 250); (m.material as THREE.Material).depthWrite = false; m.visible = false; m.renderOrder = 3; world.scene.add(m); return m }), me = signs.pop()!; let turn = 0, mine = false
  const alive = () => foes.filter((q) => q.mode !== 'fade'), far = (q: { x: number; z: number }) => Math.hypot(q.x - you.x, q.z - you.z)
  const spawn = (x: number, z: number, o: Partial<Foe> = {}) => {
    const f = pool.find((p) => p.frozen); if (!f) return null
    const q: Foe = { f, x, z, kx: 0, kz: 0, t: rand(0.3, 1.1), mode: 'wait', heat: 1, flash: 0, op: 0, side: Math.random() < 0.5 ? -1 : 1, ...o }
    f.frozen = false; f.place(x, sets.fieldY(x, z), z, Math.atan2(you.x - x, you.z - z)); f.opacity(Math.max(0.01, q.op)); f.ready = 1; f.release(0.01); q.sign = signs[turn++ % signs.length]; foes.push(q); return q
  }
  /** The anger leaves him. He staggers, drops to his knees, and then there is only smoke. */
  const burnOut = (q: Foe, push = 3) => { if (q.mode === 'fade') return; const d = far(q) || 1; q.mode = 'fade'; q.heat = 0; q.t = 0; q.kx = ((q.x - you.x) / d) * push; q.kz = ((q.z - you.z) / d) * push; q.f.play('fall', { from: 0.35, speed: 1.5, hold: true, fade: 0.12 }); sound.play('fade') }

  /** He draws back and swings. The whole move is timed so that the blade arrives exactly when the blow is judged. */
  const swing = (q: Foe, t = 0.8) => { const [name, at] = SWINGS[Math.floor(Math.random() * SWINGS.length)]; q.mode = 'wind'; q.t = t; q.f.play(name, { speed: at / t, fade: 0.14 }); sound.play('warn'); glint.on(q.f) }

  /** The goal says no more than the player has already found out. */
  const plan = () => setGoal(learned ? 'Get past them' : here.blows || blows ? 'Get past them. Every hit makes one more of them' : groups[gi][1] > 1 ? 'Get past the angry men' : 'Get past the angry man')
  /** What the player is told, and how loudly. It starts as a remark and ends by stopping the world. */
  const teach = (fed: boolean) => {
    plan()
    if (here.sealed && !here.stopped && !fed) {
      here.stopped = true; let held = 0, waited = 0; ui.call(learned ? 'Stop hitting. Hold {block}.' : 'Stop hitting them. Hold {block}.', 'stop'); hush(1.2)
      brake = (real) => { waited += real; held = input.held.has('hold') ? held + real : 0; if (held < 0.4 && waited < 6) return true; ui.call(held >= 0.4 ? 'Keep holding. Let him swing.' : 'Hitting only feeds them. Hold {block}.', 'loud'); const q = alive().sort((a, b) => far(a) - far(b))[0]; if (q && held >= 0.4) swing(q, 0.6); return false }
    } else if (here.sealed && !fed) ui.call('Hitting only feeds them. Hold {block}.', 'loud')
    else if (blows === 1 && !learned) demo()
    else if (here.blows === 1 && !learned) { ui.call('You hit him. Now there are two.', 'soft'); slow = 0.8 }
    else ui.call('Every hit makes another one. Hold {block} and let him swing.', 'loud')
  }
  /** The first time he is hit, everything stops until it has been read: what happened, why, and what to do. Then one of them goes out, so it can be seen that it works. */
  let calm = false
  const demo = () => {
    let waited = 0; hush(1.4); ui.call('You hit him. Now there are two.', 'stop')
    brake = (real) => { const was = waited; waited += real; if (waited < 1.6) return true; if (was < 1.6) ui.call('Anger grows every time you hit it.', 'stop'); if (waited < 3.5) return true
      ui.call('Stand still, or hold {block}, and it fades.', 'loud'); calm = true; const list = alive().sort((a, b) => far(a) - far(b)), q = list[list.length - 1]; if (!q) return false
      list.forEach((e) => { e.mode = 'wait'; e.t = 99; e.f.release(0.2) }); you.locked = true; poseHold = 1; hero.yawTo = Math.atan2(q.x - you.x, q.z - you.z); { const d = far(q) || 1, uz = (you.z - q.z) / d, ux = (you.x - q.x) / d, o = list.find((e) => e !== q); both(q.f, o && (o.x - (you.x + q.x) / 2) * uz - (o.z - (you.z + q.z) / 2) * ux > 0 ? -1 : 1, true) } // from the side where nobody else stands in the way
      after(1.5, () => { sound.play('light'); burnOut(q, 0.5) }); after(4, () => { poseHold = 0; calm = false; you.locked = false; cam.shot = null; alive().forEach((e, i) => { e.t = 0.9 + i * 0.5 }); ui.call('You stopped, and he faded. Now the other one.', 'loud'); since = 0 }); return false }
  }
  const land = (q: Foe) => {
    if (q.mode === 'fade' || fallen) return
    blows++; here.blows++; weight.blows++; since = 0; world.shake = 0.8; impact(0.1, 1); sound.play('split'); sound.effort('shade', 0.9); sparks.burst(q.f.chest, 40, 4, 0.3)
    const d = far(q) || 1, ux = (q.x - you.x) / d, uz = (q.z - you.z) / d; q.heat = 1; q.flash = 1
    if (!here.sealed) { q.mode = 'reel'; q.t = 0.8; q.f.play('gut', { speed: 1.2, fade: 0.05 }) } // the first blows stagger him. Once there is a crowd they stop flinching, and it is the player who burns down
    else { resolve = Math.max(0, resolve - 0.06); if (resolve < 0.01) { fall(); return } }
    const fed = !here.sealed
    if (fed) { // he tears in two where he stands, and both halves are whole
      const s = Math.random() < 0.5 ? -1 : 1, c = q.f.chest; q.kx = ux * 4 - uz * s * 9; q.kz = uz * 4 + ux * s * 9; spawn(q.x, q.z, { kx: ux * 4 + uz * s * 9, kz: uz * 4 - ux * s * 9, op: 1, flash: 1, mode: 'reel', t: 0.95 })?.f.play('hit', { speed: 0.9, fade: 0.01 })
      for (let i = 0; i < 8; i++) sparks.burst(c.clone().setY(c.y - 1 + i * 0.28), 12, 1.8, 0.06, 0.2); const p = c.setY(c.y + 0.9).project(world.cam); ui.pop('+1', (p.x + 1) / 2, (1 - p.y) / 2)
      if (alive().length >= CROWD) here.sealed = true
    } else { q.kx = ux * 4; q.kz = uz * 4 }
    if (blows === 1) void ui.say('Good. Again.', 2400, 'Irath'); if (blows === 4) void ui.say('It felt like winning, did it not? Count them.', 3800, 'Irath')
    teach(fed)
  }
  /** Nothing left. He goes down on one knee, and without him to feed them they go out, one after another. */
  const fall = () => { fallen = true; falls++; you.stun = 99; hero.play('fall', { from: 0.2, speed: 1.4, hold: true, fade: 0.15 }); sound.effort('hurt'); hush(2.5); ui.call('You have nothing left. They only burn while you hit them.', 'loud'); alive().forEach((q, i) => { q.mode = 'wait'; q.t = 99; after(1.7 + i * 0.45, () => burnOut(q, 0.6)) }) }
  const rise = () => { fallen = false; hero.play('kneel', { back: true, speed: 1.8, fade: 0.4 }); you.stun = 1.3; resolve = 0.6; ui.call('Next time, hold {block} when he swings.', 'soft'); after(3.4, () => { if (!active) ui.call('') }) }

  tick = (dt) => {
    since += dt; if (!fallen) resolve = Math.min(1, resolve + dt * 0.03); ui.meter('Your strength', you.locked || !active ? null : resolve); ui.count('Angry men', you.locked || !active ? null : alive().length); you.speed = 0.7 + 0.3 * resolve
    stance(active, dt, 0.7); lamp1.at(mark1?.f.pos ?? hero.pos, active && mark1 ? 0.7 : 0, dt)
    hero.ready = damp(hero.ready, active ? 1 : 0, 7, dt); hero.brace = damp(hero.brace, you.guard > 0.3 || calm ? 1 : 0, 14, dt)
    if (!active && gi < groups.length && you.z < groups[gi][0] + 11) {
      active = true; here = { blows: 0, sealed: false, stopped: false }; plan(); since = 0; const [z, n] = groups[gi]
      for (let i = 0; i < n; i++) { const q = spawn(clamp(you.x + (i - (n - 1) / 2) * 2.6, -17, 17), Math.min(z - 1, you.z - 7), { t: 1.7 + i * 0.35 }); after(i * 0.3, () => q?.f.play('roar', { from: 0.1, speed: 1.15, fade: 0.2 })) } sound.play('split'); sound.effort('shade', 1); sting('hook', 0.7)
      if (gi === 0) void ui.say('He is standing in your way. You know what to do.', 3800, 'Irath')
      if (!learned) ui.call(falls ? 'Hold {block} when he swings' : '{hit} hit him &nbsp;or&nbsp; hold {block} to stand your ground', 'soft'); unsay(7)
    }
    if (input.tapped('strike') && !you.locked && !hero.striking && you.stun <= 0) { const q = alive().sort((a, b) => far(a) - far(b))[0], reach = q && far(q) < 3.1; if (reach && far(q) > 2.1) hero.strike('lunge', 1.5, 0.36); else hero.strike(); sound.play('swing'); sound.effort('swing'); if (reach) { const d = far(q) || 1; hero.yawTo = Math.atan2(q.x - you.x, q.z - you.z); if (d > 1.7) { you.vx += ((q.x - you.x) / d) * (d - 1.5) * 6; you.vz += ((q.z - you.z) / d) * (d - 1.5) * 6 } after(0.18, () => land(q)) } }
    const about = foes.filter((e) => e.mode === 'wind').sort((a, b) => a.t - b.t)[0]; if (about && active && !fallen && !you.locked && !learned && (falls || here.blows > 0 || about.t < 0.6)) beside(about.f, you.guard > 0.4 ? 'Keep holding' : '{rmb}hold to stop him', you.guard < 0.4)
    const near = alive().sort((a, b) => far(a) - far(b))[0]; you.face = near ? Math.atan2(near.x - you.x, near.z - you.z) : null
    const pressing = () => foes.filter((e) => e.mode === 'wind' || e.mode === 'hit').length, most = alive().length > 2 ? 2 : 1
    for (const q of foes) {
      const dx = you.x - q.x, dz = you.z - q.z, d = Math.hypot(dx, dz) || 0.01, gone = q.mode === 'fade'; q.t -= dt; if (gone && q.t < -1.15 && !q.smoke) { q.smoke = true; dust.burst(q.f.chest.setY(q.f.pos.y + 0.7), 34, 0.7, 0.45, 0.9); sparks.burst(q.f.chest, 26, 1.2, 0.35, 1.3) } q.op = damp(q.op, q.smoke ? 0 : 1, q.smoke ? 3.4 : 4, dt); q.f.opacity(Math.min(1, q.op + 0.02)); q.flash = Math.max(0, q.flash - dt * 2.4)
      if (!gone && since > 4 && !talking) { q.heat -= dt / 7; if (q.heat <= 0 && (gi !== 2 || mine || alive().length > 1)) burnOut(q, 0.8) } // left alone, he burns down by himself
      q.f.glow = damp(q.f.glow, gone ? 0 : 0.18 + q.heat * 0.95 + q.flash * 3.2, q.flash > 0.5 ? 30 : 5, dt); let vx = 0, vz = 0; if (!gone) q.f.yawTo = Math.atan2(dx, dz)
      if (you.locked || talking || gone) { /* he waits */ } else if (q.mode === 'wait') { if (q.t < 0) q.mode = 'come' }
      else if (q.mode === 'come') {
        const s = d > 1.75 ? 3.1 : 0; vx = (dx / d) * s; vz = (dz / d) * s; if (d < 3.4 && pressing() >= most) { vx = (-dz / d) * q.side * 1.3 + (dx / d) * (d - 2.6); vz = (dx / d) * q.side * 1.3 + (dz / d) * (d - 2.6) } // the others circle
        for (const e of foes) if (e !== q && e.mode !== 'fade') { const ex = q.x - e.x, ez = q.z - e.z, ed = Math.hypot(ex, ez) || 0.01; if (ed < 1.5) { vx += (ex / ed) * 1.8; vz += (ez / ed) * 1.8 } }
        if (d <= 2.1 && pressing() < most) swing(q)
      } else if (q.mode === 'wind') {
        if (d > 1.7) { const s = Math.min(6, (d - 1.6) * 7); vx = (dx / d) * s; vz = (dz / d) * s } if (Math.random() < dt * 40) sparks.burst(q.f.chest, 1, 0.8, 0.3, 0.8)
        if (q.t < 0) { q.mode = 'hit'; q.t = 0.8; q.f.tempo = 1.15; strikeYou(q) }
      } else if ((q.mode === 'hit' || q.mode === 'reel') && q.t < 0) { q.mode = 'come'; q.t = 0 }
      q.kx *= Math.exp(-5 * dt); q.kz *= Math.exp(-5 * dt); if (Math.hypot(q.kx, q.kz) > 1.5) vx = vz = 0
      ;[q.x, q.z] = walls.slide(q.x, q.z, clamp(q.x + (vx + q.kx) * dt, -19, 19), q.z + (vz + q.kz) * dt, 0.34); if (!gone && !fallen && !you.locked) shove(q.x, q.z, 1.2); q.f.vel.set(vx, 0, vz); q.f.pos.set(q.x, sets.fieldY(q.x, q.z), q.z); q.f.floor = q.f.ground = q.f.pos.y
    }
    if (gi === 2 && active && !mine && alive().length === 1 && !fallen) { mine = true; const q = alive()[0]; if (q.sign) q.sign.visible = false; q.sign = me; q.f.wear(hero); q.heat = 0.8; for (const e of foes) if (e !== q && e.sign) { e.sign.visible = false; e.sign = undefined }
      you.locked = true; poseHold = 1; calm = true; q.mode = 'wait'; q.t = 1; q.kx = q.kz = 0; q.f.release(0.2); q.f.ready = 0; hero.yawTo = Math.atan2(q.x - you.x, q.z - you.z); q.f.yaw = q.f.yawTo = hero.yawTo + Math.PI; ui.call(''); hush(1.6); face(q.f, -1, 1.2); sound.play('plate'); void ui.say('The last one has your face.', 2800, '', 'n66'); after(2.7, () => { poseHold = 0; calm = false; you.locked = false; cam.shot = null; focus = null; since = 0; q.f.ready = 1 }) }
    for (const q of foes) if (q.sign) { const m = q.sign, k = (q.mode === 'fade' ? clamp(1 + q.t) : 1) * q.op, a = m.material as THREE.MeshStandardMaterial; m.visible = k > 0.02 && !talking && !(m === me && you.locked); a.opacity = k; a.emissiveIntensity = 2.2 * k; m.position.set(q.x, q.f.pos.y + 2.24, q.z); m.rotation.y = Math.atan2(world.cam.position.x - q.x, world.cam.position.z - q.z) }
    for (let i = foes.length - 1; i >= 0; i--) if (foes[i].mode === 'fade' && foes[i].op < 0.03) { if (foes[i].sign) foes[i].sign!.visible = false; foes[i].f.opacity(0); foes[i].f.frozen = true; foes.splice(i, 1) }
    if (active && !foes.length) { active = false; road(); gi++; since = 9; ui.call(''); if (fallen) rise(); else { resolve = Math.min(1, resolve + 0.4); if (gi < 3) void ui.say(['The field is quieter.', 'You can hear your own breath.'][gi - 1], 2800) } }
  }
  watch = () => { const l = active && !fallen ? alive().sort((a, b) => far(a) - far(b)) : [], q = l[0] ?? null; if (!q || !mark1 || !l.includes(mark1) || far(q) < far(mark1) - 1.1) mark1 = q; return mark1 ? { x: mark1.x, z: mark1.z, slack: 0.1, side: 0.78, lock: false } : null } // the eye stays with one man until another is clearly closer
  const road = () => setGoal('Walk to the lion gate', () => [{ x: 0, y: 7, z: -100, label: 'The lion gate' }]); road()
  const strikeYou = (q: Foe) => {
    if (q.mode === 'fade' || fallen) return; const d = far(q); if (d > 2.8) return
    if (you.guard > 0.55) { // he meets the light, and there is nothing in it to be angry with
      taken++; hero.play('blocked', { fade: 0.04 }); sound.play('guard'); sound.effort('hold'); world.shake = 0.5; impact(0.08, 0.8); sparks.burst(hero.lantern!.position, 40, 3.4, 0.1); ui.flash('warm'); you.vz += 1.2; burnOut(q, 7); hush(1)
      if (!learned) { learned = true; plan(); ui.call('That is how it ends. Keep holding {block}.', 'loud'); void ui.say('He looks surprised. Then he looks tired. Then he is only smoke.', 4200) } else if (alive().length) ui.call('')
    } else { resolve = Math.max(0, resolve - 0.2); hero.play('hit', { speed: 1.4, fade: 0.05 }); sound.play('hurt'); sound.effort('hurt'); ui.flash('hurt'); world.shake = 1; impact(0.09, 1); if (!here.blows && !learned) ui.call('Hold {block} when he swings.', 'loud'); you.stun = 0.4; you.vx += ((you.x - q.x) / (d || 1)) * 6; you.vz += 5; if (resolve < 0.01) fall() }
  }
  music({ behind: 0.4 }, { fade: 6 }); let heat = 0, hot = false, seenBlows = 0 // the battle music is the temptation: it only plays while you feed it
  const base = tick; tick = (dt) => { heat = Math.max(0, heat - dt); if (heat > 0 !== hot) { hot = heat > 0; music(hot ? { war: 0.72 } : { behind: 0.36 }, { fade: hot ? 0.8 : 4, from: hot ? 24 : 0 }) } if (blows !== seenBlows) { seenBlows = blows; heat = 9 } base(dt) }
  blocks = groups.map(([z], i) => ({ z: z - 7, r: 0.5, on: () => active && gi === i }))
  shot([-9, 5, -34], [6, 8, -120], 3.2, [1.4, 2.6, 8.6], [0, 3.6, -30], 9); await ready(); void ui.fade(false, 900); void ui.title('The Won Field', 'Irath won every battle here, and no one is left to tell'); await beat(3); cam.shot = null; you.locked = false; void ui.say('Everyone you blame is standing in this field.', 4400, '', 'n65')
  await until(() => you.z < -96 && !foes.length); you.locked = true; setGoal(''); void walkTo(0, -101, 0.7); shot([-1.8, 1.1, -96], [0, 11, -138], 7, [-1.2, 1.4, -97], [0, 12.5, -138], 1.8); await beat(0.8)
  const facts = `struck ${blows} times, and every blow made another enemy. Stood still and took ${taken} blows without hitting back.`
  await ui.say(blows > 3 ? 'You hit well. Who taught you where it hurts?' : blows ? 'You stopped sooner than I did.' : 'You did not raise a hand. Then where did you put it?', 4600, 'Irath')
  await memory('wrath'); await reckon('wrath', facts, blows ? `You hit back ${blows} ${blows === 1 ? 'time' : 'times'}, and ${blows === 1 ? 'it' : 'each one'} made one more. It ended when you stopped.` : 'You did not hit back once, and it ended.'); await ui.fade(true, 1100)
}

// ================================================================ The Crossing
type Way = 'sloth' | 'greed' | 'wrath' | 'self'
const done = new Set<string>(); let goal: [number, number] | null = null
async function crossing(): Promise<Way> {
  const all = done.size >= 3; await enter('crossing', () => 0, { minX: -30, maxX: 30, minZ: -30, maxZ: 30 }); const set = await sets.buildCrossing(world, all ? new Set([...done, 'all']) : done), last = [...done].pop()
  const D = set.doors.find((d) => d.id === last); warp(D ? D.x * 0.76 : 0, D ? D.z * 0.76 : 17, D ? Math.atan2(-D.x, -D.z) : Math.PI); orbit.yaw = cam.yaw = D ? Math.atan2(D.x, D.z) : 0; wind.set(0.7, 0, 0.5)
  solid(0, 0, 2.35, () => !all); set.hooks.forEach((_, n) => { const a = (n / 8) * Math.PI * 2 + Math.PI / 8; solid(Math.cos(a) * 14.5, Math.sin(a) * 14.5, 0.5) }); for (let n = 0; n < 12; n++) { const a = (n / 12) * Math.PI * 2 + Math.PI / 12; solid(Math.cos(a) * 19, Math.sin(a) * 19, 2.0) }
  bound = (x, z) => { const d = Math.hypot(x, z), a = Math.atan2(x, z), door = Math.min(...[[-1, 0], [0, -1], [1, 0]].map(([p, q]) => Math.abs(Math.atan2(Math.sin(a - Math.atan2(p, q)), Math.cos(a - Math.atan2(p, q)))))), lim = door < 0.14 ? 24.6 : 21.4; return d > lim ? [(x / d) * lim, (z / d) * lim] : [x, z] }
  const v = await other({ cloak: '#4b4a45', lamp: 'lit', mask: true, scale: 0.94 }, 3.6, 1.6, 0); solid(3.6, 1.6, 0.45); writing(WRITINGS.crossing[0], -10.2, 2.7, 18.2, Math.PI - 0.45, 3.2); writing(WRITINGS.crossing[1], 13.0, 2.7, -13.0, -Math.PI / 4 - Math.PI / 2 + Math.PI / 2, 2.8)
  let way: Way | null = null, went = 0, spoke = false, near8 = false, shut = false; const open = set.doors.filter((d) => !done.has(d.id)); goal = all ? [0, 0] : [open[0].x, open[0].z]
  if (all) setGoal('Step into the well. Face the one who makes the excuses', () => [{ x: 0, y: 3.4, z: 0, label: 'The well' }]); else setGoal(done.size ? `Choose the next door. ${open.length === 1 ? 'One excuse' : 'Two excuses'} left` : 'Choose the excuse you use most', () => open.map((d) => ({ x: d.x * 0.94, y: 6.4, z: d.z * 0.94, label: `“${PLAIN[d.id].excuse}”` })))
  if (!done.size) folk.push({ f: v, met: false, hailed: false, k: { id: 'b', name: 'Vesper', sin: '', idea: '', cloak: '', greet: VESPER.first[0], ask: VESPER.ask, choices: VESPER.choices, clue: VESPER.first[1] } })
  tick = (dt) => {
    set.bell.rotation.z = Math.sin(world.time * 0.9) * 0.05 * (1 + swing * 6); swing = Math.max(0, swing - dt * 0.25); v.yawTo = Math.atan2(you.x - v.pos.x, you.z - v.pos.z); if (all) set.wl.intensity = 150 + Math.sin(world.time * 1.7) * 40
    for (const d of open) { const u = (d.fog.material as THREE.ShaderMaterial).uniforms, to = way === d.id ? smooth(0.15, 1.15, world.time - went) : 0; (u.me.value as THREE.Vector3).copy(d.fog.worldToLocal(hero.pos.clone())); u.go.value = to; if (to > 0) d.light.intensity = 260 + 900 * to }
    if (you.locked) return; for (const d of open) if (Math.hypot(you.x - d.x, you.z - d.z) < 2.4) { way = d.id; went = world.time } if (all && Math.hypot(you.x, you.z) < 2.9) way = 'self' /* at the rim: the stone itself cannot be walked through */
    const by = Math.hypot(you.x, you.z) < 3.6; if (!all && by !== shut) { shut = by; ui.hint(by ? `The well is shut. ${3 - done.size === 1 ? 'One door is' : `${3 - done.size} doors are`} still dark to you` : '') }
    const h = set.hooks[1]; if (!near8 && !all && Math.hypot(you.x - h.x, you.z - h.z) < 3.4) { near8 = true; void ui.say('An empty hook. The iron is worn smooth, at exactly the height of your hand.', 4600) } }
  let swing = 0; music({ behind: 0.36 }, { rate: 0.9, tone: 4200, fade: 6 })
  // the people whose stone you broke have come this far with you, and sit down to wait
  const kid = cameIn() ? await other({ cloak: '#8a5a3c', scale: 0.64, pose: 'kneel' }, -4.3, 4.6, 0.5) : null, sela = story.lights.includes('Sela') ? await other({ cloak: '#8d6b4c' }, -5.6, 3.7, 0.6) : null; if (kid) solid(-4.3, 4.6, 0.4); if (sela) solid(-5.6, 3.7, 0.4)
  let saidKid = false, saidSela = false, tKid = 0; const was = tick; tick = (dt) => { was(dt); if (you.locked) return
    if (kid) { const d = Math.hypot(you.x - kid.pos.x, you.z - kid.pos.z); if (d < 6) kid.yawTo = Math.atan2(you.x - kid.pos.x, you.z - kid.pos.z); if (d < 4 && !saidKid && !talking) { saidKid = true; tKid = world.time; const n = Math.min(3, done.size); void ui.say(['I can wait here. I am good at waiting.', 'Was he in there? No. You would look different.', 'One more, and then he has to come home.', 'He is down there. Tell him I waited.'][n], 3600, 'The child', ['c11', 'c12', 'c13', 'c14'][n]) } }
    if (sela) { const d = Math.hypot(you.x - sela.pos.x, you.z - sela.pos.z); if (d < 6) sela.yawTo = Math.atan2(you.x - sela.pos.x, you.z - sela.pos.z); if (saidKid && d < 3 && !saidSela && !talking && world.time > tKid + 4.5) { saidSela = true; void ui.say('It is warmer where you have been.', 3000, 'Sela', 's5') } } }
  /** The first time: he gets here before you, and goes down where you cannot follow. */
  const escape = async () => {
    const he = await other({ cloak: '#b9b3aa', mask: true, armour: true, fighter: true }, 0.4, 9.6, Math.PI); return async () => {
      let e = 0, down = false; const prev = tick; tick = (dt) => { prev(dt); e += dt; const RUN = 1.25; if (down) return
        if (e < RUN) { he.vel.set(0, 0, -5.8); he.pos.set(0.4 * (1 - e / RUN), 0, 9.6 - (7.2 * e) / RUN) } else { const k = (e - RUN) / 0.62; he.vel.set(0, 0, -2); he.pos.set(0, 1.5 * Math.sin(Math.PI * Math.min(1, k * 0.8)) + 0.66 * Math.min(1, k * 2) - 3.4 * Math.max(0, k - 0.62) * 2.4, 2.4 * (1 - Math.min(1, k * 1.15))); if (he.pos.y < -1.2) { down = true; he.opacity(0); he.frozen = true; sound.play('bell'); sound.play('break'); swing = 1; world.shake = 0.9; ui.flash('light'); dust.burst(new V(0, 0.7, 0), 60, 2.4, 0.8); sparks.burst(new V(0, 0.7, 0), 40, 2.6, 0.3) } }
        he.floor = he.ground = 0; he.yawTo = Math.PI }
      shot([2.6, 1.5, 13.4], [0, 1.3, 4], 2.6, [2.2, 1.7, 8.4], [0, 1.0, 0], 7); camera(0, true); await until(() => down, 4); await beat(0.9); tick = prev } }
  const see = () => shot(all ? [9, 3.4, 11] : [-5, 9.5, 15.5], all ? [0, 1, 0] : [1, 5, -14], 7, all ? [3.6, 2.6, 6.4] : [-2.4, 3.2, 13.5], all ? [0, 0.6, 0] : [0, 3.8, -14], 9)
  if (!D) see(); else shot([you.x * 0.78 + 1, 1.5, you.z * 0.78], [you.x, 1.4, you.z], 4, [you.x * 0.7 + 1.2, 1.6, you.z * 0.7], [you.x, 1.4, you.z], 9)
  const flee = !D && !all && cameIn() ? await escape() : null
  await ready(); void ui.fade(false, 900); ui.bars(true); if (flee) { await flee(); see(); camera(0, true) } if (!D) { void ui.title('The Crossing', 'Eight hooks. Seven lamps. One bell'); if (flee) void ui.say(VESPER.first[2], 4200, 'Vesper'); await beat(3) } else await beat(0.8)
  if (D) { // his lamp is hung again
    const n = ['sloth', 'greed', 'wrath'].indexOf(last!), idx = [0, 2, 3][n], h = set.hooks[idx]; shot([h.x * 0.55, 2.2, h.z * 0.55 + 1.5], [h.x, h.y - 0.2, h.z], 3, [h.x * 0.66, 2.6, h.z * 0.66 + 0.8], [h.x, h.y, h.z], 9); camera(0, true); (set.flames[n].material as THREE.ShaderMaterial).uniforms.p.value = 0; await beat(0.5); (set.flames[n].material as THREE.ShaderMaterial).uniforms.p.value = 7; sparks.burst(h, 60, 2, 0.2, 0.4); sound.play('light'); sound.play('bell'); swing = 1; world.shake = 0.4; await beat(1.4) }
  if (all) { see(); camera(0, true); sting('hook', 0.8, 0.86); await beat(1.6) }
  cam.shot = null; orbit.yaw = cam.yaw = D ? Math.atan2(you.x, you.z) : 0; ui.bars(false); you.locked = false; if (done.size) void ui.say(VESPER.after[done.size - 1], 4200, 'Vesper'); else void ui.say(VESPER.first[3], 5000, 'Vesper').then(() => { if (!you.locked && !talking) void ui.say(VESPER.first[4], 3400, 'Vesper') })
  await until(() => way !== null); const w = way as unknown as Way; goal = null; you.locked = true; setGoal(''); ui.hush(); ui.hint(''); sound.play('bell'); hush(2)
  if (w === 'self') { ui.bars(true); shot([2.4, 5.5, 3.2], [0, 0.2, 0], 2.4, [0.6, 6.5, 0.8], [0, 0.2, 0], 5); await walkTo(0, 0, 0.5); hero.pos.y = 0; const t0 = world.time; const o = tick; tick = (dt) => { o(dt); hero.pos.y = -Math.pow(world.time - t0, 2) * 2.4 }; ui.flash('light'); await secs(0.8) }
  else { const d = set.doors.find((q) => q.id === w)!, b = Math.hypot(d.x, d.z); ui.bars(true); shot([d.x * (1 - 6 / b) + 1.2, 1.5, d.z * (1 - 6 / b) + 1.2], [d.x, 2.6, d.z], 2.6, [d.x * (1 - 1.6 / b), 2.0, d.z * (1 - 1.6 / b)], [d.x * 1.2, 2.6, d.z * 1.2], 4); void walkTo(d.x * 1.4, d.z * 1.4, 0.6); await secs(1.6); punch = 1.4; ui.flash('light') }
  await ui.fade(true, 700, w === 'self'); return w
}
/** The dark between two doors. Something enormous is awake in it. Any key moves on. */
async function passage(w: Way) {
  await enter('void', () => 0, { minX: -9, maxX: 9, minZ: -40, maxZ: 20 }); const set = await sets.buildVoid(world, w); warp(0, 7); wind.set(0.6, 0, 1.4); ui.bars(true); music({ face: 0.5 }, { fade: 2, tone: 3400, rate: 0.9 }); let skip = false, on = 0; const K = () => { skip = true }
  tick = (dt) => { set.key.intensity = damp(set.key.intensity, on * 900, 1.3, dt); set.under.intensity = damp(set.under.intensity, on * 70, 1.3, dt); set.big.position.y = Math.sin(world.time * 0.5) * 0.12; if (on) set.big.rotation.x = damp(set.big.rotation.x, 0.09, 0.5, dt) }
  shot([0.7, 1.45, 3.4], [0, 1.4, 7], 5, [-0.5, 1.6, 1.2], [0, 1.5, 6], 9); await ready(); void ui.fade(false, 900); addEventListener('keydown', K); addEventListener('pointerdown', K); void walkTo(0, -6, 0.32); void ui.say(PASSAGE[w], 4600); await until(() => skip, 1.5)
  shot([1.1, 0.7, you.z + 4.6], [0, 6.5, -30], 6, [0.5, 1.5, you.z + 2.2], [0, 9.5, -30], 5); camera(0, true); on = 1; world.shake = 0.7; sting('hook', 0.9, 0.86); sound.play('thunder'); await until(() => skip, 3); removeEventListener('keydown', K); removeEventListener('pointerdown', K)
  punch = 1.4; world.shake = 0.8; sound.play('break'); ui.flash('light'); auto = null; await ui.fade(true, 650); ui.bars(false)
}

// ================================================================ The Self
/** Why the mask held, in plain words, so the next answer can be better. */
const heldWhy = (v: oracle.Heard | null, i: number) => (i === -2 ? 'You said nothing. That is what the mask wants.' : i >= 0 ? 'The mask holds. That is one more excuse. It is about someone or something else, not you.' : !v!.answers ? 'The mask holds. That does not answer the question.' : v!.blamed ? 'The mask holds. You put it on someone else.' : 'The mask holds. That is what happened. Say why, and say your own part in it.')
/** How many excuses he has already been faced with. */
let faced = 0
async function self() {
  await enter('self', () => 0, { minX: -14, maxX: 14, minZ: -17, maxZ: 11 }); const set = await sets.buildSelf(world); warp(0, 7); wind.set(0.4, 0, 0.3)
  // You both fight inside one ring of shallow water. Neither of you can back out of reach of the other.
  const RING = 11.5, MID = -3; let deep = 0; bound = (x, z) => { const d = Math.hypot(x, z - MID); if (d <= RING) return [x, z]; deep = 1.6; return [(x / d) * RING, ((z - MID) / d) * RING + MID] }
  const o = await other({ cloak: '#b9b3aa', lamp: 'dark', mask: true, armour: true, sword: true, fighter: true }, 0, -9, 0)
  let ox = 0, oz = -9, kx = 0, kz = 0, back = 0, mode: 'mirror' | 'wait' | 'near' | 'wind' | 'hit' | 'reel' | 'open' | 'gone' = 'mirror', t = 0, guards = 0, need = 1, stepT = 0, resolve = 1, side = 1, fallen = false, quick = 0.95, knows = false, quiet = 0
  const dist = () => Math.hypot(you.x - ox, you.z - oz) || 0.01, rows = ledger.length || 3; let cracked = 0
  /** What has to be beaten before he will listen. Each excuse works the way it did behind its door, so the player already knows how. */
  interface Round { note: string; call: string; how: string; left: () => number; total: () => number; over: () => boolean; tick?: (dt: number, d: number) => void; hit?: () => boolean; clear?: () => void }
  let round: Round | null = null, name = ''; const how = () => round?.how ?? 'Hold {block} when he swings.'
  const seen1 = new FoeLight()
  /** Every time you go down he gets slower and his blows get lighter. After the second time your light stops him by itself. Nobody is kept here. */
  let falls = 0, lastHold = -9, late = 0; const ease = () => Math.min(2, falls), SLOW = [1, 1.4, 1.8], HARM = [0.17, 0.09, 0.03]
  /** A sword cannot hurt a reflection. The blow runs back along the blade and lands on the one who swung, and the game says so at once. */
  let own = 0
  const land = () => {
    if (mode === 'open' || mode === 'gone' || mode === 'mirror' || fallen) return; own++; const at = hero.chest, d = dist(), p = hero.face.clone().project(world.cam)
    impact(0.2, 1.3); world.shake = 1.2; sound.play('plate'); for (let n = 0; n <= 28; n++) sparks.burst(o.chest.lerp(at, n / 28), 3, 0.5, 0.05, 0.3); sparks.burst(at, 50, 4.2, 0.2); set.ripple(you.x, you.z, 2.2)
    hero.play('hit', { speed: 1.1, fade: 0.04 }); you.vx += ((you.x - ox) / d) * 10; you.vz += ((you.z - oz) / d) * 10; ui.foeNo(); ui.pop('You hurt yourself', (p.x + 1) / 2, (1 - p.y) / 2 - 0.05, 'bad'); quiet = world.time + 3; hurt(HARM[ease()])
    if (fallen) return; if (own > 1) { ui.call(`Your sword only hurts you. ${how()}`, 'loud'); return }
    // the first time, everything waits until it has been read
    after(0.32, () => { if (fallen || mode === 'open') return; let waited = 0, held = 0; hush(1.6); ui.call('That hurt you, not him.', 'stop')
    brake = (real) => { const was = waited; waited += real; held = input.held.has('hold') ? held + real : 0; if (waited < 1.7) return true; if (was < 1.7) ui.call(`He is you. Your sword cannot hurt him.<br>${how()}`, 'stop'); if (held < 0.35 && waited < (need ? 8 : 4)) return true; ui.call(held && need ? 'Good. Keep holding. Let him swing.' : how(), 'loud'); if (mode === 'near') t = Math.min(t, 0.3); return false } })
  }
  const hurt = (n: number) => { resolve = Math.max(ease() === 2 ? 0.25 : 0, resolve - n); ui.flash('hurt'); ui.ouch(); sound.play('hurt'); sound.effort('hurt'); you.stun = 0.35; if (resolve < 0.01) kneel() }
  /** Nothing left. He waits for you to get up. */
  const kneel = () => { if (fallen) return; fallen = true; falls++; you.stun = 99; if (need) mode = 'near'; t = 99; hero.play('fall', { from: 0.2, speed: 1.4, hold: true, fade: 0.15 }); hush(2); ui.call('You are down, but this is not over. Get up.', 'loud')
    after(2.4, () => { fallen = false; hero.play('kneel', { back: true, speed: 1.8, fade: 0.4 }); you.stun = 1.2; resolve = 1; t = 2.4; sound.play('light'); ui.flash('warm'); sparks.burst(hero.lantern!.position, 60, 2.4, 0.1); ui.call(!need ? how() : falls === 1 ? 'He is slower now. Hold {block} when he swings.' : 'Your light holds by itself now. Do not hit him. Let him swing.', 'loud') }) }
  /** Your light meets his sword. */
  let misses = 0
  const stopped = () => { guards++; misses = 0; hero.play('blocked', { fade: 0.04 }); sound.play('guard'); sound.effort('hold'); world.shake = 0.7; impact(0.09, 1); hush(0.8); sparks.burst(hero.lantern!.position, 50, 3.6, 0.1); ui.flash('warm'); set.ripple(you.x, you.z, 1.8); const d = dist(); kx = ((ox - you.x) / d) * 8; kz = ((oz - you.z) / d) * 8; mode = 'reel'; t = 1.15; o.play('gut', { speed: 0.95, fade: 0.05 }); if (guards < need) { ui.call(knows ? 'He is weaker.' : 'Your light stopped his sword. He is weaker now. Do it again.', 'loud'); unsay(knows ? 1.5 : 3.5) }; knows = true }
  const struck = () => { misses++; world.shake = 1; impact(0.1, 1); hero.play('hit', { speed: 1.3, fade: 0.05 }); const d = dist(); you.vx += ((you.x - ox) / d) * 7; you.vz += ((you.z - oz) / d) * 7; set.ripple(you.x, you.z, 1.6); hurt(HARM[ease()]); if (!fallen && world.time > quiet && (!knows || misses > 1)) { ui.call('He hit you. Hold {block} when he swings.', 'loud'); unsay(3.5) } }
  /** Pressing a little too early or a little too late still counts. */
  const judge = () => { if (dist() > 3.3 || fallen) return; if (you.guard > 0.5 || world.time - lastHold < 0.4 || ease() === 2) stopped(); else late = 0.2 }
  tick = (dt) => {
    if (input.held.has('hold')) lastHold = world.time; if (late > 0) { late -= dt; if (fallen) late = 0; else if (world.time - lastHold < 0.05) { late = 0; stopped() } else if (late <= 0) struck() }
    t -= dt; stepT -= dt; deep -= dt; const sp = Math.hypot(you.vx, you.vz), fight = !you.locked && mode !== 'mirror' && mode !== 'gone'; if (sp > 0.6 && stepT < 0) { stepT = 0.42; set.ripple(you.x, you.z, 0.7) }
    const dx = you.x - ox, dz = you.z - oz, d = Math.hypot(dx, dz) || 0.01; let vx = 0, vz = 0
    if (!fallen) resolve = Math.min(1, resolve + dt * 0.03); ui.meter('Your strength', fight ? resolve : null); ui.foe(`The Other: ${name}`, fight && round ? Math.max(0, round.left()) : null, round?.total() ?? 1, round?.note); ui.hint(deep > 0 && fight ? 'Too deep. He is behind you' : '')
    stance(fight, dt)
    hero.ready = damp(hero.ready, fight ? 1 : 0, 7, dt); hero.brace = damp(hero.brace, you.guard > 0.3 ? 1 : 0, 14, dt); o.ready = damp(o.ready, mode === 'mirror' || mode === 'wait' || mode === 'open' || mode === 'gone' ? 0 : 1, 5, dt)
    if (mode === 'mirror') { vx = clamp((you.x - ox) * 3, -4, 4); vz = clamp((-you.z - 1 - oz) * 1.4, -3, 3) }
    else if (mode === 'near' && !you.locked && !fallen) { // he walks you down, then circles, then swings
      if (d > 2.6) { const s = Math.min(3.4, (d - 2) * 2.4); vx = (dx / d) * s; vz = (dz / d) * s } else { vx = (-dz / d) * side * 1.15; vz = (dx / d) * side * 1.15; if (d < 1.7) { vx -= dx / d; vz -= dz / d } }
      if (t < 0 && d < 2.9) { const [name, at] = SWINGS[Math.floor(Math.random() * SWINGS.length)]; mode = 'wind'; t = quick * SLOW[ease()]; o.play(name, { speed: at / t, fade: 0.14 }); sound.play('warn'); glint.on(o) } }
    else if (mode === 'wind') { if (d > 1.8) { const s = Math.min(6, (d - 1.7) * 6); vx = (dx / d) * s; vz = (dz / d) * s } if (t < 0) { mode = 'hit'; t = 0.8; o.tempo = 1.1; sound.play('swing'); judge() } }
    else if ((mode === 'hit' || mode === 'reel') && t < 0) { mode = 'near'; t = rand(0.5, 1.1); side = -side }
    if (fight && !fallen) round?.tick?.(dt, d); if (mode === 'wait' && back) { vx = (-dx / d) * back; vz = (-dz / d) * back }
    if (input.tapped('strike') && fight && !hero.striking && you.stun <= 0 && !round?.hit?.()) { if (d < 3.1 && d > 2.1) hero.strike('lunge', 1.5, 0.36); else hero.strike(); sound.play('swing'); sound.effort('swing'); if (d < 3.1) { hero.yawTo = Math.atan2(-dx, -dz); after(0.18, land) } }
    kx *= Math.exp(-5 * dt); kz *= Math.exp(-5 * dt); ox += (vx + kx) * dt; oz += (vz + kz) * dt; const od = Math.hypot(ox, oz - MID); if (od > RING - 1) { ox = (ox / od) * (RING - 1); oz = ((oz - MID) / od) * (RING - 1) + MID }
    if (fight && !fallen) shove(ox, oz, 1.3)
    if (mode === 'wind' && fight && !fallen && (!knows || misses > 1)) beside(o, you.guard > 0.4 ? 'Keep holding' : '{rmb}hold to stop him', you.guard < 0.4) // later his swing is the only signal
    you.face = Math.atan2(ox - you.x, oz - you.z); seen1.at(o.pos, you.locked ? 0.85 : 0.8, dt)
    o.vel.set(vx, 0, vz); o.pos.set(ox, 0, oz); o.yawTo = Math.atan2(dx, dz); if (Math.hypot(vx, vz) > 0.6 && Math.random() < dt * 2.4) set.ripple(ox, oz, 0.6) }
  watch = () => (!you.locked && mode !== 'mirror' && mode !== 'gone' ? { x: ox, z: oz, slack: 0.06, side: 0.74, lock: true } : null)
  music({ face: 0.5 }, { fade: 7, tone: 3200, rate: 0.94 })
  shot([7, 1.2, 12], [-1, 3.5, -6], 3.2, [1.6, 1.7, 12], [0, 2, -12], 9); await ready(); void ui.fade(false, 2000); void ui.title('The Still Water', 'No one has ever got past the last guard'); await beat(3); cam.shot = null; you.locked = false
  await until(() => dist() < 8 || you.z < 3.5, 2.5); hush(2.2); you.locked = true
  const cut = () => camera(0, true), near = (a = 1) => { face(o, a, 1.5); cut() }
  /** They stand face to face, still, inside the ring. Whoever is talking, nobody walks out of the picture. */
  const meet = (gap = 2.1) => { const d = dist(), ux = (you.x - ox) / d, uz = (you.z - oz) / d; let mx = (you.x + ox) / 2, mz = (you.z + oz) / 2 - MID; const k = Math.min(1, (RING - 2.6) / (Math.hypot(mx, mz) || 1)); mx *= k; mz = mz * k + MID; mode = 'open'; kx = kz = 0; ox = mx - (ux * gap) / 2; oz = mz - (uz * gap) / 2; o.place(ox, 0, oz, Math.atan2(ux, uz)); warp(mx + (ux * gap) / 2, mz + (uz * gap) / 2, Math.atan2(-ux, -uz)) }
  const two = (a = 1, side = false) => both(o, a, side)
  if (!ledger.length) for (const realm of ['sloth', 'greed', 'wrath'] as const) ledger.push({ realm, did: 'You came straight here.', facts: 'walked straight to the last guard', truth: '' }); ui.beaten(ledger.length)
  for (const r of ledger.slice(0, faced)) if (r.truth) { o.crack(); cracked++; if (r.realm === 'wrath') o.disarm() } // picked up again where it was left
  meet(); two(); sting('hook', 0.9, 0.86); if (!faced) { sound.play('bell'); void ui.title('The Other', 'He makes your excuses. He is you.') } await beat(faced ? 0.8 : 3.6); if (faced) { if (faced < ledger.length) await ui.say('Listen.', 1500, 'The Other') } else { const saw = weight.ignored; await ui.say('There you are. Everyone always expects a monster.', 4200, 'The Other'); two(-1, true); if (weight.road) await ui.say(weight.roadLit ? `${weight.road} people knelt on the road in, holding out a hand. You stopped for ${weight.roadLit}. I counted, since you did not.` : `${weight.road} people knelt on the road in, holding out a hand. You did not stop once.`, 6000, 'The Other', 'o2'); else await ui.say(saw ? `Inside, ${saw} more. ${saw === 1 ? 'You know which one' : 'You saw every one of them'}. You had somewhere to be.` : 'Inside, you left no one behind. So you do know how. That is what makes the rest of it interesting.', 6200, 'The Other', saw ? 'o3' : 'o4')
  await card('The last guard', 'This is The Other. He is you.', ['He is the one who makes your excuses. Beat him, and the morning comes.', 'Your sword cannot hurt him. He will use each excuse once more: beat it the way you did behind its door, then tell him the truth.'], 13000) }
  /** You at one end of the ring, him at the other. */
  const line = (gap: number) => { shatter.add(); ox = 0; oz = MID - gap / 2; kx = kz = back = 0; o.release(0.2); o.place(ox, 0, oz, 0); warp(0, MID + gap / 2, Math.PI); orbit.yaw = cam.yaw = orbit.pitch = 0; you.guard = you.heavy = hero.bow = 0 }
  const gold = many(kit.coin, new THREE.MeshStandardMaterial({ color: '#ffb84a', metalness: 1, roughness: 0.28, emissive: '#ff9a30', emissiveIntensity: 0.25 }), Array.from({ length: 40 }, () => new THREE.Matrix4().makeScale(0, 0, 0))); gold.frustumCulled = false; gold.userData.moves = true; world.scene.add(gold)
  /** “Later”: the step you left stands between you, and it grows while you wait. */
  const later = (i: number): Round => {
    line(6.4); mode = 'wait'; need = 0; void ui.say('This is yours. I kept it for you.', 3000, 'The Other'); const q = mkStone(given.steps[Math.min(4, 1 + i)], 0, MID + 0.15, 1.02); q.hp = 4 - i; q.to = 1; let most = q.hp, wait = 0; solid(q.x, q.z, 1.3, () => wide(q)); sound.play('rise'); world.shake = 0.8; set.ripple(q.x, q.z, 2.4)
    return { call: '{hit} Break the stone. It grows while you wait.', how: 'Break the stone. {hit} click to hit it.', note: 'It grows while you wait', left: () => (q.dead ? 0 : q.hp), total: () => most, over: () => q.dead,
      tick: (dt) => { const by = stand(q, dt); if (by) tag(q); if (q.dead || q.up < 0.9) return; wait += dt; if (wait > 4.5 && q.hp < 7) { wait = 0; q.hp++; most = Math.max(most, q.hp); q.big *= 1.09; q.g.scale.setScalar(1.3 * q.big); world.shake = 0.5; sound.play('rise'); set.ripple(q.x, q.z, 2); ui.call('It is growing. {hit} Hit it.', 'loud') } },
      hit: () => { if (!wide(q) || Math.hypot(you.x - q.x, you.z - q.z) > 4.2) return false; wait = 0; chip(q, () => { set.ripple(q.x, q.z, 2.4) }); return true }, clear: () => { q.dead = true; shatter.hide(); world.scene.remove(q.g, q.glow) } }
  }
  /** “I wanted something else more”: he fills your hands, so you cannot come any closer. */
  const other2 = (i: number): Round => {
    line(6.4 - i * 0.7); mode = 'wait'; need = 0; void ui.say('You know this one.', 2200, 'The Other'); const N = 34 - i * 9, fly = Array.from({ length: N }, (_, k) => ({ at: 0.5 + k * 0.045, p: o.chest, v: new V(), s: 0, out: false })), m = new THREE.Object3D(); let held = 0, gone = 0, clock = 0, td = 0, told = false
    return { call: 'He fills your hands with gold, so you cannot reach him. Hold {hold} to drop it.', how: 'Drop the gold, then walk up to him. Hold {hold}.', note: 'You cannot reach him while you carry it', left: () => (gone >= N ? 0 : Math.max(1, Math.ceil(((N - gone) / N) * 5))), total: () => 5, over: () => gone >= N && dist() < 2.5,
      tick: (dt, d) => { clock += dt; you.heavy = damp(you.heavy, clamp(held / 26), 5, dt); hero.bow = you.heavy * 0.5; back = held + (N - gone - held) > 0 && d < 4.4 ? 3.4 : 0
        fly.forEach((c, k) => { if (c.s === 0 && clock > c.at) { c.s = 1; c.p = o.chest } if (c.s === 1) { const e = hero.chest.sub(c.p), l = e.length(); if (l < 0.35) { c.s = 2; held++; sound.play('coin', k % 14) } else c.p.addScaledVector(e, Math.min(1, (13 * dt) / l)) } if (c.s === 3) { c.v.y -= 11 * dt; c.p.addScaledVector(c.v, dt); if (c.p.y < 0.02) { c.s = 4; if (k % 3 === 0) set.ripple(c.p.x, c.p.z, 0.5) } }
          m.position.copy(c.p); m.rotation.set(world.time * 7 + k, k, world.time * 5); m.scale.setScalar(c.s === 1 || c.s === 3 ? 0.55 : 0); m.updateMatrix(); gold.setMatrixAt(k, m.matrix) }); gold.instanceMatrix.needsUpdate = true
        if (you.guard > 0.5 && held > 0) { td -= dt; if (td < 0) { td = 0.05; const c = fly.find((x) => x.s === 2)!; c.s = 3; c.p = hero.chest; c.v.set(rand(-1.6, 1.6), rand(1, 2.4), rand(-1.6, 1.6)); held--; gone++; sound.play('drop', gone % 20) } }
        if (gone >= N && !told) { told = true; sound.play('light'); ui.flash('warm'); ui.call('Your hands are free. Walk up to him.', 'loud') } if (told) beside(o, 'Walk up to him'); else if (held > 0) at3(hero.face.clone().setY(hero.face.y + 0.25).add(new V(1, 0, 0).applyQuaternion(world.cam.quaternion).multiplyScalar(1.15)), you.guard > 0.4 ? 'Keep holding' : '{hold}hold to drop the gold') },
      clear: () => { for (let k = 0; k < 40; k++) gold.setMatrixAt(k, new THREE.Matrix4().makeScale(0, 0, 0)); gold.instanceMatrix.needsUpdate = true; you.heavy = hero.bow = back = 0 } }
  }
  /** “It is their fault”: he blames you with the sword. It ends when you do not hit back. */
  const fault = (i: number): Round => { line(4.6); mode = 'near'; t = 1; guards = 0; need = 3 - i; quick = 1.05 - i * 0.05; return { call: 'He blames you. Do not hit back. Hold {block} when he swings.', how: 'Hold {block} when he swings.', note: 'It falls when your light stops his sword', left: () => need - guards, total: () => need, over: () => guards >= need } }
  const ROUND = { sloth: later, greed: other2, wrath: fault }, SAYS = { sloth: 'You were not supposed to say that out loud.', greed: 'That one hurt. Good.', wrath: 'You stayed. That will do. Nobody ever stays.' }
  for (let i = faced; i < ledger.length; i++) {
    const r = ledger[i], P = PLAIN[r.realm], K = given.picks[r.realm], said1 = care(() => oracle.voice(r.realm, (r.facts + ' ' + told.filter((_, n) => n % 3 === i || told.length < 3).map((x) => `They also ${x.told}.`).join(' ')).slice(0, 395), given.name), 'You are fine. Good. Let us leave it there.')
    // first the excuse itself, once more
    if (i) await ui.fade(true, 260); cam.shot = null; focus = null; name = `“${P.excuse}”`; round = ROUND[r.realm](i); you.face = Math.PI; camera(0, true); resolve = Math.max(resolve, 0.7); you.locked = false; if (i) void ui.fade(false, 350); setGoal('Beat The Other'); ui.call(round.call, 'loud'); unsay(9); let again = world.time + 16, left = round.left()
    const t0 = world.time; await until(() => { if (round!.left() !== left) { left = round!.left(); again = world.time + 16 } else if (world.time > again && !ui.said && !fallen) { again = world.time + 16; ui.call(round!.how, 'loud'); unsay(6) } return round!.over() || (world.time - t0 > [45, 32, 20][ease()] && !fallen && mode !== 'wind') }); ui.call('That excuse is beaten. Now tell him the truth.', 'loud'); mode = 'open'; o.play('hit', { speed: 0.7, fade: 0.1 }); slow = 0.5; setGoal(''); await secs(i ? 1.2 : 1.6); round.clear?.(); round = null
    // then his mask, which no blade can touch
    ui.call(''); you.locked = true; need = 1; meet(); two(i % 2 ? -1 : 1, i === 1); const late = after(0.5, () => ui.thinking(true)); void late; const said = await said1; ui.thinking(false); await ui.say(said, Math.max(4200, said.length * 66), 'The Other'); ui.thinking(false); let why = '', opts = [K.honest[0], K.blame[0], K.honest[1], K.blame[1]]; if (i % 2) opts = [opts[1], opts[2], opts[3], opts[0]]
    for (let tries = 0; ; tries++) {
      ui.voice('', tries ? 'o10' : 'o9'); const a = await ask({ kicker: why || `“${P.excuse}”. He says: ${said}`, question: tries ? P.simple : P.truth, options: opts, help: tries ? `Say one true thing about yourself. For example: “${P.example}”` : 'Why he asks: only a true answer cracks his mask. Another excuse will not.', placeholder: 'I ...', skip: tries ? 'I am not ready to say it' : 'Stay silent' }); two(i % 2 ? -1 : 1)
      let v: oracle.Heard | null = null; if (a.i === -1) { ui.thinking(true); v = await care(() => oracle.read(r.realm, r.facts, a.text, given.name, tries ? P.simple : P.truth), { named: false, owned: false, blamed: false, quote: '', reply: 'Then let it rest here.', breaks: false, answers: true }); ui.thinking(false) }
      if (a.i >= 0 ? K.honest.includes(a.text) : v?.breaks) {
        solemn = true; r.truth = tidy(a.text); near(i % 2 ? -1 : 1); await secs(0.7); const c = o.crack() ?? o.face; cracked++; sound.play('plate'); impact(0.22, 1); hush(2.6); music({ face: 0.5 + i * 0.12 }, { tone: 5000 + i * 5000, rate: 0.96 + i * 0.02, fade: 5 }); ui.flash('light'); world.shake = 1; bits.burst(c, 34, 0.035, 2.2, 0.12); sparks.burst(c, 50, 2.4, 0.1); set.ripple(ox, oz, 2.2)
        const more = ledger.length - 1 - i; ui.call(cracked < rows ? `That was true, so his mask cracked.${more ? ` ${more === 1 ? 'One more truth' : 'Two more truths'} to go.` : ''}` : 'That was true. His mask is broken.', 'loud'); unsay(5); await secs(1.1); two(i % 2 ? 1 : -1, r.realm === 'greed')
        // each truth takes something else from him: his ground, his legs, his sword
        if (r.realm === 'sloth') o.play('hit', { speed: 0.8, fade: 0.1 }); else if (r.realm === 'greed') { o.play('kneel', { speed: 1, hold: true, fade: 0.2 }); set.ripple(ox, oz, 1.6) } else { o.disarm(); sound.play('plate'); set.ripple(ox + 0.6, oz + 0.3, 2.2) }
        await ui.say(SAYS[r.realm], 2600, 'The Other'); solemn = false; if (v?.reply) await ui.say(v.reply, Math.max(3000, v.reply.length * 66), 'The Other'); break }
      if (tries && (a.i === -2 || tries >= 3)) { await ui.say('Good. Quiet is where I live.', 2600, 'The Other'); break } // nobody is kept here against their will; the mask just stays on
      why = heldWhy(v, a.i); if (a.i >= 0) opts = opts.filter((x) => x !== a.text); sound.play('hurt'); ui.flash('hurt'); world.shake = 0.7; await ui.say(tries ? 'There. That is better. Stay with me.' : 'Yes. None of it was you.', 2400, 'The Other') }
    faced = i + 1; keep()
  }
  o.release(0.3)
  meet(); const D = dist(), wx = (you.x - ox) / D, wz = (you.z - oz) / D; two(1, true); music({ shore: 0.3 }, { from: 0, fade: 6, tone: 3000 }); await secs(1.4); await ui.say(OTHER.first, 4200, 'The Other'); await ui.say('I was only ever trying to keep you from feeling it.', 4600, 'The Other'); await ui.say('I am very tired.', 3200, 'The Other')
  mode = 'gone'; two(-1); await secs(0.8); void ui.say('You could strike him now. You hold out the lamp instead.', 4600); poseHold = 1; void walkTo(ox + wx * 1.15, oz + wz * 1.15, 0.35); await secs(2.6); o.lamp = 1; sound.play('light'); sparks.burst(o.lantern!.position, 60, 1.6, 0.1, 0.8); await secs(2.2); sound.play('bell'); ui.flash('light'); await ui.fade(true, 1500, true); poseHold = 0; return set
}

// ================================================================ Dawn
/** Lines cut into one stone, from the top down. */
function inscribe(lines: string[][], w: number, h: number, k: number, sun: [number, number, number], ppm = 210) {
  const SIZE: Record<string, number> = { role: 0.25 * k, name: (lines.length > 1 && k > 1 ? 0.6 : k > 1 ? 0.98 : 0.37), small: 0.255 }, GAP: Record<string, number> = { role: 1.35, name: 1.3, small: 1.34 }, full = lines.reduce((a, [q]) => a + SIZE[q] * GAP[q], 0); let y = (h + full) / 2
  const cuts: Cut[] = lines.map(([q, t]) => { const z = SIZE[q]; y -= z * GAP[q]; return { text: t, x: w / 2, y: y + z * (GAP[q] - 1) * 0.75, size: z, role: q === 'role' } })
  return new Carving(w, h, cuts, sun, world.level > 3 ? ppm / 2 : ppm)
}
/** Everyone this player has really met, in the order of the road. */
function cast() {
  const g = (id: string) => KEEPERS[id as keyof typeof KEEPERS].name, names = [...(story.lights.includes('Sela') ? ['Sela'] : []), ...(story.gate || done.has('greed') ? ['The child'] : []), ...(story.gate || done.size ? ['Vesper'] : []), ...(done.has('sloth') ? ['Dormis'] : []), ...(done.has('greed') ? ['Aurex'] : []), ...(done.has('wrath') ? ['Irath'] : []), ...Object.keys(KEEPERS).filter((id) => met.has(g(id).toLowerCase())).map(g)]
  return [...new Set(names)]
}
async function dawn() {
  await enter('shore', sets.shoreY, { minX: -2.9, maxX: 2.9, minZ: -92, maxZ: 6 }); sound.setMood('dawn'); music({ dawn: 0.6 }, { fade: 6 }); const set = await sets.buildShore(world, true), kn = set.kn, helped = new Set(story.road); hero.lamp = 1
  warp(0, 1); wind.set(1.2, 0, 1.0); you.speed = 0.28; kn.day(); let over = false, idle = 0, grown = 0; const all = ledger.length > 0 && ledger.every((r) => r.truth), up = kn.spots.map(() => 0), cards = document.body.classList
  // the names, cut where the sun can reach them
  const names = cast(), two = (a: string[]) => Array.from({ length: Math.ceil(a.length / 2) }, (_, i) => ['small', a.slice(i * 2, i * 2 + 2).join(', ')]), roll = ROLL.road.map((q) => {
    const b = sets.ROADSTONES.find((r) => r.z === q.z && r.x > 0 === (q.side === 'right'))!, big = b.sx > 1.3, lines = q.lines.flatMap((l) => (l[0] === 'cast' ? two(names) : [l])), c = b.floor ? inscribe(lines, 4.9, 1.5, 1.5, [-0.35, 0.85, 0.3], 150) : inscribe(lines, big ? 3.7 : 2.8, 2.7, big ? 1.3 : 1, [q.side === 'left' ? 0.8 : -0.8, 0.42, 0.34])
    if (b.floor) { c.mesh.scale.y = 1.9; c.mesh.rotation.x = -Math.PI / 2 + sets.slope(q.z); c.mesh.position.set(0, groundY(0, q.z) + 0.128, q.z); c.ink(1.5) } else { c.mesh.position.set(b.x + Math.sin(b.ry) * 0.29, b.y + (big ? 3.3 : 3.05), b.z + Math.cos(b.ry) * 0.29); c.mesh.rotation.y = b.ry }
    world.scene.add(c.mesh); return { c, z: q.z } })
  tick = (dt) => {
    kn.tick(dt); const a = input.axis(); idle = you.locked || a.x || a.y ? 0 : idle + dt; stroll = idle > 10
    kn.spots.forEach(([, , z], i) => { if (up[i] < 0 || (up[i] === 0 && you.z > z + 6)) return; up[i] += dt; const h = helped.has(i); if (up[i] > (h ? 0.15 : 1.7) + (i % 5) * 0.2) { kn.stand(i, h); up[i] = -1 } })
    for (const q of roll) if (q.c.lit < 1) q.c.rise(Math.min(1, q.c.lit + dt * (you.z < q.z + 17 ? 0.24 : 0.01)))
    const far = Math.floor(clamp((-you.z - 18) / 62) * 4); if (far > grown) { grown = far; music({ dawn: 0.6 + grown * 0.1 }, { fade: 5 }) }
  }
  const K = (e: KeyboardEvent) => { if (!paused && !e.repeat && !you.locked && (e.code === 'Space' || e.code === 'Enter')) over = true }
  // the ones who waited are here. He is too, if you told him the truth
  const kid = await other({ cloak: '#8a5a3c', scale: 0.64 }, 0.75, -3.4, 0), he = all ? await other({ cloak: '#b9b3aa', lamp: 'lit', armour: true }, -0.75, -3.0, 0.2) : null, sela = story.lights.includes('Sela') ? await other({ cloak: '#8d6b4c', lamp: 'lit' }, 2.3, -21, -0.6) : null, vesper = await other({ cloak: '#4b4a45', lamp: 'lit', mask: true, scale: 0.94 }, -2.35, -76, 0.5); let ahead = false, saidS = !sela, saidV = false
  const walk = tick; tick = (dt) => { walk(dt)
    if (ahead) for (const [f, x] of [[kid, he ? 0.42 : 0], [he, -0.42]] as const) if (f) { const goal = Math.max(-97, you.z - 10), v = clamp((f.pos.z - goal) * 1.2, 0, 2.6); f.vel.set(clamp((x - f.pos.x) * 1.5, -1, 1), 0, -v); f.pos.x += f.vel.x * dt; f.pos.z -= v * dt; f.pos.y = f.floor = f.ground = groundY(f.pos.x, f.pos.z); f.yawTo = Math.PI }
    if (you.locked || over) return; if (!saidS && you.z < sela!.pos.z + 5.5) { saidS = true; sela!.yawTo = 0; void ui.say('I finished it, you know. The thing behind the stone.', 3600, 'Sela', 's6').then(() => (over ? undefined : ui.say('Come on. It is nearly light.', 2600, 'Sela', 's7'))) }
    if (!saidV && you.z < vesper.pos.z + 5) { saidV = true; const own = ledger.some((r) => r.realm === 'wrath' && r.truth); void ui.say(own ? 'Thank you. That was all I wanted to hear.' : 'You could have said it was you.', 3400, 'Vesper', own ? 'b16' : 'b15') } }
  /** The question that has waited since the first night. He answers with the truth you gave him. */
  const answer = async () => {
    const y = groundY(0, -3.2), eye = (x: number, h: number, z: number): [number, number, number] => [x, y + h, z], own = ledger.find((r) => r.truth)?.truth ?? ''; ui.bars(true); hero.root.visible = hero.world.visible = halo.g.visible = false
    if (he) { he.yawTo = 1.1; kid.yawTo = -1.1; shot(eye(1.0, 1.35, 1.6), eye(-0.1, 1.05, -3.2), 8, eye(0.6, 1.25, 0.6), eye(-0.05, 1.0, -3.2), 0.5); camera(0, true); await ui.say('You said five minutes.', 2200, 'The child', 'c15'); await ui.say('Why did you not come?', 2400, 'The child', 'c16'); shot(eye(0.9, 1.2, -1.2), eye(-0.75, 1.5, -3.0), 9, eye(0.6, 1.25, -1.4), eye(-0.75, 1.5, -3.0), 0.6); camera(0, true); he.bow = 0.25; await beat(0.8); if (own) await ui.say(own, Math.max(3000, own.length * 66), 'The Other')
      shot(eye(-0.15, 1.0, -0.9), eye(0.7, 0.85, -3.4), 9, eye(0.05, 0.95, -1.35), eye(0.72, 0.82, -3.4), 0.6); camera(0, true); await ui.say('I was not angry. I was only cold.', 3200, 'The child', 'c17'); he.bow = 0; he.hold = 0.5; await beat(0.7); he.hold = 0 }
    shot(eye(1.7, 1.5, 2.6), eye(0, 1.3, -6), 8, eye(1.2, 1.7, 3.6), eye(0, 1.6, -14), 0.6); camera(0, true); await ui.say('Is it morning?', 2200, 'The child', 'c18'); ahead = true; if (he) await ui.say('There was an eighth keeper. He is late. But he is here.', 5200, '', 'n64'); else await beat(1.6)
    hero.root.visible = hero.world.visible = halo.g.visible = true; ui.bars(false) }
  shot([1.9, 0.9, -3.2], [-0.5, 1.7, 4], 7, [2.6, 3.4, 7.4], [0, 3.4, -30], 9); await ready(); ui.beaten(done.size); solemn = true; await ui.fade(false, 2600, true); await ui.say('The sun moved.', 3000); solemn = false; await answer(); cam.shot = null; you.locked = false; setGoal('Walk into the morning'); addEventListener('keydown', K); void ui.say('No one cheers. A few of them look up.', 4200)
  await until(() => over || you.z < -9); if (!over) { setGoal(''); cards.add('roll'); void ui.say('Most of what you broke, you broke without noticing. Most of what you mend, you will too.', 6200) }
  await until(() => over || you.z < -80.5); removeEventListener('keydown', K); ahead = ahead && !over; stroll = false; setGoal(''); you.locked = true
  if (!over) { shot([0, 2.2, you.z + 5], [0, 4.0, you.z - 20], 4.5, [0, 6.8, -76.2], [0, 1.4, -90], 2); void walkTo(0, -90.5, 0.5); solemn = true; await secs(TEST ? 14 : 3.6) } else ui.hush()
  await ui.fade(true, over ? 500 : 1400); solemn = false; cards.remove('roll'); await lastPicture(all)
  const missed = weight.road - weight.roadLit + weight.ignored
  solemn = true; ui.end({ thing: given.name, all: ledger.every((r) => r.truth), rows: ledger.map((r) => ({ excuse: `“${PLAIN[r.realm].excuse}”`, did: r.did, truth: r.truth })), note: weight.helped + missed ? `On the way you shared your light with ${weight.helped} ${weight.helped === 1 ? 'person' : 'people'} and walked past ${missed}.` : '', step: `The game is over, but ${given.name === oracle.NOTHING.name ? 'the real thing' : given.name} is still there. First step: ${given.steps[0].toLowerCase()}.` }, () => location.reload()); $('endcredits').onclick = () => ui.credits(names)
}
/** The last picture is the first one, in the morning. Somebody takes the night he once skipped. */
async function lastPicture(all: boolean) {
  await enter('shore', () => 0, { minZ: -99, maxZ: 99 }); sound.setMood('dawn'); warp(0, 60); halo.g.visible = false; await world.setMood(sets.MOODS.dawn); world.sunDir.set(-0.86, 0.3, 0.42).normalize(); wall.group.removeFromParent(); world.scene.add(wall.group)
  const W = wall, h = W.hooks[7], calm = world.reduced; W.morning(0.7); W.flare(0.1); W.shadow(2.75); world.sun.intensity = 0.5; W.lamps.forEach((q, i) => { q.on = q.to = i < 7 ? 1 : 0; q.g.visible = i < 7 })
  const he = all ? await other({ cloak: '#b9b3aa', lamp: 'lit', armour: true }, h.x + 0.62, 0.62, -Math.PI / 2 - 0.12) : null; let reach = 0; if (he) he.lamp = 1
  let low = 2.75; tick = (dt) => { W.tick(dt, world.time, calm); if (!calm && low > 2.2) W.shadow((low -= dt * 0.035)); if (he) { he.hold = damp(he.hold, reach, 3.2, dt); W.stand(he.pos.x, he.pos.z, 1.72) } }
  let over = false; const K = (e: Event) => { const q = e as KeyboardEvent; if (!paused && !q.repeat && q.code !== 'Escape' && !(e.target as HTMLElement)?.closest?.('#menu, #mute')) over = true }, t0 = world.time, to = async (t: number) => { await until(() => (over && world.time - t0 > 2.2) || world.time - t0 >= t) }
  if (!all) hush(1.5); const d = whole(); shot([0.35, 1.75, d], [0.35, 2.3, 0]); await ready(); you.locked = true; camera(0, true); void ui.fade(false, 1400); await secs(TEST ? 2 : 0.4); addEventListener('keydown', K); addEventListener('pointerdown', K)
  if (he) {
    await to(2.6); reach = 1; await to(4.4); W.lamps[7].g.visible = true; W.lamps[7].on = W.lamps[7].to = 1; if (he.lantern) he.lantern.visible = false; he.lamp = 0; sound.play('wick'); sting('hook', 0.6, 1); await to(5.2); reach = 0
    await to(6.4); if (!over) void ui.say('Tonight is mine. I will keep it lit.', 3400, 'The Other', 'o28'); await to(9.8); hush(1.2); await to(10.4); sound.still(2.4); await to(13)
  } else { sound.gust(5); await to(7) }
  removeEventListener('keydown', K); removeEventListener('pointerdown', K); ui.hush()
}

// ================================================================ what is remembered
const SAVE = 'the-sevenfold'
/** Everything a realm can change. Kept in this browser only, so a closed tab is not the end of the game. */
const state = () => JSON.parse(JSON.stringify({ done: [...done], ledger, weight, told, met: [...met], seen: [...seenMarks], faced, story })) as { done: string[]; ledger: Row[]; weight: typeof weight; told: typeof told; met: string[]; seen: string[]; faced: number; story: typeof story }
function put(s: ReturnType<typeof state>) { for (const [set, list] of [[done, s.done], [met, s.met], [seenMarks, s.seen]] as const) { set.clear(); for (const x of list) set.add(x) } ledger.splice(0, ledger.length, ...s.ledger); told.splice(0, told.length, ...s.told); Object.assign(weight, s.weight); faced = s.faced ?? 0; Object.assign(story, { first: 'broken', chose: '', lights: [], gate: false, road: [] }, s.story); ui.beaten(ledger.length) }
type Where = 'shore' | Way | 'crossing' | 'dawn'
type Saved = ReturnType<typeof state> & { v: number; at: number; given: oracle.Stones; where: Where }
let where: Where = 'shore', keeps = false, lost = false
function save() { if (!keeps) return; try { localStorage.setItem(SAVE, JSON.stringify({ v: 1, at: Date.now(), given, where, ...state() })); lost = false } catch { lost = true /* a private window: the game still plays, it only cannot remember */ } }
/** Write down how far the player has come. From here on, starting this part again starts here. */
function keep(w: Where = where) { where = w; if (part) part.was = state(); save() }
function saved(): Saved | null { try { const s = JSON.parse(localStorage.getItem(SAVE) ?? 'null') as Saved | null; return s && s.v === 1 && Date.now() - s.at < 14 * 864e5 && s.given.steps.length === 5 && s.given.picks.wrath.honest.length === 2 && Array.isArray(s.ledger) && s.ledger.length === s.done.length ? s : null } catch { return null } }
const forget = () => { try { localStorage.removeItem(SAVE) } catch { /* nothing to forget */ } }
const soFar = (n: number) => (n ? `${n} of 3 excuses beaten` : 'No excuse beaten yet'), AT: Record<Where, string> = { shore: 'on the shore', crossing: 'at the crossing', sloth: 'behind the door of “Later”', greed: 'behind the door of “I wanted something else more”', wrath: 'behind the door of “It is their fault”', self: 'with the last guard', dawn: 'in the morning' }

// ================================================================ the pause
let playing = false, paused = false, pausedAt = 0, leaving = false, stale = false
/** Which part is being played, and how things stood at its door. */
let part: null | { f: () => Promise<unknown>; end: (v: unknown) => void; was: ReturnType<typeof state> } = null
function play<T>(f: () => Promise<T>) { return new Promise<T>((end) => { part = { f, end: end as (v: unknown) => void, was: state() }; run() }) }
function run() { const p = part!, my = life.n; void p.f().then((v) => { if (my === life.n) p.end(v) }, (e) => { console.error(e); $('line').textContent = 'Something broke. Press Esc and start this part again.'; $('line').classList.add('on'); loaded = true }) }
function pause(on: boolean) { if (on && finished) return;
  if (!playing || on === paused) return; paused = on; pausedAt = performance.now(); freeze(on); sound.hold(on); ui.show('pause', on); document.body.classList.toggle('paused', on); input.flush(); input.turn.x = input.turn.y = 0
  if (on) { input.free(); $('pausewhere').textContent = document.body.classList.contains('dragon') ? 'Neri waits.' : given === oracle.NOTHING ? '' : `You keep putting off ${given.name}. ${soFar(done.size)}.`; ($('restart') as HTMLButtonElement).hidden = !part || !loaded; $('resume').focus({ preventScroll: true }); graphics() } else if (input.enabled) input.grab(); else if ($('ask').classList.contains('on')) $('answer').focus({ preventScroll: true })
}
/** The same part from its door, with everything it changed put back. */
function restart() { if (!part || !loaded) return; life.n++; waits.length = 0; sound.voices.stop(); put(part.was); ui.reset(); auto = null; brake = null; slow = stop = punch = 0; solemn = false; poseHold = 0; tick = () => {}; you.locked = true; you.guard = 0; hero.release(0.01); hero.ready = hero.brace = 0; input.enabled = true; pause(false); void ui.fade(true, 250).then(run) }
input.onleave = () => pause(true)
addEventListener('keydown', (e) => { if (e.code !== 'Escape' || !playing) return; e.preventDefault(); if (performance.now() - pausedAt > 350) pause(!paused) }, true)
addEventListener('blur', () => pause(true)); document.addEventListener('visibilitychange', () => { if (document.hidden) pause(true) }); addEventListener('resize', () => { stale = true })
addEventListener('beforeunload', (e) => { if (playing && !leaving && lost) e.preventDefault() }) // the game saves by itself. The browser asks only where it could not

// ================================================================ the dragon: the first sixty seconds
/** What the player did in the first minute. The number comes back at the end. */
const first = { fives: 0, thing: 'book' as Thing, tried: 0 }
/** What lies on the table, from what they said. Written rules first; a model may choose better later. */
const lies = (t: string): Thing => /stud|homework|read|book|math|exam|school|assign/i.test(t) ? 'book' : /run|walk|gym|sport|exercis|train|yoga|outside|dog|clean|swim|dance|bike|cycl|move/i.test(t) ? 'shoes' : /writ|call|text|mail|letter|message|reply|apolog|sorry|talk|tell|speak|mom|mum|dad|friend|thank/i.test(t) ? 'letter' : 'book'
const PUTOFF: { say: string; thing: Thing }[] = [{ say: 'Studying', thing: 'book' }, { say: 'Writing to someone', thing: 'letter' }, { say: 'Going for a run', thing: 'shoes' }]
/** The one button of the first minute. True when it was pressed before the time ran out. */
async function five(max: number) { if (rushing) return true; const b = $('five'); let hit = false; b.onclick = () => { hit = true }; input.flush(); ui.show('five', true); const ok = await until(() => hit || input.tapped('hold') || input.tapped('jump') || input.tapped('strike'), max); ui.show('five', false); if (ok) sound.play('click'); return ok }
let house7: Home | null = null
async function opening() {
  await enter('home', (x, z) => (inside(x, z) ? 0 : -0.3), { minX: -245, maxX: 245, minZ: -440, maxZ: 6.6 }); PIT.on = PARTS > 1; PIT.burn = PARTS > 2; PIT.lake = PARTS > 3; const H = await buildHome(world); house7 = H; groundY = H.y; { const src = rockMat(1), real = surface(src, { ...(src.userData.o as object), snow: 0, frost: 0.4 }), small = rockGeo(1, 2).clone().center().scale(0.85, 1.2, 1.1); bits.real(small, real); shatter.real((i) => rockGeo(i, 1), real) } for (const [x, z, k] of H.posts) solid(x, z, k)
  const spot = new V(H.lamp.position.x - 1.22, -0.16, -1.0), seat7 = new V(spot.x + 0.12, -0.47, -2.0), neri = await other({ who: 'neri', cloak: '#7a3b26', lamp: 'lit' }, spot.x, spot.z, 0.42); neri.hold = 0; neri.power = 0.32 /* a lamp does little before it is dark */; others.push(H.sitter); H.sitter.play('sit2', { loop: true, fade: 0.01 }); hero.root.visible = hero.world.visible = halo.g.visible = false; warp(-0.4, -3.2, Math.PI)
  let k = 0, to = 0, lift = 0, seat = 0, went = 0, extra: null | ((dt: number) => void) = null, dusk = true
  H.dusk(0); H.sun.put(-1.4, 8.6); solemn = true
  tick = (dt) => {
    H.tick(dt, world.time); if (dusk) { k = damp(k, to, 0.55, dt); H.dusk(k); H.sun.put(-1.4 + 16.4 * k, 8.6 + 6.4 * k * k); world.sunDir.copy(H.sun.m.position).normalize(); air.fDir.value.copy(world.sunDir); neri.hold = damp(neri.hold, lift, 4, dt) }
    // you try to get up. You lean forward, and you sit down again
    if (seat === 1) { if (input.held.has('up') && went < 1) { if (!went) H.sitter.play('scared', { from: 0.35, to: 1.1, speed: 0.62, hold: true, fade: 0.3 }); went = Math.min(1, went + dt * 1.1); if (went >= 1) { first.tried++; H.sitter.play('sit2', { loop: true, fade: 0.55 }); void ui.say('In a moment.', 1500, 'You') } } else if (!input.held.has('up') && went) { if (went < 1) H.sitter.play('sit2', { loop: true, fade: 0.4 }); went = 0 } }
    extra?.(dt)
  }
  fovK = 1.1; fovUp = fovTo = -6; shot([0.42, 1.02, 5.85], [0.24, 1.2, 0], 0); camera(0, true); await ready({ minX: -5, maxX: 6, minZ: -4, maxZ: 8.2 }); for (const f of [...H.far, H.eater]) f.g.visible = true; H.hill.eye.visible = true; for (let i = 0; i < 3; i++) { world.render(0); await secs(0.05) } // every picture and every shader is used once behind the black, so nothing stumbles later
  music({ dawn: 0.34 }, { from: 0, fade: 3 }); void ui.fade(false, 1600)
  await secs(0.7); neri.play('wave', { fade: 0.35, speed: 1.1 }); await secs(0.5); void ui.say('Come on! It is nearly dark.', 2600, 'Neri'); await secs(3.1)
  // what are you still doing?
  void ui.say('What are you still doing?', 2600, 'Neri'); await secs(1.5)
  const o = { kicker: '', question: 'What do you always leave for later?', help: 'An AI reads your answer and builds a part of the game from it.', options: PUTOFF.map((q) => q.say), own: 'Something else', skip: null, button: 'That is it', placeholder: 'For example: my maths homework' }
  shot([0.42, 1.02, 5.85], [0.24, 1.2, 0], 1.4, [0.42, 1.1, 5.95], [0.24, 0.72, 0], 4) // look down a little: the words lie on the dark floor
  let a = rushing ? { i: 0, text: PUTOFF[0].say } : await ask(o); if (a.i === -1 && !isThing(a.text)) a = await ask({ ...o, help: 'Name one real thing, in a few words.', open: true }); you.locked = true
  const said = a.i >= 0 ? PUTOFF[a.i].say : a.text.replace(/^(i (keep|kept|always) (putting|put) off|i put off)\s+/i, '').replace(/[.!]+$/, '').trim(); first.thing = a.i >= 0 ? PUTOFF[a.i].thing : lies(said); H.things[first.thing].visible = true; sound.play('nudge')
  given = { ...oracle.NOTHING, name: a.i >= 0 ? said.toLowerCase() : isThing(said) ? yours(said) : oracle.NOTHING.name }; stonesReady = care(() => oracle.stones(a.i >= 0 ? said : isThing(said) ? said : null, given), given).then((q) => { given = q })
  // five minutes
  shot([0.42, 1.1, 5.95], [0.24, 0.72, 0], 1.6, [0.42, 1.02, 5.85], [0.24, 1.2, 0], 4); seat = 1; await secs(0.9); const RISE = [0, 0.3, 0.55, 0.78, 0.95], SAYS = ['', 'Okay. Five minutes.', 'You said that already.', 'It is getting cold.', '']
  for (let n = 0; n < 4; ) {
    let ok = await five(n ? 6.5 : 6); if (!ok && n) break // nobody answers. That is an answer too
    if (!ok) { void ui.say('Hello?', 2000, 'Neri'); ok = await five(7); if (!ok) { void ui.say('Five minutes.', 1800, 'You'); await secs(1.5) } } // you know yourself. It comes out on its own
    n++; first.fives = n; to = n / 4; H.hill.to = RISE[n]; H.hill.seer.wake = [0, 0, 0.45, 0.8, 1][n]; world.shake = Math.max(world.shake, 0.1 + n * 0.05); sound.play('rise'); if (n === 1) { neri.yawTo = Math.PI + 0.12; void settle(neri, seat7, 1.5, () => neri.play('seat', { loop: true, fade: 0.9 })) } if (n === 3) neri.play('sit1', { loop: true, fade: 1.2 }) // it is getting cold
    await secs(0.8); if (SAYS[n]) void ui.say(SAYS[n], 2200, 'Neri'); await secs(n > 2 ? 1.5 : 2.1)
  }
  if (went) H.sitter.play('sit2', { loop: true, fade: 0.4 }); seat = 0; ui.hint(''); ui.hush(); to = 1; H.hill.to = H.hill.seer.wake = 1; hush(2.2); await secs(2.2)
  // the hill opens an eye
  shot([0.42, 1.02, 5.85], [0.24, 1.2, 0], 6.5, [-0.25, 1.0, 3.4], [-0.62, 1.45, -4], 5); H.hill.open = 0.86; sting('hook', 0.8, 0.7); sound.play('rise'); world.shake = 0.5; await secs(1.5); neri.release(0.9); void settle(neri, spot, 1.4); await secs(2.6)
  extra = (dt) => { const L = H.hill.look; L.x = damp(L.x, 0.55, 1.4, dt); L.y = damp(L.y, -0.5, 1.4, dt) }; await secs(1.0)
  // out through the door, and up: seven necks
  fovTo = 9; shot([-0.25, 1.0, 3.4], [-0.62, 1.45, -4], 2.8, [-0.9, 1.6, -0.9], [-1.5, 4.1, -15], 3.6); for (const [i, f] of H.far.entries()) { f.speed = 1.15; after(0.2 + i * 0.3, () => { f.to = ['Gluttony', 'Wrath', 'Greed', 'Pride'].includes(f.name) ? 0 : 1; if (f.to) world.shake = Math.max(world.shake, 0.55); sound.play(i % 2 ? 'stone' : 'rise') }) } await secs(3.1)
  // closer: a black mouth comes up in front of the sun, and that is all there is to see
  const from = H.sun.m.position.clone().multiplyScalar(0.53), aim = H.sun.m.position.clone().normalize().multiplyScalar(15).add(new V(-1.0, 1.7, -1.3)); H.eater.up = 0.1; H.eater.to = 1; H.eater.open = 0.92; H.eater.speed = 0.85; fovK = 2.6; fovTo = -23; shot([-0.9, 1.6, -0.9], [-1.5, 4.1, -15], 1.3, [-1.0, 1.7, -1.3], [aim.x - 0.25, aim.y - 0.1, aim.z], 5); sound.play('rise'); await secs(2.15)
  // it bites, and the sun breaks into seven
  const bite = world.time; let shut = false; extra = (dt) => { const t = world.time - bite, wide = t > 0.42 ? 0.12 : 0.92 + 0.2 * Math.sin(Math.min(1, t / 0.42) * Math.PI * 0.5); H.eater.open = damp(H.eater.open, wide, t > 0.42 ? 22 : 9, dt); H.sun.u.bite.value = damp(H.sun.u.bite.value as number, t > 0.48 ? 1 : 0, 16, dt); if (t > 0.5 && !shut) { shut = true; world.shake = 1.3; punch = 1; sound.play('break'); sound.play('thunder'); ui.flash('warm') } }
  await secs(1.35); fovK = 3; fovTo = 9; for (const f of H.far) if (f.name !== 'Gluttony' && !f.to) { f.to = 1; f.speed = 2.1 } shot([-1.0, 1.7, -1.3], [aim.x, aim.y, aim.z], 0.9, [-1.0, 1.7, -1.3], [0.9, 4.0, -15], 6); for (const [i, f] of H.far.entries()) H.shards.throw(from, () => f.where(world.cam.position, world.time), 1.0 + i * 0.15, 26 + i * 5, 3.8, () => { f.lit = 1; sound.play('drop') }); H.shards.throw(from, () => H.hill.at.clone().setY(24), 1.1, 20, 3.8, () => { H.hill.lit = 1 }); await secs(1.7); fovK = 1.1
  // swallowed
  const gone = world.time; extra = () => { const t = Math.min(1, (world.time - gone) / 0.7); H.sun.u.bite.value = 1 + 0.55 * t; H.sun.u.k.value = 0.65 * (1 - t); between2(1 - t) }; await secs(0.75); extra = null; dusk = false; await H.dark(); sound.setMood('sloth'); music({ unlit: 0.3 }, { fade: 4 }); H.eater.to = 0; H.eater.speed = 1.2; H.far[0].to = 1; H.hill.open = H.hill.seer.wake = 0
  // one lamp goes up. The other one stays
  H.hill.lid = 0; neri.hold = neri.power = 1; const wisp = new THREE.Group(), glow = flame(0.6, 9), beam = new THREE.PointLight('#ffb573', 14, 20, 1.6); wisp.add(glow, beam); wisp.visible = false; world.scene.add(wisp)
  // the door is a mouth: teeth come from above and from below, around her, and it shuts
  const n0 = neri.pos.clone(), door7 = new V(n0.x + 0.35, 0.02, -2.15), road = new THREE.CatmullRomCurve3([door7, new V(-1.2, 2.6, -9), new V(-3.4, 9, -28), new V(-9.5, 22, -78), new V(-13, 46, -140), new V(-19, 74, -176)]), maw = new Maw(road); maw.g.position.copy(door7); maw.g.visible = maw.neck.visible = false; world.scene.add(maw.g, maw.neck)
  shot([-1.0, 1.7, -1.3], [2.2, 3.9, -15], 1.1, [-0.42, 1.2, 3.1], [-0.55, 1.35, -6], 4); await secs(1.5); let t0 = world.time, bit = 0; maw.g.visible = true; sound.play('rise'); sting('wail', 0.35, 0.8); after(0.45, () => { neri.play('fear', { loop: true, fade: 0.4 }); void ui.say('Um. What is that?', 1000, 'Neri') })
  extra = (dt) => { const t = world.time - t0
    if (!bit) { const q = smooth(0, 1.25, t); maw.set(2.1 - 1.1 * q + (t > 1.35 ? 0.12 : 0), 0); maw.g.position.y = door7.y + 0.04 * Math.sin(t * 31); world.shake = Math.max(world.shake, 0.25 * q); neri.yawTo = Math.PI; H.dim = 1 - 0.75 * q; if (t > 1.6) { bit = world.time; world.shake = 1.7; punch = 1; sound.play('break'); sound.play('stone'); sound.play('thunder'); neri.remove(); wisp.visible = maw.neck.visible = true; H.dim = 0.04; after(0.35, () => void ui.say('Hey! HEY! Let go of me!', 2300, 'Neri')) } return }
    const u = world.time - bit, chew = u < 1.0 ? 0.09 * Math.max(0, Math.sin(u * 13)) : 0.02, k = Math.min(1, (Math.max(0, u - 0.95) / 3.2) ** 1.8); maw.set(damp(maw.open, chew, 40, dt), k); road.getPoint(k, maw.g.position); if (u < 0.95) maw.g.position.x += 0.06 * Math.sin(u * 40); maw.g.rotation.x = -0.5 * smooth(0, 0.25, k); wisp.position.copy(maw.g.position).add(new V(0, 0.95, -1.15)); const d = wisp.position.distanceTo(world.cam.position); glow.scale.setScalar(0.8 + d * 0.045); (glow.material as THREE.ShaderMaterial).uniforms.p.value = 9 * (u > 3.9 ? Math.max(0, 1 - (u - 3.9) / 0.5) : 1); beam.intensity = Math.max(2, 20 - d); H.dim = u < 0.7 ? 0.04 : 1; if (u > 0.95 && u < 1.6) world.shake = Math.max(world.shake, 0.7); if (u > 4.4) { extra = null; wisp.removeFromParent(); maw.gone() } }
  await until(() => bit > 0 && world.time - bit > 3.1, 9)
  // outside. Her voice is in the other lamp
  await ui.fade(true, 700); fovTo = 0; fovUp = 0; H.sitter.root.visible = H.sitter.world.visible = false; hero.root.visible = hero.world.visible = halo.g.visible = true; hero.lamp = 0; fovTo = fovUp = 4; warp(-0.75, 1.5, Math.PI); hero.lantern!.visible = hero.root.visible = false; H.blade.visible = false; H.dim = 2.4; { const q = H.lamp.position; shot([q.x - 0.62, 0.4, q.z + 1.5], [q.x - 0.1, 0.34, q.z], 6.5, [q.x - 0.8, 0.7, q.z + 2.5], [q.x - 0.35, 0.8, q.z - 2], 9) } camera(0, true); await secs(0.5); void ui.fade(false, 1200); await secs(0.8); sting('hook', 0.5, 1); void ui.say('Hello? Can you hear me? I am in your lamp!', 3000, 'Neri'); await secs(2.6); hero.root.visible = true
  fovTo = 0; cam.shot = null; solemn = false; orbit.yaw = cam.yaw = 0; orbit.pitch = cam.pitch = -0.17; open7 = true; warp(-0.35, 0.2, Math.PI); camera(0, true); you.locked = false; let took = false; after(7, () => { if (!took) setGoal('Take the lamp', () => [{ x: H.lamp.position.x, y: 0.85, z: H.lamp.position.z, label: '' }]) }); let far7 = 0; bound = (x, z) => { const a = x - H.lamp.position.x, b = z - H.lamp.position.z, d = Math.hypot(a, b); return d < 17 ? [x, z] : [H.lamp.position.x + (a / d) * 17, H.lamp.position.z + (b / d) * 17] }; await until(() => { if (rushing) return true; const d = Math.hypot(you.x - H.lamp.position.x, you.z - H.lamp.position.z); if (d > 7 && world.time > far7) { far7 = world.time + 7; void ui.say(far7 < 90 && d < 14 ? 'Hey! Take the lamp! I am in it!' : 'It is too dark without the lamp. Come back!', 2600, 'Neri') } if (d < 2.6) at3(new V(H.lamp.position.x, 0.76, H.lamp.position.z), '{hold}take the lamp'); return d < 2.6 && input.tapped('hold') })
  took = true; maw.gone(); wisp.removeFromParent(); bound = null; H.lamp.visible = false; hero.lantern!.visible = true; hero.lamp = 1; sound.play('light'); sparks.burst(hero.lantern!.position, 30, 0.8, 0.1, 0.5); setGoal(''); if (rushing) { rushing = false; extra = null; H.hill.up = 1; H.hill.lit = 1; for (const f of H.far) { f.up = f.to = f.lit = 1 } if (Q.get('at') === 'envy' || Q.get('at') === 'pride') warp(LAKE.x + LAKE.ux * 36, LAKE.z + LAKE.uz * 36); else if (Q.get('at') === 'wrath') warp(FIELD.x + FIELD.ux * 34, FIELD.z + FIELD.uz * 34); else if (Q.get('at') === 'greed') warp(GORGE.x + GORGE.ux * 52, GORGE.z + GORGE.uz * 52); else warp(-4, -84) } return H
}
/** Someone moves over to a place in a moment of their own: down on the step, or up again. */
async function settle(f: Figure, to: THREE.Vector3, time: number, then?: () => void) { const from = f.pos.clone(), t0 = world.time; if (then) after(0.25, then); await until(() => { const k = smooth(0, 1, (world.time - t0) / time); f.pos.lerpVectors(from, to, k); f.floor = f.ground = f.pos.y; return k >= 1 }) }
/** The last light goes out of everything at once. */
function between2(k: number) { const o = world.film.mOut.uniforms; o.ex.value = 0.98 * k; world.sun.intensity = 2.6 * k }
let goadAt = () => ''
let goldAt: () => [number, number] | null = () => null
let hillState: () => Record<string, unknown> = () => ({})
/** One of the seven. It lives in its own place, it can be beaten in any order, and it falls once. */
interface Beast { name: string; tick: (dt: number) => void; won: () => boolean; fall: () => Promise<void>; done: boolean }
const neri = (t: string, ms = 3200) => void ui.say(t, ms, 'Neri')
/** The valley, open from the start. The sky is the progress bar: every head that falls gives one hour back. */
/** It stays until you press the button. Nobody runs past the end by accident. */
let finished = false
function theEnd(big: string, lines: string[]) {
  $('cardsmall').textContent = ''; $('cardbig').textContent = big; const b = document.createElement('button'); b.id = 'again7'; b.className = 'main'; b.textContent = 'Play again'; b.onclick = () => location.reload(); const a = Object.assign(document.createElement('a'), { id: 'full7', href: '/?full', textContent: 'Play the full game' }); $('cardlines').replaceChildren(...lines.map((t) => Object.assign(document.createElement('p'), { textContent: t })), b, a); ui.hint(''); ui.hush(); ui.show('card', true); finished = true; input.free(); return until(() => false)
}
const forced = new Set<string>() // for the tests: this head falls now
let skip7 = 0
/** The dragon has no voice. It takes yours. */
const MINE = 'The dragon, in your voice'
/** How many heads you can reach: only finished places. ?one and ?two stop earlier, for tests. */
const PARTS = Q.has('one') ? 1 : Q.has('two') ? 2 : Q.has('three') ? 3 : Q.has('four') ? 4 : 5
async function valley(H: Home) {
  part = null; open7 = true; let hours = 0, k = 1, busy = false
  // what is not built yet cannot be reached. You turn round by yourself, and Neri says why
  { let told7 = -99; const ways = [[0, 0, H.hill.at.x, H.hill.at.z, 92], ...(PARTS > 1 ? [[H.hill.at.x, H.hill.at.z, GORGE.x, GORGE.z, 78]] : []), ...(PARTS > 2 ? [[GORGE.x, GORGE.z, FIELD.x, FIELD.z, 62]] : []), ...(PARTS > 3 ? [[FIELD.x, FIELD.z, LAKE.x, LAKE.z, 60]] : [])]; bound = (x, z) => { let best: [number, number] = [x, z], over = 1e9; for (const [ax, az, bx, bz, R] of ways) { const dx = bx - ax, dz = bz - az, q = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)), px = ax + dx * q, pz = az + dz * q, d = Math.hypot(x - px, z - pz); if (d <= R) return [x, z]; if (d - R < over) { over = d - R; best = [px + ((x - px) / d) * R, pz + ((z - pz) / d) * R] } } if (world.time - told7 > 9 && !busy) { told7 = world.time; neri(PARTS === 1 ? 'Not that way. The hill first!' : 'Not that way. Follow the lights!', 2600) } return best } }
  const next7 = () => { k = 0; hours++ }, beasts = [await sloth7(H, next7), ...(PARTS > 1 ? [await greed7(H, next7)] : []), ...(PARTS > 2 ? [await wrath7(H, next7)] : []), ...(PARTS > 3 ? [await envy7(H, next7)] : []), ...(PARTS > 4 ? [await pride7(H, next7)] : [])], base = tick
  tick = (dt) => { base(dt); for (const b of beasts) if (!aloft || b.name === 'Pride') b.tick(dt); if (!you.locked && !hero.striking && input.tapped('strike')) { hero.strike(); sound.play('swing'); sound.effort('swing') } if (k < 1) { k = Math.min(1, k + dt / 5); if (aloft) between(world, HIGH, DAWN7, smooth(0, 1, k)); else H.hour(hours - 1, smooth(0, 1, k)) } }
  // the tests can start at a later head: then the ones before it have fallen already
  skip7 = TEST ? Math.max(0, ['hill', 'greed', 'wrath', 'envy', 'pride'].indexOf(Q.get('at') ?? '')) : 0; beasts.slice(0, skip7).forEach((b) => { b.done = true; awake7.delete(b.name) }); if (skip7 > 0) setGoal(''); if (skip7 === 4) { hours = 4; H.hour(3, 1); void lifted(H) }
  // what happened, and what to do, in her words. She keeps talking while you walk
  const x0 = you.x, z0 = you.z; if (skip7 <= 0) void (async () => {
    // the first steps outside belong to the picture and its name. Nothing else is on it, once
    await until(() => Math.hypot(you.x - x0, you.z - z0) > 5.5 || busy, 40); if (!busy && Math.hypot(you.x, you.z) < 60) { document.body.classList.add('clean'); $('name').classList.add('on'); await secs(4.2); $('name').classList.remove('on'); await secs(0.9); document.body.classList.remove('clean') }
    setGoal('Go up the hill, to the lights'); for (const [t, ms] of [['There you are! It swallowed me. I am okay.', 3400], ['It smells terrible in here.', 2400], ['It ate the sun too! Seven heads, seven pieces. We need them back.', 4600], ['Start with the hill. That head is asleep.', 3200]] as const) { if (busy || Math.hypot(you.x - x0, you.z - z0) > 92) return; await ui.say(t, ms, 'Neri'); await secs(0.7) } })()
  const nap7 = new Set<string>(), old7 = tick; tick = (dt) => { old7(dt); if (!busy) for (const f of H.far) if (!beasts.some((b) => b.name === f.name) && !nap7.has(f.name)) { if (Math.hypot(you.x - f.x, you.z - f.z) < 95) { nap7.add(f.name); neri('This one is not awake yet. Go to another light.', 3600) } } }
  for (;;) {
    const down7 = (q: Beast) => !q.done && (q.won() || forced.has(q.name)); await until(() => beasts.some(down7)); const b = beasts.find(down7)!; b.done = busy = true; await b.fall(); busy = false
    const left = beasts.filter((q) => !q.done).length; if (!left) break; await secs(1.2); if (!aloft) neri(['Now the hill with the church. That head is asleep.', 'It came down here. Go over the bridge!', 'Careful. The red one is angry.', 'Black ice. Walk slowly.', 'Look up. It waits above the clouds.'][beasts.findIndex((q) => !q.done)], 4200)
  }
  await secs(PARTS > 1 ? 2.5 : 1.2); setGoal(''); you.locked = true; solemn = true; bound = null; await theEnd(['One head is down', 'Two heads are down', 'Three heads are down', 'Four heads are down', 'Five heads are down'][PARTS - 1], [['It gave one piece of the sun back. Six heads are still up there. They come next.', 'Two pieces of the sun are back. Five heads are still up there. They come next.', 'Three pieces of the sun are back. Four heads are still up there. They come next.', 'Four pieces of the sun are back. Three heads are still up there. They come next.', 'Five pieces of the sun are back. Two heads are still up there. They come next.'][PARTS - 1], `You said “five minutes” ${first.fives === 1 ? 'once' : `${first.fives} times`}, and Neri is still waiting.`])
}
/** Sloth: the hill. Never stop, five small steps, and the bell beside its ear. */
async function sloth7(H: Home, hour: () => void): Promise<Beast> {
  const hx = H.hill.at.x, hz = H.hill.at.z, L = (x: number, z: number): [number, number] => [hx + x, hz + z], say = (t: string, ms = 3200) => void ui.say(t, ms, 'Neri'), own = (t: string, ms = 3400) => void ui.say(t, ms, MINE)
  houses.push({ x: hx + 1.6, z: hz - 0.5, w: 13.6, d: 15.6 }); H.hill.breath = 0.3
  const steps = given.steps.length === 5 ? given.steps : oracle.NOTHING.steps, at5 = [[20, 78], [24, 52], [-8, 40], [-20, 22], [-4, 13.4]] as const, st = steps.map((t, i) => { const q = mkStone(t, ...L(at5[i][0], at5[i][1])); q.hp = 2; solid(q.x, q.z, 1.2, () => wide(q)); const back = q.g.children[1].clone(); back.rotation.y = Math.PI; back.position.z = -0.36; q.g.add(back); return q }), lights = st.map((q, i) => { const b = beacon('#ff9d4a', { high: [34, 24, 30, 21, 27][i], lean: [11, 7, 12, 6, 9][i], seed: [0.1, 0.37, 0.62, 0.81, 0.24][i], wide: [1, 0.8, 1.1, 0.75, 0.9][i] }); b.position.set(q.x, Hill.top(q.x - hx, q.z - hz) + 1, q.z); world.scene.add(b); return b }), last = beacon('#ffd9a0'); last.position.set(hx + 1.6, Hill.top(1.6, 9.3) + 1, hz + 9.3); last.visible = false; world.scene.add(last)
  // people who sat down. Each of them behind a rock, out of the wind, beside a fire
  const nook = [[13, 81], [29, 68], [15, 47], [-12, 33], [-19, 15]].map(([x, z]) => { const d = Math.hypot(x, z), ux = x / d, uz = z / d; return { x, z, ux, uz, rx: x - ux * 2.3, rz: z - uz * 2.3 } }), spots = nook.map((n) => [n.x + n.uz * 0.75, n.z - n.ux * 0.75, Math.atan2(-n.uz, n.ux)] as const), kn = await Resters.make(world.scene, spots.map(([x, z, r]) => [hx + x, H.hill.y(hx + x, hz + z), hz + z, r]))
  for (const [x, z, w] of H.hill.solids) solid(hx + x, hz + z, w); rock7 = (x, z, y) => { const a = x - hx, b = z - hz, h = H.hill.bulk(a, b); if (y === undefined && !awake && Math.abs(a) < 95 && b < (a < -14 ? 10 - 0.3 * (a + 14) : -11)) return true; return h > (y === undefined ? Hill.top(a, b) + 0.7 : y - groundY(x, z) + Hill.top(a, b)) }; 
  // a tall rock for each of them, and smaller ones that lean on it
  const O7 = new THREE.Object3D(); O7.rotation.order = 'YXZ'; const R7 = seeded(5), set7: THREE.Matrix4[][] = [[], [], []]; nook.forEach((n, i) => { const a = Math.atan2(n.ux, n.uz), side = (u: number, v: number): [number, number] => [n.rx + n.uz * u + n.ux * v, n.rz - n.ux * u + n.uz * v], put7 = (k: number, u: number, v: number, sx: number, sy: number, sz: number, turn: number, sink: number, up = 0) => { const [x, z] = side(u, v); O7.position.set(x, Hill.top(x, z) - sink, z); O7.rotation.set(up * (1.32 + (R7() - 0.5) * 0.2) + (R7() - 0.5) * 0.25, a + turn, (R7() - 0.5) * 0.3); O7.scale.set(sx, sy, sz); O7.updateMatrix(); set7[k].push(O7.matrix.clone()) }; put7(i % 2 ? 2 : 0, 0, 0.1, i % 2 ? 4.2 : 2.2, i % 2 ? 3.6 : 1.9, 3.5 + R7() * 0.6, (i % 2 ? 0.2 : -0.25), 0.3, 1); put7(2 - (i % 2), i % 2 ? 1.9 : -1.9, -0.5, 1.5, 1.6 + R7() * 0.5, 1.5, i * 2.3 + 1, 0.4); put7(0, i % 2 ? -1.6 : 1.5, -1.1, 1.1, 1.2, 1.3, i + 2, 0.25) })
  set7.forEach((L7, k) => { const m = many(rockGeo(k), rockMat(k), L7); m.castShadow = m.receiveShadow = true; m.userData.moves = true; H.hill.g.add(m) }); H.hill.g.add(lay(nook.flatMap((n) => [['camp', n.x - n.uz * 0.7, n.z + n.ux * 0.7, n.x, 1], ['seat', n.x + n.uz * 0.8, n.z - n.ux * 0.8, Math.atan2(-n.uz, n.ux), 1]] as Spot[]), Hill.top, false)); for (const n of nook) solid(hx + n.rx, hz + n.rz, 1.5)
  const fires = nook.map((n, i) => { const g = new THREE.Group(), x = n.x - n.uz * 0.7, z = n.z + n.ux * 0.7; for (const [s7, a, b, c] of [[1.05, 0, 0.42, 0], [0.7, 0.13, 0.32, 0.08], [0.62, -0.12, 0.3, 0.05], [0.5, 0.02, 0.26, -0.14]]) { const f = flame(s7, 5); f.position.set(a, b, c); g.add(f) } if (i % 2) { const l = new THREE.PointLight('#ff9a48', 60, 20, 1.6); l.position.y = 1.1; g.add(l) } g.position.set(x, Hill.top(x, z), z); H.hill.g.add(g); return g })
  const WORDS = ['I only sat down for five minutes.', 'It is warm, if you do not move.', 'Wake me up later.', 'I was nearly at the top.', 'It is a nice hill. It is so quiet.'], heard = new Set<number>(), CHEER = ['One! Four to go.', 'Two! You sound closer.', 'Three! Two to go.', 'Four! One more!', 'Five! Now wake it up! Ring the bell!']
  let drowse = 0, broke = 0, rings = 0, pull = 0, asleep = false, warned = false, foot = false, gust = 9, breath = 0, called = 0, best = 0, bestB = 0, bestT = 0, nag = -99, slide = -9, tumbles = 0, leaps = 0, shelters = 0, awake = false, told = 0, told2 = false, aim7 = '', cold = 0, bellCam = false
  /** The eye turns to the next light: after a stone breaks, and when you stand still and do not know where to go. */
  const next5 = (): [number, number] => { if (broke >= 5) return L(1.6, 9.3); let e = 1e9, to: [number, number] = [you.x, you.z]; for (const q of st) if (!q.dead) { const d = Math.hypot(you.x - q.x, you.z - q.z); if (d < e) { e = d; to = [q.x, q.z] } } return to }, look7 = (t: number) => { const [x, z] = next5(); if (!awake && Math.hypot(you.x - x, you.z - z) > (broke >= 5 ? 2.4 : 5)) lead7 = { x, z, t } }
  let shown7 = 0, wrong7 = -99; const spark7 = { on: false, n: 0, o: flame(1.35, 9, '#ffb45a') }; spark7.o.visible = false; spark7.o.userData.moves = true; world.scene.add(spark7.o); let sung = -99; const frost = $('frost'), onHill = () => Hill.top(you.x - hx, you.z - hz) > 3.2
  const wave = new Wave(H.hill); let front = 0, spray = 0, after2: null | ((dt: number) => void) = null
  /** Is there something big between you and the top? A rock, a stone that still stands, the church. */
  const lee = () => { const x = you.x - hx, z = you.z - hz, d = Math.hypot(x, z) || 1, ux = x / d, uz = z / d; if (d < 13) return true; const hid = (a: number, b: number, r: number) => { const k = a * ux + b * uz, off = Math.abs(a * uz - b * ux); return k < d + 0.6 && d - k < r + 4.6 && off < r + 0.9 }; return nook.some((n) => hid(n.rx, n.rz, 1.9)) || st.some((q) => wide(q) && hid(q.x - hx, q.z - hz, 1.6)) }
  hillState = () => ({ light: spark7.on ? [spark7.o.position.x, spark7.o.position.z] : null, R: wave.R, on: wave.on, breath, gust, drowse, broke, tumbles, leaps, shelters, lee: lee(), d: Math.hypot(you.x - hx, you.z - hz), y: you.y })
  /** You stopped. The snow is warm, and one of the small steps grows back. */
  const nap = async () => { asleep = true; you.locked = true; hero.bow = 1; own('Just five minutes.', 2600); await secs(1.6); await ui.fade(true, 1100); const q = st.filter((n) => n.dead).pop(); const [x, z] = q ? [q.x + 1.2, q.z + 3.2] : L(14, 96); warp(x, z); look7(0.4); hero.bow = 0; drowse = cold = 0; frost.style.opacity = '0'; await secs(0.9); void ui.fade(false, 1200); say('Wake up! You fell asleep. Keep moving!', 3200); wave.hide(); breath = 0; gust = 4; you.locked = false; asleep = false; music({ unlit: 0.36 }, { fade: 2 }) }
  const go = (dt: number) => {
    kn.tick(dt, world.time, H.hill.y.bind(H.hill)); after2?.(dt); if (Math.hypot(you.x - hx, you.z - hz) > 135 && !wave.on) return; const v = Math.hypot(you.vx, you.vz), here = onHill() && !awake; let near: Stone | null = null
    for (const q of st) if (stand(q, dt)) near = q
    if (near && !you.locked) { const n = near as Stone; at3(new V(n.x, groundY(n.x, n.z) + 0.35, n.z), '{hit}click to break it out'); if (input.tapped('strike') && !hero.striking) { if (v > 6.4) n.hp = 1; chip(n, () => { broke++; drowse = 0; after(1.5, () => look7(2.1)); const b = H.hill.bellAt(); H.shards.throw(new V(n.x, groundY(n.x, n.z) + 2, n.z), () => b, 1.6, 9, 0.9, () => { sound.play('bell'); sparks.burst(b, 30, 2, 0.4) }); say(`“${n.text}.” ${CHEER[Math.min(4, broke - 1)]}`, 4200); H.hill.breath = 0.3 + broke * 0.06 }) } }
    if (!foot && here) { foot = true; music({ unlit: 0.36 }, { fade: 4 }); bestT = world.time; void (async () => { for (const [t, ms] of [['Brr. I know this hill.', 2000], ['See the lights? Your five small steps are frozen in there. Break them out!', 4200], ['And do not stop. The snow makes you sleep.', 3200]] as const) { if (awake || broke > 1) return; await ui.say(t, ms, 'Neri'); await secs(0.3) } })() }
    const goal7 = awake ? '' : here ? (broke >= 5 ? 'Ring the bell, right beside its ear' : `Break out your five small steps: ${broke} of 5`) : ''; if (goal7 !== aim7) { aim7 = goal7; setGoal(goal7) }
    // the wrong rock
    if (here && !near && !you.locked && !hero.striking && broke < 5 && world.time - wrong7 > 9 && input.tapped('strike') && nook.some((n) => Math.hypot(you.x - hx - n.rx, you.z - hz - n.rz) < 4.2)) { wrong7 = world.time; hero.strike(); sound.play('swing'); after(0.2, () => { sound.play('guard'); world.shake = 0.3 }); say('Not that rock! The ones with words on them, and a light inside.', 3400) }
    // Neri shows the way: a small flame comes out of the lamp, flies ahead of you along the road, and waits
    { const to = next5(), e = Math.hypot(you.x - to[0], you.z - to[1]), o = spark7.o.position, on = !awake && !skip7 && !you.locked && e > 4.5; if (on && !spark7.on) { o.copy(hero.lantern!.position); if (broke < 3 && shown7++ < 2) say('Follow my light! It knows the way.', 3200) } spark7.on = spark7.o.visible = on
      if (on) { let gx = to[0], gz = to[1]; if (e > 10) { const P = Hill.PATH, at7 = (x: number, z: number) => P.reduce((b, q, n) => (Math.hypot(q[0] - x, q[1] - z) < Math.hypot(P[b][0] - x, P[b][1] - z) ? n : b), 0), end = at7(to[0] - hx, to[1] - hz); let n = at7(you.x - hx, you.z - hz), left = 10 - Math.min(8, 0.6 * Math.hypot(you.x - hx - P[n][0], you.z - hz - P[n][1])); while (left > 0 && n !== end) { const m = n + Math.sign(end - n); left -= Math.hypot(P[m][0] - P[n][0], P[m][1] - P[n][1]); n = m } if (n !== end) { gx = hx + P[n][0]; gz = hz + P[n][1] } } const l = Math.hypot(gx - you.x, gz - you.z), c = Math.min(1, 11 / (l || 1)); gx = you.x + (gx - you.x) * c; gz = you.z + (gz - you.z) * c
        o.x = damp(o.x, gx, 2.6, dt); o.z = damp(o.z, gz, 2.6, dt); o.y = damp(o.y, groundY(o.x, o.z) + (e < 10 ? 2.9 : 1.9) + 0.22 * Math.sin(world.time * 2.3), 6, dt); if ((spark7.n += dt) > 0.05) { spark7.n = 0; sparks.burst(o, 1, 0.35, 0.10, 0.2) } } }
    if (here && !you.locked && !near && resting > 1.1 && orbit.idle > 1.1 && !wave.on) look7(0.15)
    // warmer, colder
    if (here && !you.locked && world.time - bestT > 7) { const [bx, bz] = next5(), e = Math.hypot(you.x - bx, you.z - bz); if (best && bestB === broke && e > 14 && !wave.on && Math.abs(best - e) > 5) say(e < best ? 'Warmer!' : 'Colder! Turn around!', 1500); best = e; bestB = broke; bestT = world.time }
    // standing still is warm
    if (here && !you.locked) { const ax = input.axis(), still = v < 0.9 && !hero.striking && Math.hypot(ax.x, ax.y) < 0.2; drowse = still ? Math.min(1, drowse + dt / (nook.some((n) => Math.hypot(you.x - hx - n.x, you.z - hz - n.z) < 3) ? 4.2 : 7)) : Math.max(0, drowse - dt / 1.3); if (drowse > 0.28 && told === 0) { told = 1; if (world.time - sung > 14) { sung = world.time; own('Sit down. You earned it.') } } if (drowse < 0.05) told = 0; if (drowse > 0.6 && !warned) { warned = true; if (world.time - nag > 20) { nag = world.time; say('Hey! Do not stand still!', 2200) } } if (drowse < 0.1) warned = false; if (drowse >= 1 && !asleep) void nap() }
    if (!awake) { cold = Math.max(0, cold - dt / 34); const chill = Math.max(drowse, cold * 0.86); frost.style.opacity = String(asleep ? 1 : chill ** 1.4 * 0.95); hero.cover(here ? chill : 0); if (cold >= 1 && slide <= 0 && !asleep && !you.locked && you.stun <= 0) { cold = 0; void nap() } }
    // it breathes in, and then it breathes out: a wave of snow. Hide behind something, or jump. Behind the rocks it is warm
    H.hill.breath = damp(H.hill.breath, breath > 0 ? 1.1 : 0.3 + broke * 0.05, 2, dt)
    if (here && (!wave.on || wave.R > Math.hypot(you.x - hx, you.z - hz) + 9) && breath <= 0) { if (!$('line').classList.contains('on') || gust > 1) gust -= dt; if (gust < 0) { breath = tumbles + leaps + shelters ? 1.7 : 3; sound.play('rise'); if (!(tumbles + leaps + shelters)) say('The hill breathes in. When the snow comes, jump!', 3400) } }
    if (breath > 0) { breath -= dt; const dx = you.x - hx, dz = you.z - hz, d = Math.hypot(dx, dz) || 1; for (let i = 0; i < 2; i++) { const a = rand(-14, 14), b = rand(-6, 12), x = you.x - (dx / d) * b + (dz / d) * a, z = you.z - (dz / d) * b - (dx / d) * a; dust.burst(new V(x, groundY(x, z) + rand(0.1, 0.7), z), 1, 0.5, 0.5, 0.1) } world.shake = Math.max(world.shake, 0.22); if (breath <= 0) { wave.go(); front = Wave.FROM; gust = rand(2.4, 4); sound.play('thunder') } }
    wave.tick(dt, hero.pos); H.hill.you.copy(hero.pos); lights.forEach((b, i) => { const on = !st[i].dead && !awake; b.visible = on; const w = WARM.value[i]; w.set(b.position.x, b.position.y - 1, b.position.z, damp(w.w, on ? 1 : 0, 3, dt)) }); last.visible = broke >= 5 && !awake; { const w = WARM.value[5]; w.set(last.position.x, last.position.y - 1, last.position.z, damp(w.w, last.visible ? 1.2 : 0, 2, dt)) }
    if (wave.on) { const dx = you.x - hx, dz = you.z - hz, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d; if (Math.abs(d - wave.R) < 26) { world.shake = Math.max(world.shake, 0.42 * (1 - Math.abs(d - wave.R) / 26)); spray += dt * 90; while (spray > 1) { spray--; const a = Math.atan2(ux, uz) + rand(-0.32, 0.32), x = hx + Math.sin(a) * (wave.R + 0.6), z = hz + Math.cos(a) * (wave.R + 0.6); dust.burst(new V(x, groundY(x, z) + rand(0.4, 1.7), z), 1, 1.6, 0.9, 0.3) } }
      if (here && called < 4 && front < d - 9.5 && wave.R >= d - 9.5 && !you.locked) { called++; say('Jump!', 900) }
      if (front < d && wave.R >= d && here && d > 13) { if (you.y > 0.3) { leaps++; drowse = Math.max(0, drowse - 0.35); sound.play('swing'); sound.play('coin', 7 + (leaps % 5)); if (leaps % 3 === 1) say(['Ha! Right over it!', 'Yes! Again!', 'You are good at this!'][Math.floor(leaps / 3) % 3], 1500) } else if (lee()) { shelters++; drowse = Math.min(0.95, drowse + 0.1); if (shelters === 1) say('Good. Now come out of there. It is too warm.', 3200); else if (world.time - sung > 14) { sung = world.time; own('Stay here. It is warm behind the rock.') } } else if (!you.locked && slide <= -1) { tumbles++; cold += 0.42; slide = 1.15; you.stun = 1.35; hero.bow = 0.9; world.shake = 1; sound.play('hurt'); sound.effort('hurt'); bits.burst(hero.pos.clone().setY(hero.pos.y + 0.8), 24, 0.12, 4); if (tumbles === 1) after(1.5, () => say('Ow, cold! Three times, and you fall asleep. Press Space when it is close!', 3800)); else if (cold > 0.8 && cold < 1) after(1.5, () => say('You are so cold! One more and you fall asleep!', 3200)) } }
      front = wave.R }
    if (slide <= 0) slide -= dt; if (slide > 0) { slide -= dt; const dx = you.x - hx, dz = you.z - hz, d = Math.hypot(dx, dz) || 1, k = 11.5 * Math.min(1, slide / 0.7); you.vx = (dx / d) * k; you.vz = (dz / d) * k; if (Math.random() < dt * 50) dust.burst(hero.pos.clone(), 3, 1.4, 0.5, 0.3); if (slide <= 0) hero.bow = 0 }
    if (here || wave.on) wind.set(1.6 + (breath > 0 ? -3 : 0) + (wave.on ? 3 : 0), 0, 1.2 + (breath > 0 ? -4 : 0) + (wave.on ? 5 : 0))
    spots.forEach(([x, z], i) => { if (!heard.has(i) && Math.hypot(you.x - hx - x, you.z - hz - z) < 4.2) { heard.add(i); void ui.say(WORDS[i], 2800, 'Someone in the snow') } }); for (const f of fires) { const nr = Math.hypot(world.cam.position.x - hx - f.position.x, world.cam.position.z - hz - f.position.z) < 34; f.children[1].visible = f.children[2].visible = f.children[3].visible = nr; if (f.children[4]) (f.children[4] as THREE.PointLight).intensity = 55 + 10 * Math.sin(world.time * 9 + f.position.x) }
    // the bell
    if (!awake && broke < 5 && !you.locked && Math.hypot(you.x - hx - 1.6, you.z - hz - 9.3) < 3) { at3(new V(hx + 1.6, groundY(hx + 1.6, hz + 9.3) + 2.2, hz + 9.3), broke === 4 ? 'Frozen. One stone still stands' : `Frozen. ${['Five', 'Four', 'Three', 'Two'][broke]} stones still stand`); if (!told2) { told2 = true; say('The bell is frozen too! First the five small steps. Look for the lights.', 3800) } }
    if (!awake && broke >= 5 && !you.locked) { const [x, z] = L(1.6, 9.3), d = Math.hypot(you.x - x, you.z - z); if (d < 5.5) { const y = groundY(x, z), on = input.held.has('hold'); at3(new V(x, y + 2.2, z), pull > 0 ? 'Keep pulling' : '{hold}hold to pull the rope'); if (on) { if (!bellCam) { bellCam = true; shot([x - 6.4, y + 1.5, z + 6.6], [x - 0.3, y + 3.7, z - 0.4], 0, undefined, undefined, 3.2) } hero.yawTo = Math.PI; drowse = 0; pull += dt; const k = clamp(pull / 0.75); poseHold = 0.95 * (1 - k * k); hero.bow = 0.75 * k * k; H.hill.tug = k * k; if (pull > 0.75) { pull = -0.5; rings++; H.hill.swing = 1; sound.play('bell'); world.shake = 0.35 + rings * 0.3; if (rings === 1) say('Again!', 1500); if (rings === 2) sound.play('rise') } } else { pull = Math.max(0, pull - dt * 2); poseHold = 0 } if (!on || pull < 0) { hero.bow = damp(hero.bow, 0, 7, dt); H.hill.tug = damp(H.hill.tug, 0, 9, dt) } if (!on && bellCam) { bellCam = false; cam.shot = null } } else { poseHold = 0; if (bellCam) { bellCam = false; cam.shot = null; hero.bow = 0 } } }
  }
  const fall = async () => {
  awake = true; frost.style.opacity = '0'; hero.cover(0); wave.hide(); breath = 0; slide = -9; last.visible = false; poseHold = 0; you.locked = true; setGoal(''); ui.hush(); shatter.hide(); drowse = 0; hush(1.5); solemn = true; setGoal('')
  // it wakes up. That is what beats it
  hero.bow = 0; H.hill.tug = 0; shot([hx + 30, 7, hz + 150], [hx + 2, 22, hz + 30], 6, [hx + 25, 6, hz + 141], [hx + 2, 21, hz + 30], 9); camera(0, true); H.hill.breath = 0; H.hill.lid = 0.13; H.hill.seer.wake = 1; await secs(0.5); H.hill.open = 0.95; world.shake = 0.9; sound.play('thunder'); sting('hook', 0.8, 0.7); await secs(1.3); own('Five more minutes.', 1900); await secs(1.9); void ui.say('No.', 1300, 'Neri'); await secs(0.4); H.hill.open = 1.1; await secs(0.7)
  let snow = 0.95, jolt = 0, rung = -9; const t0 = world.time, foot7 = (n: number) => { for (let i = 0; i < n; i++) dust.burst(new V(hx + rand(-80, 80), H.hill.y(hx, hz) - rand(12, 34), hz + rand(30, 84)), 6, 9, 5, 0.9) }
  H.hill.crash(rockGeo(1, 1), rockMat(1), (k) => { if (world.time - rung > 0.35) { rung = world.time; sound.play('bell'); if (k > 0.4) dust.burst(H.hill.bellAt(), 14, 3, 1) } }, (k) => { sound.play('stone'); world.shake = Math.max(world.shake, k); dust.burst(H.hill.spire.getWorldPosition(new V()), 30, 6, 3) }); for (const q of st) q.dead = true; shatter.g.visible = false; prints.clear(); wave.tall = 3.6; wave.fast = 2.5; wave.end = 158; H.hill.lit = 0; H.hill.open = 0; after(2.5, () => { H.hill.seer.wake = 0 }); bits.burst(H.hill.eye.getWorldPosition(new V()).add(new V(0, 4, 4)), 30, 0.9, 9, 5)
  after2 = (dt) => { const t = world.time - t0; if (t > 15) after2 = null; snow = damp(snow, 0.12, 0.8, dt); H.hill.snow(snow); if (jolt < 3 && t > jolt * 0.6) { H.hill.dropTo = [5, 11, 18.6][jolt++]; world.shake = 1.5; sound.play('thunder'); sound.play('break'); impact(0.05, 0.7); foot7(14); if (jolt === 2) wave.go() } if (t < 4.5) { world.shake = Math.max(world.shake, 0.6 * (1 - t / 5)); foot7(1) } }
  // the snow runs over the eye of the camera, and when it is white no more, the light is there
  await until(() => wave.R > 139, 6); ui.flash('light'); sound.play('puff'); await secs(0.25); wave.hide(); wave.tall = wave.fast = 1; wave.end = Wave.END; const e7 = new V(hx + 14, 0, hz + 92); e7.y = groundY(e7.x, e7.z) + 0.5; sparks.burst(e7, 60, 4, 1, 1.2); await sunUp(H, [e7, e7.clone().add(new V(2, 5, 10)), e7.clone().add(new V(12, 14, 20))], [hx + 25, 6, hz + 141], hour); kn.figs.forEach((_, i) => kn.stand(i))
  H.hill.breath = 0; if (PARTS === 1) return; if (awake7.has('Greed')) { await ride(H); return } solemn = false; const [x, z] = L(3, 12); warp(x, z, 0); cam.shot = null; orbit.yaw = cam.yaw = Math.PI; camera(0, true); you.locked = false; H.hill.breath = 0
  }
  return { name: 'Sloth', tick: go, won: () => rings >= 3, fall, done: false }
}

let chest7: Chest | null = null
/** Greed: gold sticks to you and makes you slow. It bites, and while its mouth lies open you throw everything in. It cannot stop swallowing. */
async function greed7(H: Home, hour: () => void): Promise<Beast> {
  await loadGreed()
  const { x: cx, z: cz, P, R, y: gy, ux, uz } = GORGE, S = (a: number, b: number): [number, number] => [cx + ux * a + uz * b, cz + uz * a - ux * b], NEED = 26, BITE = 3.2
  const pit7 = gorge(); world.scene.add(pit7); const [bx, bz] = S(-P - 12, 0), chest = new Chest(new V(bx, -44, bz)); chest7 = chest; world.scene.add(chest.g); const gold = new Gold(150, () => gy); world.scene.add(gold.m)
  const card7 = H.far.find((f) => f.name === 'Greed')!, ring = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffb040').multiplyScalar(1.6), transparent: true, opacity: 0, depthWrite: false })), blot = new THREE.Mesh(new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0, depthWrite: false })); ring.position.y = gy + 0.06; blot.position.y = gy + 0.04; ring.renderOrder = blot.renderOrder = 2; ring.userData.moves = blot.userData.moves = true; world.scene.add(blot, ring)
  let mode: 'sleep' | 'rise' | 'idle' | 'wind' | 'strike' | 'rest' | 'lift' | 'spit' | 'gone' = 'sleep', t = 0, held = 0, fed = 0, onWay = 0, slide = 0, sx = 0, sz = 0, tx = 0, tz = 0, bites = 0, swings = 0, falls = 0, seen = false, over = false, fell = false, spits = 0, chime = 0, sung = -99, close7 = false, goal8 = -1, combo = 0, threw = -99, drop = 0
  const at0 = new V(), eye8 = new V(), from = new V(), aim = new V(), told = new Set<string>(), once = (k: string, f: () => void) => { if (!told.has(k)) { told.add(k); f() } }, body = [0.12, 0.45, 0.8].map(() => { const q = { x: 0, z: 0, r: 2.7, on: () => mode === 'rest' }; posts.push(q); return q })
  chest.at.set(bx, -30, bz); chest.g.visible = false; const shine = beacon('#ffb03c'); shine.position.set(cx, gy, cz); shine.scale.set(3, 0.7, 1); world.scene.add(shine); const lure = new THREE.PointLight('#ff9d3c', 170, 60, 1.5); lure.position.set(S(P + 11, 5)[0], -11, S(P + 11, 5)[1]); world.scene.add(lure)
  /** Gold lies on the way in and all over the rock. */
  const scatter = (n: number) => { for (let i = 0; i < n; i++) { const a = rand(0, 6.283), d = Math.sqrt(Math.random()) * (P - 2.5); gold.lay(cx + Math.sin(a) * d, cz + Math.cos(a) * d) } }
  for (let i = 0; i < 5; i++) gold.lay(...S(P + 3 + i * 3.8, 0.7 * Math.sin(i * 1.9))); scatter(16); carry7 = (n) => { held = Math.min(8, held + n) }
  let loose = false; const old = bound; bound = (x, z, ox, oz) => { const d = Math.hypot(x - cx, z - cz); if (loose || d > R + 1.4 || d < P - 0.5 || onBridge(x, z) || fell) return old ? old(x, z, ox, oz) : [x, z]; const o = Math.hypot(ox - cx, oz - cz); if (onBridge(ox, oz)) { const a = (x - cx) * ux + (z - cz) * uz, b = (x - cx) * uz - (z - cz) * ux; return S(a, clamp(b, -1.5, 1.5)) } const q = o > (P + R) / 2 ? R + 1.45 : P - 0.55; return [cx + ((x - cx) / d) * q, cz + ((z - cz) / d) * q] }
  const face = (x: number, z: number) => Math.atan2(x - chest.at.x, z - chest.at.z), turn = (a: number, b: number, k: number, dt: number) => a + turnBy(b - a) * (1 - Math.exp(-k * dt)), to = (m: typeof mode, s: number) => { mode = m; t = s; from.copy(chest.at) }
  /** It got you. Everything you carry flies out of your arms, and you fly too. */
  const bitten = () => { bites++; const n = held; held = n >> 1; for (let i = held; i < n; i++) { const a = rand(0, 6.283), d = Math.sqrt(Math.random()) * (P - 3); gold.spill(hero.pos.clone().setY(gy + 1.2), cx + Math.sin(a) * d, cz + Math.cos(a) * d, 0.9, 4) } const dx = you.x - tx, dz = you.z - tz, d = Math.hypot(dx, dz) || 1; sx = d < 0.4 ? ux : dx / d; sz = d < 0.4 ? uz : dz / d; slide = 0.85; you.stun = 1.2; hero.bow = 0.9; world.shake = 1.4; sound.play('hurt'); sound.effort('hurt'); ui.flash('hurt'); if (bites === 1) after(1.4, () => neri(n > 1 ? 'Ow! It knocked gold out of your arms! Get out of the ring next time!' : 'Ow! Watch the ring on the ground, and get out of it!', 3600)) }
  /** Over the edge. The wind carries you up again, on the side you came from. */
  const lost = async () => { fell = true; you.locked = true; falls++; sound.play('fade'); sound.effort('hurt'); you.vx *= 0.6; you.vz *= 0.6; drop = 0.001; hero.play('fall', { from: 0.05, to: 0.5, speed: 0.5, hold: true, fade: 0.15 }); shot(world.cam.position.toArray() as [number, number, number], [you.x, gy, you.z], 0, undefined, undefined, 6); cam.shot!.l = hero.pos; await secs(0.85); await ui.fade(true, 320, false); drop = 0; hero.release(0.01); cam.shot = null; held = 0; const [x, z] = S(R + 6, 0); warp(x, z); hero.bow = 0; slide = 0; you.stun = 0; to('idle', 2.5); orbit.yaw = cam.yaw = Math.atan2(ux, uz); orbit.pitch = cam.pitch = 0; camera(0, true); await secs(0.7); void ui.fade(false, 700); neri(falls === 1 ? 'You fell! Are you okay? Stay on this side of the stones.' : 'Again? Stay in the middle!', 3200); you.locked = false; fell = false }
  const go = (dt: number) => {
    const d = Math.hypot(you.x - cx, you.z - cz); pit7.visible = d < 165 || riding; if (d < 200) gold.tick(dt, world.time); else gold.m.visible = false; if (drop > 0) { drop += dt; hero.pos.y = gy - 9 * drop * drop; hero.floor = hero.ground = hero.pos.y } if (over) { if (chest.g.visible) chest.tick(world.time); return }
    if (d < 78 && !seen) { seen = true; card7.to = 0; card7.speed = 1.6; card7.lit = 0; sound.play('rise'); world.shake = Math.max(world.shake, 0.4); neri('Coins. Can you hear them?', 2600) } else if (d > 125 && seen && mode === 'sleep') { seen = false; card7.to = 1; card7.lit = 1 }
    if (d > 130 && !riding) { if (held) { held = 0; ui.meter('', null) } return }
    chime -= dt; if (d < 70 && chime < 0) { chime = rand(0.3, 1.6); sound.play('coin', Math.floor(rand(0, 9))) }
    // the eye goes further back here: the thing is nine metres long, and it is always in the picture
    const near7 = d < P + 5; if (near7 !== close7) { close7 = near7; watch = near7 ? () => { if (mode === 'rise') return { x: chest.at.x, z: chest.at.z, slack: 0.5 }; if (mode !== 'rest') return null; const m = chest.mouth(eye8); return Math.hypot(m.x - you.x, m.z - you.z) < 14 ? { x: m.x, z: m.z, slack: 0.45 } : null } : null } cam.dist = damp(cam.dist, near7 ? 8.2 : EYE.dist, 1.8, dt); cam.high = damp(cam.high, near7 ? 3.4 : EYE.high, 1.8, dt); cam.aim = damp(cam.aim, near7 ? 2.5 : EYE.aim, 1.8, dt)
    // gold sticks to you
    const rock7 = d < P; for (const q of gold.c) if (q.s === 'ground' && !q.safe && Math.hypot(q.p.x - you.x, q.p.z - you.z) < 1.7 && you.stun <= 0 && !you.locked) { onWay++; gold.lift(q, () => hero.pos.clone().setY(hero.pos.y + 1.1), 0.17, 0.4, () => { onWay--; held++; sound.play('coin', held) }) }
    if (held) { ui.meter('You carry', held / 26, held === 1 ? '1 coin' : `${held} coins`); once('take', () => void ui.say('Take it. It is yours.', 2800, MINE)); if (held > 13) once('slow', () => neri('Why are you walking like grandpa? It is the gold!', 3400)) } else ui.meter('', null)
    you.heavy = damp(you.heavy, clamp(held / 36), 5, dt); if (slide <= 0 && !fell && d < R + 3) hero.bow = you.heavy * 0.42
    if (d < R + 12) once('edge', () => { neri('One bridge. Do not look down.', 2600); setGoal('Go over the bridge') })
    // the head
    const F = clamp(fed / NEED), lat = clamp((you.x - cx) * uz - (you.z - cz) * ux, -9, 9), [ix, iz] = S(-P - 3.5, lat * 0.75 + 3.4 * Math.sin(world.time * 0.55) * (1 - 0.6 * F)), high = 9.5 - 5.6 * F; t -= dt; chest.full = damp(chest.full, F, 2, dt); let open = 0.16, k = 3
    if (mode === 'sleep') { if (d < P + 6) { chest.g.visible = true; shine.visible = false; lure.intensity = 160; to('rise', 2.4); sound.play('thunder'); sting('hook', 0.7, 0.8); world.shake = 1; music({ unlit: 0.5 }, { fade: 2 }) } else return }
    const p = chest.at
    if (mode === 'rise') { const q = smooth(0, 1, 1 - t / 2.4); p.set(ix, -30 + (high + 30) * q, iz); chest.yaw = face(you.x, you.z); chest.pitch = damp(chest.pitch, 0.3, 3, dt); open = q > 0.8 ? 0.9 : 0.1; world.shake = Math.max(world.shake, 0.4); if (t <= 0) { to('idle', 1.2); sound.play('break') } }
    else if (mode === 'idle' || mode === 'spit') { p.x = damp(p.x, ix, 2.4 - F, dt); p.z = damp(p.z, iz, 2.4 - F, dt); p.y = damp(p.y, high + Math.sin(world.time * 1.1) * 0.5, 2.6 - 1.2 * F, dt); chest.yaw = turn(chest.yaw, face(you.x, you.z), 3, dt); chest.pitch = damp(chest.pitch, Math.atan2(p.y - 1, Math.hypot(p.x - you.x, p.z - you.z)) * 0.8, 3, dt)
      if (mode === 'spit') { open = 0.75; if (spits > 0 && t < spits * 0.09) { spits--; const a = rand(0, 6.283), q = Math.sqrt(Math.random()) * (P - 2.5); gold.spill(chest.mouth(), cx + Math.sin(a) * q, cz + Math.cos(a) * q, 0.9, 5); sound.play('drop', spits) } if (t < -0.6) to('idle', 0.7) }
      else if (t < 0 && rock7 && !you.locked) { if (gold.count('ground') + held < 12) { spits = 14; to('spit', 1.5); once('lure', () => { void ui.say('There is more. There is always more.', 3000, MINE); after(3.4, () => { if (!held && !over) neri('It spits gold out. Pick it up!', 2800) }) }) } else { to('wind', swings ? 1.15 - 0.2 * F : 1.7); swings++; combo = F >= 0.5 ? 1 : 0; if (combo) once('angry', () => neri('Two bites now! Keep running!', 2600)); sound.play('warn'); once('bite', () => neri('It is going to bite! Run!', 2400)) } } }
    else if (mode === 'wind') { const q = 1 - t / 1.15, ah = Math.hypot(you.x - p.x, you.z - p.z); open = 1; k = 6; if (t > 0.44) { tx = you.x + you.vx * 0.06; tz = you.z + you.vz * 0.06; const e = Math.hypot(tx - cx, tz - cz); if (e > P - 1) { tx = cx + ((tx - cx) / e) * (P - 1); tz = cz + ((tz - cz) / e) * (P - 1) } } at0.set(ix, 0, iz).lerp(aim.set(tx, 0, tz), 0.24); p.x = damp(p.x, at0.x, 4, dt); p.z = damp(p.z, at0.z, 4, dt); p.y = damp(p.y, high + 3.2, 4, dt); chest.yaw = turn(chest.yaw, face(tx, tz), 7, dt); chest.pitch = damp(chest.pitch, 0.55, 5, dt); void ah; const s = BITE * (1.5 - 0.5 * clamp(q)); ring.position.x = blot.position.x = tx; ring.position.z = blot.position.z = tz; ring.scale.setScalar(s); blot.scale.setScalar(BITE); (ring.material as THREE.MeshBasicMaterial).opacity = 0.35 + 0.65 * clamp(q); (blot.material as THREE.MeshBasicMaterial).opacity = 0.42 * clamp(q); if (t <= 0) { const w = chest.yaw; aim.set(tx - Math.sin(w) * Chest.L * 0.55, gy + 2.95, tz - Math.cos(w) * Chest.L * 0.55); to('strike', 0.24) } }
    else if (mode === 'strike') { const q = clamp(1 - t / 0.24); p.lerpVectors(from, aim, q * q); chest.pitch = damp(chest.pitch, 0.04, 16, dt); open = 1; k = 20; if (t <= 0) { p.copy(aim); chest.pitch = 0.04; to('rest', combo ? 0.32 : threw < 0 && held ? 6.5 : 4 + F * 1.6); world.shake = 1.1 + F * 0.4; sound.play('stone'); sound.play('break'); dust.burst(new V(tx, gy + 0.3, tz), 60, 4.5, 0.8); body.forEach((b, i) => { const w = [0.12, 0.45, 0.8][i] * Chest.L; b.x = p.x + Math.sin(chest.yaw) * w; b.z = p.z + Math.cos(chest.yaw) * w }); if (Math.hypot(you.x - tx, you.z - tz) < BITE - 0.25 && !you.locked) { bitten(); combo = 0; t = 2.2 } else if (!combo) once('open', () => neri('Its mouth is open! Throw your gold in!', 3400)) } }
    if (mode === 'rest' || mode === 'spit') { if (mode === 'rest') { open = 1; k = 8 } const m = chest.mouth(aim), e = Math.hypot(you.x - m.x, you.z - m.z); if (e < (mode === 'rest' ? 13 : 15) && !you.locked && you.stun <= 0) { if (held) { at3(m.clone().setY(Math.max(gy + 3.4, m.y - 1)), '{hit}click to throw it in'); if ((input.tapped('strike') || input.tapped('hold')) && !hero.striking) { const n = held; held = 0; threw = world.time; hero.strike(); hero.yawTo = Math.atan2(m.x - you.x, m.z - you.z); sound.play('swing'); t = Math.max(t, 0.9 + n * 0.02); for (let i = 0; i < n; i++) { onWay++; gold.fly(hero.pos.clone().add(new V(rand(-0.4, 0.4), 1.2 + rand(0, 0.5), rand(-0.4, 0.4))), () => chest.mouth().add(new V(0, -0.6, 0)), 0.38 + i * 0.028, 1.4, () => { onWay--; fed++; sound.play('coin', fed); if (fed === NEED >> 1) neri('Look! It can hardly lift its head!', 3000) }) } once('more', () => after(1.6, () => void ui.say('More.', 1800, MINE))) } } else if (mode === 'rest' && input.tapped('strike') && !hero.striking) { hero.strike(); sound.play('guard'); if (world.time - sung > 8 && world.time - threw > 3) { sung = world.time; neri('Do not hit it. Feed it!', 2200) } } }
      if (mode === 'rest' && t <= 0 && onWay <= 0) { if (combo > 0) { combo--; to('wind', 0.85); swings++; sound.play('warn') } else to('lift', 0.9 + F * 0.9) } }
    else if (mode === 'lift') { p.x = damp(p.x, ix, 3 - F * 1.4, dt); p.z = damp(p.z, iz, 3 - F * 1.4, dt); p.y = damp(p.y, high, 3 - F * 1.6, dt); chest.pitch = damp(chest.pitch, 0.35, 2, dt); open = 0.3; if (t <= 0) to('idle', rand(0.7, 1.5)) }
    if (mode !== 'wind') { const r = ring.material as THREE.MeshBasicMaterial, b = blot.material as THREE.MeshBasicMaterial; r.opacity = damp(r.opacity, 0, 12, dt); b.opacity = damp(b.opacity, 0, 6, dt) }
    chest.open = damp(chest.open, open, k, dt); chest.tick(world.time); if (goal8 !== fed && d < R + 3) { goal8 = fed; setGoal(`Feed the chest until it is full: ${Math.min(fed, NEED)} of ${NEED}`) }
    if (slide > 0) { slide -= dt; const q = 14 * Math.min(1, slide / 0.5); you.vx = sx * q; you.vz = sz * q; if (slide <= 0) hero.bow = 0 } if (d > P + 0.25 && d < R - 1 && !onBridge(you.x, you.z) && !fell && !riding) void lost()
  }
  hillState = ((h) => () => ({ ...h(), g: [mode, +t.toFixed(2), held, fed, bites, falls, gold.count('ground'), +you.x.toFixed(1), +you.z.toFixed(1), +tx.toFixed(1), +tz.toFixed(1)].join(' ') }))(hillState)
  goldAt = () => { let b: [number, number] | null = null, e = 99; for (const q of gold.c) if (q.s === 'ground') { const d = Math.hypot(q.p.x - you.x, q.p.z - you.z); if (d < e) { e = d; b = [q.p.x, q.p.z] } } return b }
  const fall = async () => {
    over = true; awake7.delete('Greed'); setGoal(''); you.locked = true; held = 0; watch = null; cam.dist = EYE.dist; cam.high = EYE.high; cam.aim = EYE.aim; ui.meter('', null); you.heavy = 0; hero.bow = 0; hush(1.5); solemn = true; ui.hush(); loose = true; hero.hold = 0
    const p = chest.at, V7 = (a: number, b: number, y: number): [number, number, number] => { const [x, z] = S(a, b); return [x, y, z] }, home = new V(...V7(-P + 0.6, 0, gy + 2.95)), s0 = p.clone(), y0 = chest.yaw, w0 = Math.atan2(ux, uz); let e = 0, phase = 0, vy = 0, hit = false
    { const sd = (p.x - cx) * uz - (p.z - cz) * ux > 0 ? -1 : 1; shot(V7(-P + 17, 11.5 * sd, 2.6), V7(-P + 2, 0.5 * sd, 4.2), 5.5, V7(-P + 13.5, 11.5 * sd, 2.0), V7(-P + 0.6, 0.5 * sd, 4.6), 9); camera(0, true) }
    const pull = tick; tick = (dt) => { pull(dt); e += dt
      if (phase === 0) { // it drags itself back to the edge and wants to lift its head. It cannot
        const q = smooth(0, 0.9, e); p.lerpVectors(s0, home, q); chest.yaw = y0 + turnBy(w0 - y0) * q; const try1 = Math.max(0, Math.sin(clamp((e - 1.1) / 0.95) * Math.PI)), try2 = 0; p.y = home.y + 2.6 * try1 + 1.3 * try2 + (try1 + try2 > 0.05 ? Math.sin(e * 46) * 0.05 : 0); chest.pitch = -0.2 * try1 - 0.12 * try2; chest.open = damp(chest.open, 0.55 + 0.45 * Math.sin(e * 7), 9, dt); chest.full = damp(chest.full, 1.5, 1.4, dt); if (try1 + try2 > 0.1) world.shake = Math.max(world.shake, 0.3) }
      else { // and then its own weight takes it
        if (e < 1.25) { const q = (e / 1.25) ** 2; p.set(home.x - ux * 5.4 * q, home.y - 1.1 * q, home.z - uz * 5.4 * q); chest.pitch = -0.5 * q; world.shake = Math.max(world.shake, 0.55); for (let i = 0; i < 3; i++) { const [x, z] = S(-P + 0.4, rand(-3, 3)); sparks.burst(new V(x, gy + 0.2, z), 4, 3, 0.4, 0.4); dust.burst(new V(x, gy + 0.2, z), 3, 2.4, 0.8) } }
        else if (p.y > -40) { chest.base.y = Math.min(chest.base.y, p.y - 40); vy += 15 * dt; p.y -= vy * dt; p.x -= ux * 2.2 * dt; p.z -= uz * 2.2 * dt; chest.pitch -= dt * 0.75; chest.open = 1 }
        else if (!hit) { hit = true; chest.g.visible = false; world.shake = 1.5; sound.play('thunder'); sound.play('plate'); sound.play('break'); ui.flash('warm') } } }
    // everything that lies around rolls into it. It cannot stop
    for (const q of gold.c) if (q.s === 'ground') gold.lift(q, () => chest.mouth(), rand(0.5, 2.1), rand(0.3, 1.6), () => sound.play('coin', Math.floor(rand(0, 12))))
    after(1.1, () => sound.play('rise')); after(2.05, () => { sound.play('stone'); world.shake = 1; dust.burst(home.clone().setY(gy + 0.3), 50, 4, 0.8) })
    await secs(0.4); void ui.say('More. More. More.', 2300, MINE); await secs(1.95); e = 0; phase = 1; sound.play('crack'); await secs(1.15); sound.play('warn'); shot(V7(-P - 0.4, 4.6, 4.2), V7(-P - 7, 0, -8), 1.3, V7(-P - 1.2, 4.0, 4.0), V7(-P - 8, 0, -34), 8)
    await until(() => hit, 6); await secs(0.25); await sunUp(H, [new V(...V7(-P - 9, 0, -30)), new V(...V7(-P - 7, 1, -4)), new V(...V7(-P - 8, 4, 17)), new V(...V7(-P + 4, 26, 34))], V7(-P - 0.6, 3.6, 3.4), hour)
    tick = pull; if (awake7.has('Wrath')) { await thrown(); return } neri('It had everything, and it was still hungry.', 3600); await secs(3); cam.shot = null; solemn = false; you.locked = false
  }
  return { name: 'Greed', tick: go, won: () => fed >= NEED && onWay <= 0, fall, done: false }
}

/** The piece of sun comes out, flies over the whole valley, and the sky gets lighter. The eye follows it. */
async function sunUp(H: Home, way: THREE.Vector3[], eye: [number, number, number], hour: () => void) {
  const orb = new THREE.Group(), fire = flame(1.5, 12, '#ffc36a'), lit = new THREE.PointLight('#ffcf8a', 160, 70, 1.4), hx = H.hill.at.x, hz = H.hill.at.z; orb.add(fire, lit); orb.position.copy(way[0]); world.scene.add(orb)
  const path = new THREE.CatmullRomCurve3([...way, new V(hx + 80, 74, hz + 10), new V(hx, 150, hz - 60)]), t0 = world.time; shot(eye, [way[0].x, way[0].y, way[0].z], 0, undefined, undefined, 5); cam.shot!.l = orb.position
  const run = tick; tick = (dt) => { run(dt); const q = clamp((world.time - t0) / 3.9), k = q * (0.45 + 0.55 * q); path.getPoint(clamp(k), orb.position); const d = orb.position.distanceTo(world.cam.position); fire.scale.setScalar(1.8 + d * 0.12); lit.intensity = 160 * Math.max(0.2, 1 - q); if (Math.random() < dt * 40) sparks.burst(orb.position, 1, 0.5, 0.1, 0.8) }
  sound.play('fade'); await secs(1.9); hour(); sound.play('light'); sting('hook', 0.6, 1.1); await secs(1.7); tick = run; orb.removeFromParent(); shot([...world.cam.position.toArray()] as [number, number, number], [hx, 60, hz - 60], 5, [eye[0], eye[1], eye[2]], [hx, 34, hz - 20], 3)
}
/** Between two heads you never just walk. First: down the broken hill on the church door, after the gold. */
let riding = false, carry7: (n: number) => void = () => {}, awake7 = new Set<string>(['Greed', 'Wrath', 'Envy', 'Pride'].slice(0, PARTS - 1))
/** The church door, off its hinges: five old planks, two bands of iron and a ring. */
function door7() {
  const g = new THREE.Group(), r = seeded(12), W: THREE.BufferGeometry[] = [], I: THREE.BufferGeometry[] = []; for (let i = 0; i < 5; i++) { const w = 0.25 + r() * 0.03, l = 2.42 + (r() - 0.5) * 0.16, b = new THREE.BoxGeometry(w, 0.075, l, 2, 1, 9).toNonIndexed(), p = b.attributes.position, u = b.attributes.uv, a = r(), c = r(); for (let v = 0; v < p.count; v++) { const X = p.getX(v), Z = p.getZ(v), e = Math.abs(Z) > l / 2 - 0.01; p.setXYZ(v, X * (1 - 0.05 * Math.abs(Math.sin(Z * 2.1 + i * 3))), p.getY(v) + 0.012 * Math.sin(Z * 2.6 + i), Z + (e ? 0.05 * Math.sin(X * 31 + i) : 0)); u.setXY(v, X * 0.9 + a, Z * 0.42 + c) } b.translate((i - 2) * 0.27, 0, 0); b.computeVertexNormals(); W.push(plain(b, 195, 150)) }
  for (const z of [-0.72, 0.72]) { const b = new THREE.BoxGeometry(1.36, 0.028, 0.13, 6, 1, 1).toNonIndexed(); b.translate(0, 0.05, z); I.push(plain(b, 200, 160)); for (let i = 0; i < 5; i++) { const n = new THREE.SphereGeometry(0.026, 7, 5).toNonIndexed(); n.translate((i - 2) * 0.27, 0.068, z); I.push(plain(n, 220, 200)) } } { const t = new THREE.TorusGeometry(0.11, 0.016, 7, 20).toNonIndexed(); t.rotateX(Math.PI / 2); t.translate(0.42, 0.075, 0.12); I.push(plain(t, 210, 190)) }
  const iron = surface(new THREE.MeshStandardMaterial({ map: tex('metal_plate_02_d', true), normalMap: tex('metal_plate_02_n') }), { tint: '#6d6a66', val: 0.7, metal: 0.8, rough: 0.55, dirt: 0.8, frost: 0.4, snow: 0.3 }); g.add(new THREE.Mesh(mergeGeometries(W)!, thing('wood')), new THREE.Mesh(mergeGeometries(I)!, iron)); for (const m of g.children) m.castShadow = m.receiveShadow = true; return g
}
async function ride(H: Home) {
  const G = GORGE, B = (a: number, b = 0) => new V(G.x + G.ux * (G.R + a) + G.uz * b, 0, G.z + G.uz * (G.R + a) - G.ux * b), hx = H.hill.at.x, hz = H.hill.at.z, way = new THREE.CatmullRomCurve3([new V(hx + 13, 0, hz + 13), new V(hx + 32, 0, hz + 21), new V(hx + 58, 0, hz + 27), new V(hx + 86, 0, hz + 22), new V(hx + 114, 0, hz + 40), B(25, -2), B(10)], false, 'centripetal'), L = way.getLength(), p = new V(), t7 = new V(), gold = new Gold(90, groundY), rocks: { s: number; o: number; hit: boolean; told: boolean }[] = []
  // the gold lies in a line that swings from side to side. The rocks lie where it does not
  for (let i = 0; i < 46; i++) { const s = 20 + i * ((L - 34) / 46), o = 3.4 * Math.sin(s * 0.075); if (i % 12 > 8) continue; way.getPointAt(s / L, p); way.getTangentAt(s / L, t7); gold.lay(p.x - t7.z * o, p.z + t7.x * o); if (i % 12 === 8) rocks.push({ s: s + 9, o: i % 24 === 8 ? 1.4 : -1.4, hit: false, told: false }) } world.scene.add(gold.m)
  const M = rocks.map((r) => { way.getPointAt(r.s / L, p); way.getTangentAt(r.s / L, t7); const x = p.x - t7.z * r.o, z = p.z + t7.x * r.o; return at(x, groundY(x, z) + 0.15, z, r.s, [2.6, 1.0, 1.0]) }), stones = many(rockGeo(2), rockMat(2), M); stones.userData.moves = true; world.scene.add(stones)
  const board = door7(); board.traverse((q) => { q.userData.moves = true }); world.scene.add(board)
  let s = 0, o = 0, vo = 0, v = 2, y = 0, vy = 0, air = false, sound7 = 0, got = 0, lean = 0, yaw = 0, over = false; way.getPointAt(0, p); way.getTangentAt(0, t7); y = groundY(p.x, p.z); yaw = Math.atan2(t7.x, t7.z); warp(p.x, p.z, yaw); orbit.yaw = cam.yaw = Math.atan2(-t7.x, -t7.z); orbit.pitch = cam.pitch = 0; cam.shot = null; camera(0, true); solemn = true; riding = true; you.locked = true; hero.offYaw = 0; poseHold = 0.7; fovTo = 9; fovK = 1.6; const run = tick, up7 = new V(), side = new V(), fw = new V(), m4 = new THREE.Matrix4()
  neri('The church door! Hold on!', 1900); after(2.3, () => neri('Follow the gold!', 2000)); ui.hint('<b>A</b> <b>D</b> steer &nbsp; <b>Space</b> jump')
  tick = (dt) => { run(dt); gold.tick(dt, world.time); if (over) return
    const left = L - s, ax = input.axis().x, top = left < 26 ? 4 + 12 * (left / 26) : 18.5; v = v < top ? Math.min(top, v + dt * 9) : damp(v, top, 3, dt); vo = damp(vo, ax * 11, 8, dt); o = clamp(o + vo * dt, -6, 6) * (left < 30 ? Math.exp(-dt * 1.6) : 1); s = Math.min(L, s + v * dt); way.getPointAt(s / L, p); way.getTangentAt(s / L, t7); const x = p.x - t7.z * o, z = p.z + t7.x * o, g = groundY(x, z) + 0.1
    if (!air) { const was = y; if (input.tapped('jump')) { air = true; vy = 6.4; sound.play('jump') } else if (g < y - 0.16 - v * dt * 0.42) { air = true; vy = 1.2 } else { y = g; void was } } if (air) { vy -= 13 * dt; y += vy * dt; if (y <= g) { y = g; air = false; world.shake = Math.max(world.shake, 0.45); sound.play('puff'); dust.burst(new V(x, g, z), 30, 3, 0.8) } }
    you.x = x; you.z = z; you.vx = you.vz = you.y = 0; hero.pos.set(x, y + 0.06, z); hero.floor = hero.ground = y + 0.06; hero.vel.set(0, 0, 0); const h = Math.atan2(t7.x - t7.z * (vo / Math.max(6, v)), t7.z + t7.x * (vo / Math.max(6, v))); yaw += turnBy(h - yaw) * (1 - Math.exp(-7 * dt)); hero.yaw = hero.yawTo = yaw - 0.95; lean = damp(lean, vo * 0.035, 7, dt); hero.bow = 0.28 + (air ? 0.12 : 0); orbit.yaw += turnBy(Math.atan2(-t7.x, -t7.z) - orbit.yaw) * (1 - Math.exp(-3.2 * dt)); orbit.idle = 0; cam.dist = damp(cam.dist, 7.4, 2, dt); cam.high = damp(cam.high, 3.1, 2, dt); cam.aim = damp(cam.aim, 1.5, 2, dt)
    // the door lies on the snow
    const e = 1.1; fw.set(Math.sin(yaw) * 2 * e, groundY(x + Math.sin(yaw) * e, z + Math.cos(yaw) * e) - groundY(x - Math.sin(yaw) * e, z - Math.cos(yaw) * e), Math.cos(yaw) * 2 * e).normalize(); if (air) fw.y = clamp(vy / v, -0.5, 0.4); fw.normalize(); side.set(fw.z, -lean, -fw.x).normalize(); up7.crossVectors(fw, side).normalize(); side.crossVectors(up7, fw); m4.makeBasis(side, up7, fw); board.quaternion.setFromRotationMatrix(m4); board.position.set(x, y, z)
    if (!air && Math.random() < dt * 34) dust.burst(new V(x + Math.sin(yaw) * 0.9 + rand(-0.8, 0.8), g, z + Math.cos(yaw) * 0.9 + rand(-0.8, 0.8)), 1, 0.9, 0.2, 0.35); sound7 -= dt; if (sound7 < 0 && !air) { sound7 = 0.26; sound.play('puff') }
    for (const q of gold.c) if (q.s === 'ground' && Math.hypot(q.p.x - x, q.p.z - z) < 1.9 && y - g < 2.2) { got++; const n = got; gold.lift(q, () => hero.pos.clone().setY(hero.pos.y + 1.1), 0.14, 0.4, () => { carry7(1); sound.play('coin', n % 12) }) }
    for (const r of rocks) if (!r.told && s > r.s - 13) { r.told = true; if (rocks.indexOf(r) < 2) neri('Jump!', 700) } for (const r of rocks) if (!r.hit && s > r.s - 0.4 && s < r.s + 0.9) { if (Math.abs(o - r.o) < 2.3) { r.hit = true; if (y - g > 0.28) { sound.play('swing'); neri('Yes! Over it!', 1200) } else { v *= 0.45; world.shake = 1.1; sound.play('stone'); sound.effort('hurt'); hero.play('blocked', { fade: 0.05 }); bits.burst(new V(x, g + 0.4, z), 14, 0.25, 6); neri('Ow! Jump over the rocks!', 1600) } } }
    if (s >= L - 0.3) { over = true } }
  await until(() => over, 24); over = true; ui.hint(''); riding = solemn = false; poseHold = 0; hero.bow = 0; fovTo = 0; tick = (dt) => { run(dt); gold.tick(dt, world.time) }; you.locked = false; orbit.yaw = cam.yaw
}
/** Then: out of the gorge, on a fountain of gold, to the red light. */
async function thrown() {
  const F = FIELD, a = new V(you.x, groundY(you.x, you.z), you.z), b = new V(F.x + F.ux * (F.R + 15), 0, F.z + F.uz * (F.R + 15)), gold = new Gold(150, groundY), T = 3.7, run = tick; b.y = groundY(b.x, b.z); world.scene.add(gold.m); you.locked = true; riding = true; const [dx, dz] = [b.x - a.x, b.z - a.z], w = Math.atan2(dx, dz); hero.yaw = hero.yawTo = w; orbit.yaw = cam.yaw = w + Math.PI; orbit.pitch = cam.pitch = 0; cam.shot = null; camera(0, true); solemn = true; world.shake = 0.7; sound.play('rise'); neri('What is that noise?', 1500); await secs(1.0)
  world.shake = 1.7; sound.play('thunder'); sound.play('break'); sound.play('plate'); ui.flash('warm'); sound.effort('hurt'); hero.play('fall', { from: 0.05, to: 0.5, speed: 0.4, hold: true, fade: 0.2 }); for (let i = 0; i < 90; i++) { const r = rand(0, 6.283), d = rand(3, 26); gold.spill(new V(a.x + rand(-2, 2), a.y - 2, a.z + rand(-2, 2)), a.x + dx * rand(0, 0.35) + Math.sin(r) * d, a.z + dz * rand(0, 0.35) + Math.cos(r) * d, rand(1.4, 2.8), rand(12, 34)) } for (let i = 0; i < 24; i++) { const r = rand(0, 6.283), d = rand(2, 9); gold.spill(new V(a.x + rand(-2, 2), a.y, a.z + rand(-2, 2)), b.x + Math.sin(r) * d, b.z + Math.cos(r) * d, T + rand(-0.1, 0.9), rand(26, 38)) }
  let t = 0; fovTo = 12; fovK = 2; tick = (dt) => { run(dt); gold.tick(dt, world.time); t += dt; const k = clamp(t / T), y = a.y + (b.y - a.y) * k + 4 * 31 * k * (1 - k), roll = Math.sin(t * 2.2) * 0.3; you.x = a.x + dx * k; you.z = a.z + dz * k; you.vx = you.vz = you.y = 0; hero.pos.set(you.x, y, you.z); hero.floor = hero.ground = y; hero.vel.set(0, 0, 0); hero.bow = 0.5 * Math.sin(k * 3) + roll * 0.3; hero.yaw = hero.yawTo = w + roll; cam.dist = damp(cam.dist, 6.4, 2, dt); cam.high = damp(cam.high, 3.4 - 2.2 * (1 - k), 3, dt); cam.aim = damp(cam.aim, 1.6 - 3.2 * k * (1 - k), 3, dt); if (Math.random() < dt * 30) sparks.burst(hero.pos, 1, 0.8, 0.4, 0.4) }
  after(0.9, () => void ui.say('AAAAAH!', 1500, 'You')); after(2.4, () => neri('You can fly?!', 1300)); await secs(T); tick = (dt) => { run(dt); gold.tick(dt, world.time) }; hero.bow = 0; hero.release(0.05); hero.play('roll', { fade: 0.05, speed: 1.2 }); world.shake = 1.4; sound.play('stone'); sound.effort('hurt'); dust.burst(b, 60, 5, 1); fovTo = 0; impact(0.06, 0.8); await secs(0.8); riding = solemn = false; you.locked = false
}
/** Wrath: two burnt heads that lunge in a rhythm. Your lamp, lifted at the right moment, burns them out. Your sword only makes more of them. The last one you beat by doing nothing. */
/** The last picture: far behind you the next one stands up. It is bigger. */
async function tease(H: Home) {
  // seen from the field of swords, where you see all of its neck
  const f = H.far.find((q) => q.name === 'Pride')!, px = 26 - you.x, pz = -375 - you.z, ex = 116.3, ez = -279.7; riding = true; f.up = Math.min(f.up, 0.05); f.to = f.lit = 1; f.speed = 1.5; solemn = you.locked = true; hero.yawTo = Math.atan2(px, pz); sound.play('thunder'); sound.play('rise'); world.shake = 1.2; clear7(new V(ex, 0, ez), 4)
  shot([ex, groundY(ex, ez) + 1.6, ez], [6, 24, -355], 4.6, undefined, [6, 112, -355], 9); camera(0, true); fovTo = 24; fovK = 1.2; after(2.4, () => neri('That one is awake now.', 2600)); await secs(6.4); fovTo = 0; cam.shot = null; riding = false
}
/** And after Pride: far in the west something opens its mouth. */
async function smell(H: Home) {
  const f = H.far.find((q) => q.name === 'Gluttony')!; riding = solemn = you.locked = true; f.up = Math.min(f.up, 0.05); f.to = f.lit = 1; f.speed = 1.3; hero.yawTo = Math.atan2(f.x - you.x, f.z - you.z); sound.play('rise'); world.shake = 0.8; const ex = -134, ez = -64; clear7(new V(ex, 0, ez), 4)
  shot([ex, groundY(ex, ez) + 1.6, ez], [f.x, 12, f.z], 5, undefined, [f.x - 4, 54, f.z - 14], 9); camera(0, true); fovTo = 17; fovK = 1.2; after(1.9, () => neri('Mmm. Do you smell that? FOOD!', 3000)); await secs(6.2); fovTo = 0; cam.shot = null; riding = false
}
let clear7: (p: THREE.Vector3, r: number) => void = () => {}
/** After Wrath: a line comes down out of the dark, takes you by the cloak, and you are the fish. */
async function hooked(H: Home) {
  const far7 = H.far.find((f) => f.name === 'Envy')!, a = new V(you.x, groundY(you.x, you.z), you.z), [ex, ez] = spot(15, 0), b = new V(ex, LAKE.y, ez), run = tick, line = new Line(0.12, 0.035), hook = flame(0.7, 7, '#58ffd8'), glow = new THREE.PointLight('#5fffd8', 0, 26, 1.6), top = new V(), end = new V(a.x, a.y + 60, a.z), T = 4.4, dx = b.x - a.x, dz = b.z - a.z, w = Math.atan2(dx, dz); for (const o of [line.mesh, hook, glow]) { o.userData.moves = true; world.scene.add(o) }
  far7.to = far7.lit = 1; you.locked = riding = solemn = true; hero.yaw = hero.yawTo = w; orbit.yaw = cam.yaw = w + Math.PI; orbit.pitch = cam.pitch = 0; cam.shot = null; camera(0, true); let t = 0, fly = -1
  shot([a.x + Math.sin(w) * 5 + Math.cos(w) * 3.4, a.y + 1.2, a.z + Math.cos(w) * 5 - Math.sin(w) * 3.4], [a.x, a.y + 2.4, a.z], 0, undefined, undefined, 5); camera(0, true); after(0.5, () => neri('Look, a light! Is that for us?', 2400))
  tick = (dt) => { run(dt); t += dt; top.copy(far7.throat); if (fly < 0) { const k = smooth(0.2, 2.6, t); end.set(a.x + Math.sin(t * 1.7) * 0.5 * (1 - k), a.y + 1.5 + 30 * (1 - k) ** 2, a.z - Math.cos(w) * 0.25 + Math.cos(t * 1.3) * 0.5 * (1 - k)) } else { fly += dt; const k = clamp(fly / T), e = k * k * (3 - 2 * k), y = a.y + (b.y - a.y) * e + 4 * 40 * k * (1 - k), roll = Math.sin(fly * 2.6) * 0.4; you.x = a.x + dx * e; you.z = a.z + dz * e; you.vx = you.vz = you.y = 0; hero.pos.set(you.x, y, you.z); hero.floor = hero.ground = y; hero.vel.set(0, 0, 0); hero.bow = 1.15 + 0.2 * Math.sin(fly * 3); hero.yaw = hero.yawTo = w + roll; end.set(you.x, y + 1.35, you.z); cam.dist = damp(cam.dist, 7, 2, dt); cam.high = damp(cam.high, 2.6, 3, dt); cam.aim = damp(cam.aim, 0.9, 3, dt) }
    line.set(top, end, fly < 0 ? 0.3 : 1, world.time); hook.position.copy(end); glow.position.copy(end); glow.intensity = 60 }
  await secs(2.75); sound.play('warn'); sound.play('guard'); ui.flash('hurt'); await secs(0.55); cam.shot = null; hero.yaw = hero.yawTo = w; camera(0, true); fly = 0; fovTo = 12; fovK = 2; world.shake = 1.2; sound.play('swing'); sound.play('rise'); sound.effort('hurt'); hero.play('fall', { from: 0.05, to: 0.5, speed: 0.4, hold: true, fade: 0.2 }); after(0.7, () => void ui.say('It has my cloak!', 1500, 'You')); after(2.3, () => neri('Are we FISH now?', 1700)); await secs(T)
  tick = run; for (const o of [line.mesh, hook, glow]) o.removeFromParent(); far7.to = far7.lit = 0; far7.speed = 3; hero.bow = 0; hero.release(0.05); hero.play('roll', { fade: 0.05, speed: 1.1 }); world.shake = 1.3; sound.play('stone'); sound.play('crack'); sound.effort('hurt'); dust.burst(b, 40, 5, 0.6); fovTo = 0; impact(0.06, 0.8); you.vx = -LAKE.ux * 7; you.vz = -LAKE.uz * 7; await secs(0.9); riding = solemn = you.locked = false
}
// ---------------------------------------------------------------- above the clouds
/** Above the clouds there is only one place, and the valley waits, unseen. */
const UP7 = new V(0, 1, 0)
let aloft = false, away7: THREE.Object3D[] = [], sea7: Clouds | null = null, prideAt = () => '', prideTo: (m: string) => void = () => {}
function above(H: Home, on: boolean) {
  aloft = H.off = on; const s = world.scene
  if (on) { away7 = s.children.slice(s.children.indexOf(H.hill.g)).filter((o) => o.visible && !o.userData.sky && !(o as THREE.Light).isLight); for (const o of away7) o.visible = false } else { for (const o of away7) o.visible = true; away7 = [] }
  s.traverse((o) => { if (o.userData.sky) o.visible = on }); Object.assign(you, on ? { minX: TOWER.x - 40, maxX: TOWER.x + 40, minZ: TOWER.z - 40, maxZ: TOWER.z + 40 } : { minX: -245, maxX: 245, minZ: -440, maxZ: 6.6 })
}
/** Inside a cloud there is nothing but white. */
function cloudy(k: number) { const u = world.sky.u; u.k.value.z *= 1 - k; air.fP.value.x += 0.55 * k * k * k; air.fP.value.y *= 1 - 0.9 * k; air.fCol.value.lerp(MIST7, k * 0.8); air.fSun.value.lerp(MIST7, k * 0.6) }
const MIST7 = new THREE.Color('#a49cc4')
/** After Envy: the ground under you likes you. It lifts you up, higher than everything, until there is nothing but clouds. */
async function lifted(H: Home) {
  const x = you.x, z = you.z, y0 = groundY(x, z), p = new Plinth(17), run = tick, T = 5.6, w = Math.atan2(x, z) + 0.5, [tx, tz] = high(18.6, 0); p.g.userData.sky = true; world.scene.add(p.g); let t = 0, stage7 = 0; you.locked = riding = solemn = true; cam.shot = null; hero.yaw = hero.yawTo = w + Math.PI; const c = Math.cos(w), s = Math.sin(w), eye = (d: number, h: number, q = 1.5): [number, number, number] => [x + s * d + c * q, hero.pos.y + h, z + c * d - s * q]
  shot(eye(6.2, 1.1, 2.6), [x, y0 + 1.2, z], 0, undefined, undefined, 4); camera(0, true); void ui.say('You are better than this place.', 2600, MINE); await secs(1.7); neri('The floor is moving!', 1700); sound.play('stone'); sound.play('rise'); world.shake = 1.2; if (ice7 && onIce) { ice7.burst(x, z, 1.8, 26); sound.play('break') } dust.burst(new V(x, y0 + 0.2, z), 50, 3, 0.9)
  tick = (dt) => {
    run(dt); t += dt
    if (stage7 === 0) { const up = 0.5 * t * t * (1 + t * 0.85), y = y0 + up, k = smooth(T - 1.9, T - 0.25, t); you.x = x; you.z = z; you.vx = you.vz = you.y = 0; hero.pos.set(x, y, z); hero.floor = hero.ground = y; hero.vel.set(0, 0, 0); p.set(x, y, z); world.shake = Math.max(world.shake, 0.22); const a = w + t * 0.12, q = smooth(0.4, 3, t), d = 6.2 + 3.4 * q; cam.shot!.p.set(x + Math.sin(a) * d, y + 1.1 + 6.4 * q, z + Math.cos(a) * d); cam.shot!.l.set(x - Math.sin(a) * 3 * q, y + 1.2 - 2.6 * q, z - Math.cos(a) * 3 * q); cam.shot!.k = 9; if (k > 0) { H.hour(3, 1); cloudy(k) } }
    else { const k = clamp(t / 4.2), e = 1 - (1 - k) ** 3, y = -30 * (1 - e); you.x = tx; you.z = tz; you.vx = you.vz = you.y = 0; hero.pos.set(tx, y, tz); hero.floor = hero.ground = y; hero.vel.set(0, 0, 0); p.set(tx, y, tz); between(world, HIGH, HIGH, 0); cloudy(1 - smooth(0.40, 0.80, k)); world.shake = Math.max(world.shake, 0.2 * (1 - e)) }
  }
  fovTo = 8; fovK = 1.5; after(2.2, () => void ui.say('Higher.', 1500, MINE)); await until(() => t > T, 9); fovTo = 0; stage7 = 1; t = 0; above(H, true); hero.yaw = hero.yawTo = Math.PI; { const [cx, cz] = high(25.5, 3.6), [lx, lz] = high(-30, 0); shot([cx, -3, cz], [lx, 12, lz], 4.4, [cx, 2.0, cz], [lx, 21, lz], 9) } camera(0, true); sting('hook', 0.45, 0.6)
  await secs(5.4); void ui.say('Come up. Everybody is waiting for you.', 3200, MINE); await secs(2.4); tick = run; between(world, HIGH, HIGH, 0); { const [cx, cz] = high(21, 1.6), [lx, lz] = high(-30, 0); shot([cx, 2.3, cz], [lx, 13, lz], 0, undefined, undefined, 1.6) } auto = { x: 0, z: -3.6 }; await until(() => you.z < TOWER.z + 11.6, 3); auto = null; orbit.yaw = cam.yaw = 0; orbit.pitch = cam.pitch = 0; cam.shot = null; riding = solemn = you.locked = false
}
/** Pride: it makes you climb, and every step makes it taller. It only stands because three ropes hold it, and the last one is tied to you. */
async function pride7(H: Home, hour: () => void): Promise<Beast> {
  await loadMarble(); const S = high, scene = world.scene, sky = <T extends THREE.Object3D>(o: T) => { o.userData.sky = true; o.visible = false; scene.add(o); return o }
  const sea = (sea7 = new Clouds(true)), low7 = new Clouds(false); sky(sea.mesh); sky(low7.mesh); const place = court(); sky(place.g); const beast = new Crown(new V(TOWER.x, -34, TOWER.z - 74)); sky(beast.g); const gaze = new Gaze(), gaze2 = new Gaze(); sky(gaze.g); sky(gaze2.g); const stairs = new Steps(); sky(stairs.g); const plinth = new Plinth(1); sky(plinth.g); const shell = new Shell(beast.head.material as THREE.Material); sky(shell.g)
  for (const [a, b, y] of HOLD) sky(wound(a, b, y)); const hold = HOLD.map(([a, b, y]) => sky(holder(a, b, y))), ropes = [0, 1, 2].map((i) => new Rope(i < 2 ? 0.062 : 0.045, i * 2.1)); for (const r of ropes) sky(r.mesh); ropes[2].mesh.userData.sky = false; ropes[2].mesh.visible = false
  const SAID = ['I was first.', 'I did it alone.', 'I know that already.', 'Look at me!', 'I do not need help.', 'It was not my fault.']; place.feet.forEach((f, i) => { const m = plaque(SAID[i], 1.12, 0.66), [x, z] = S(f.a + Math.cos(f.yaw) * 0.635, f.b + Math.sin(f.yaw) * 0.635); m.position.set(x, 0.62, z); m.rotation.y = f.yaw; sky(m) })
  { const r = seeded(31), L: [number, number, number, number, number][] = []; for (let i = 0; i < 26; i++) { const a = r() * 6.283, d = 21 + r() ** 1.6 * 70, [x, z] = S(Math.cos(a) * d, Math.sin(a) * d); L.push([x, -8.5 + r() * 4 + d * 0.03, z, 26 + r() * 40, 7 + r() * 9]) } for (const [a, b, y] of [[-66, -11, -4], [-64, 8, -6], [-61, -2, -8], [-70, 0, 1]]) { const [x, z] = S(a, b); L.push([x, y, z, 46, 15]) } sky(mist(L, '#8f86bd', 0.42)); sky(new Drift(420, { color: '#cfc4f4', size: 0.026, box: [36, 14, 36], fall: 0.12, sway: 0.9, bright: 0.9 }).points) }
  for (const [a, b, r] of place.solids) { const [x, z] = S(a, b); solid(x, z, r, () => aloft) } HOLD.forEach(([a, b]) => { const [x, z] = S(a, b); solid(x, z, 0.85, () => aloft) })
  shell.onland = (p) => { sound.play('stone'); dust.burst(p, 26, 3, 0.8); world.shake = Math.max(world.shake, 0.6) }; const stone = petrify(hero)
  let mode: 'climb' | 'down' | 'ropes' | 'last' | 'gone' = 'climb', begun = false, best = 0, u = 0, m = 0, kneel7 = false, cut = 0, fell = false, won = false, over = false, alarm = 0, look: 'seek' | 'away' = 'seek', lt = 0, passed = 0, twice = 0, hits = 0, sway = 0, sorry = 0, word = 0, statues = 0, busy7 = 0, nag = 0, lift = 0, px = 0, pz = 0, rung = 0, gone7 = 0, drop = 0, tall = 0, was7 = -1, long7 = 0
  const told = new Set<string>(), once = (k: string, f: () => void) => { if (!told.has(k)) { told.add(k); f() } }, own = (t: string, ms = 2800) => void ui.say(t, ms, MINE), aim = new V(), HITS = [4, 5], hp = [...HITS], T7 = new V(), rest = { a: 0, b: 0 }
  const old = bound; bound = (x, z, ox, oz) => {
    if (!aloft) return old ? old(x, z, ox, oz) : [x, z]; let a = z - TOWER.z, b = x - TOWER.x; const oa = oz - TOWER.z, ob = ox - TOWER.x
    if (mode === 'last' && !over) { const da = a - rest.a, db = b - rest.b, d = Math.hypot(da, db); if (d > 0.7) { a = rest.a + (da / d) * 0.7; b = rest.b + (db / d) * 0.7 } return S(a, b) }
    const open = mode === 'climb' || mode === 'down', stair = open && Math.abs(ob) < 2.05 && (oa < STEP7.a + 0.6 || (a < STEP7.a + 0.6 && Math.abs(b) < 2.05)); if (stair) { b = clamp(b, -1.95, 1.95); const end = STEP7.a - STEP7.d * STEP7.lim; if (a < end) { stairs.scroll += (end - a) / STEP7.d; a = end } return S(a, b) }
    const d = Math.hypot(a, b), R = TOWER.R - 0.6; if (d > R) { a *= R / d; b *= R / d } return S(a, b) }
  const ground = groundY; groundY = (x, z) => { if (!aloft) return ground(x, z); const a = z - TOWER.z, b = x - TOWER.x; if (lift > 0.01 && Math.hypot(x - px, z - pz) < 1.0) return lift; if ((mode === 'climb' || mode === 'down') && a < STEP7.a + STEP7.d && Math.abs(b) < 2.3) return Math.max(0, Math.min(STEP7.n * STEP7.h, ((STEP7.a - a) / STEP7.d) * STEP7.h + 0.12)); return 0 }
  stairs.onset = () => { if (world.time - rung > 0.16) { rung = world.time; sound.play('stone') } }
  /** It looked at you for too long, and you liked it. */
  const statue = async () => { fell = true; statues++; you.locked = true; m = 1; stone(1); sound.play('plate'); sound.play('break'); sound.play('bell'); hush(1.6); const [ex, ez] = [you.x + (TOWER.x - you.x) * 0.1 - 2.4, you.z + 4.6]; shot([ex, lift + 1.6, ez], [you.x, lift + 1.2, you.z], 3, [ex + 1.4, lift + 2.1, ez - 0.7], [you.x, lift + 1.35, you.z], 5); camera(0, true); own('Perfect. Never move again.', 2600); await secs(3.0); await ui.fade(true, 500); m = 0; lift = 0; stone(0); look = 'away'; lt = 4; const [x, z] = S(8.4, 0); warp(x, z, Math.PI); orbit.yaw = cam.yaw = 0; cam.shot = null; camera(0, true); await secs(0.5); void ui.fade(false, 700); neri(statues === 1 ? 'You were a STATUE! When it looks at you, kneel!' : 'Down on your knees! It only sees who stands tall!', 3400); you.locked = fell = false }
  /** A rope is through. */
  const snap = (i: number) => { const r = ropes[i]; r.cut = 0.001; cut++; busy7 = 3.2; look = 'away'; lt = 5; alarm = 0; world.shake = 1.5; impact(0.1, 1.1); sound.play('split'); sound.play('thunder'); sound.play('break'); sparks.burst(r.a, 80, 6, 0.5, 0.6); burn7.value = 1.4; after(0.35, () => { sound.play('stone'); for (let k = 0; k < 7; k++) { const [x, z] = S(rand(-14, -8), rand(-9, 9)); after(rand(0, 1.1), () => { bits.burst(new V(x, 9, z), 12, 0.3, 5); dust.burst(new V(x, 0.4, z), 16, 2.4, 0.8) }) } }); lead7 = { x: TOWER.x, z: TOWER.z - 19, t: 2.1 }; if (cut === 1) { neri('One! Look, it is not so tall now!', 2800); after(3.2, () => own('Who did that? Do you know who I AM?', 3000)); setGoal('Cut the gold ropes: 1 of 3') } else { setGoal(''); neri('Two!', 1400); mode = 'last'; gone7 = 0; rest.a = you.z - TOWER.z; rest.b = you.x - TOWER.x } }
  const go = (dt: number) => {
    if (!aloft) return; const time = world.time, a = you.z - TOWER.z, b = you.x - TOWER.x, hi = world.level < 2; if (world.level !== was7) { was7 = world.level; const few = was7 > 3; place.g.children.forEach((c) => { c.castShadow = !few }); beast.neck.mesh.castShadow = !few } sea.mesh.visible = hi; low7.mesh.visible = !hi; for (const c of [sea, low7]) { c.u.sunC.value.copy(world.sun.color).multiplyScalar(world.sun.intensity * 0.23) }
    if (!begun && !riding) { begun = true; px = you.x; pz = you.z; setGoal('Climb up to its face'); H.ash.visible = false; music({ unlit: 0.42 }, { fade: 3 }); neri('It is so high! I can not see the top.', 2800); lead7 = { x: TOWER.x, z: TOWER.z - 40, t: 2 } }
    u = a < STEP7.a ? (STEP7.a - a) / STEP7.d + stairs.scroll : 0; const top7 = Math.floor(Math.max(u, stairs.scroll)); if (u > 0.5) best = Math.max(best, u); const steps = Math.floor(best), still7 = you.locked || riding
    const kn = begun && !still7 && !fell && input.held.has('hold') && you.y < 0.05 && !hero.striking && (mode === 'ropes' || mode === 'last'); if (kn !== kneel7) { kneel7 = kn; hero.play('kneel', kn ? { hold: true, speed: 3.4, fade: 0.08 } : { back: true, speed: 3.4, fade: 0.08 }); if (!kn) after(0.62, () => { if (!kneel7) hero.drape() }) } you.speed = kn || lift > 0.12 || (mode === 'last' && gone7 > 1.4) ? 0 : 1
    burn7.value = damp(burn7.value, over ? burn7.value : 0.12 * cut, 1.1, dt); sway = damp(sway, cut === 1 ? 2.6 : 0, 0.9, dt)
    // the climb
    if (mode === 'climb') { if (begun) stairs.tick(time, u > 0.2 || best > 0 ? top7 + 14 : 5); if (steps > 3) { setGoal(`Climb up to its face: ${40 + Math.floor(steps * 0.34)} steps left`) } if (steps > 5) once('up1', () => own('Yes! Higher! Look how small they are.', 3000)); if (steps > 26) once('up2', () => neri('Wait. Are we closer? It looks the same.', 2800)); if (best > 1 && !still7) long7 += dt; if (steps > 44 || (long7 > 26 && steps > 14)) once('up3', () => { neri('It GROWS when you climb! Go DOWN!', 3400); mode = 'down'; setGoal('Go down again'); drop = u; nag = time }) }
    else if (mode === 'down') { stairs.tick(time, Math.min(Math.floor(drop), top7) + 14); if (u < drop - 5) once('dn1', () => own('Where are you going? Down there you are nobody.', 3200)); if (u > drop + 6) { drop = u; if (time - nag > 5) { nag = time; neri('Not up! The more you climb, the taller it gets!', 3000) } } if (a > STEP7.a + 1.2) { mode = 'ropes'; busy7 = 4.2; look = 'away'; lt = 8.5; sound.play('thunder'); sound.play('break'); world.shake = 1.1; after(0.6, () => neri('Look! Gold ropes! They hold it up!', 3000)); after(1.5, () => { if (cut === 0) setGoal('Cut the gold ropes: 0 of 3') }); lead7 = { x: S(0, HOLD[0][1])[0], z: S(HOLD[0][0], 0)[1], t: 2.2 } } }
    else stairs.tick(time, -99)
    // where its head is
    busy7 -= dt; const n7 = Math.min(u, 34 + stairs.scroll), stand = mode === 'climb' || mode === 'down'; if (stand) { tall = damp(tall, mode === 'climb' ? best * 0.34 : Math.max(0, n7) * 0.3, 1.6, dt); const [x, z] = S(-54, -7); aim.set(x, 20 + tall + (STEP7.h * Math.min(n7, STEP7.lim)) * 0.9, z) } else if (mode === 'ropes') { const [x, z] = S(-19.5 + cut * 1.5, sway * 1.2 + 1.2 * Math.sin(time * 0.31)); aim.set(x, 18.5 - cut * 3 + 0.5 * Math.sin(time * 0.6), z) } else if (!over) { const k = smooth(0.9, 3.1, gone7), dx = you.x - TOWER.x, dz = you.z - (TOWER.z - 24), l = Math.hypot(dx, dz) || 1; const q = 19 - 3.4 * k, s7 = 6.2 * k; aim.set(you.x - (dx / l) * q - (dz / l) * s7, 15 - 8.4 * k, you.z - (dz / l) * q + (dx / l) * s7) }
    if (!over) { const k = 1 - Math.exp(-(stand ? 1.8 : 1.25) * dt); if (!begun) beast.at.copy(aim); else beast.at.lerp(aim, k); T7.copy(gaze.at).lerp(hero.pos, stand || mode === 'last' ? 1 : 0.25); const dx = T7.x - beast.at.x, dz = T7.z - beast.at.z, d = Math.hypot(dx, dz), w = Math.atan2(dx, dz), pt = mode === 'last' ? 0.62 : Math.atan2(beast.at.y + 3.2 - T7.y, d) + 0.04; const proud = stand ? 0.95 : mode === 'ropes' ? 0.55 : 0.66 * smooth(1, 3, gone7); beast.yaw = begun ? beast.yaw + turnBy(w + proud - beast.yaw) * (1 - Math.exp(-2.2 * dt)) : w + 0.95; beast.pitch = begun ? damp(beast.pitch, clamp(pt, -0.1, 0.85), 2.2, dt) : pt; beast.roll = damp(beast.roll, cut === 1 ? -0.12 * Math.sign(sway) : 0, 1, dt) }
    beast.tick(time, dt); shell.tick(dt); if (mode !== 'ropes' || cut !== 1) gaze2.to = 0; gaze2.power = 60
    // the ropes
    hold.forEach((h, i) => { const r = ropes[i], [ha, hb] = HOLD[i], [x, z] = S(ha, hb); if (r.cut <= 0) { T7.set(-0.12, 1.5, -0.40).applyAxisAngle(UP7, HOLD[i][2]); r.a.set(x + T7.x, T7.y, z + T7.z); r.tight = damp(r.tight, 1, 2, dt) } r.b.copy(beast.ring).add(T7.set(i ? 3.6 : -3.6, -0.4, 1.2)); r.mesh.visible = r.cut < 6; r.tick(dt, time); void h }); { const r = ropes[2]; r.b.copy(beast.ring).add(T7.set(0, -3.4, 1.6)); if (mode === 'last' || over) { const k = over ? 1 : smooth(1.2, 1.9, gone7); if (r.cut <= 0) r.a.copy(r.b).lerp(hero.chest, k); r.tight = kn ? 0.55 : 1; r.mesh.visible = k > 0 && r.cut < 6; r.tick(dt, time) } }
    // the light that it calls love
    const on7 = mode === 'ropes' && busy7 < 0 && !fell && !over; gaze.r = 2.7; gaze.to = on7 ? 1 : mode === 'last' && gone7 > 2 && !over ? 0.55 : 0; if (mode === 'last') { gaze.at.x = damp(gaze.at.x, you.x, 4, dt); gaze.at.z = damp(gaze.at.z, you.z, 4, dt) } gaze.at.y = 0; gaze.power = mode === 'last' ? 24 : 75; gaze.tick(dt, beast.eye); gaze2.tick(dt, beast.eye)
    if (on7) {
      const dx = you.x - gaze.at.x, dz = you.z - gaze.at.z, d = Math.hypot(dx, dz); lt -= dt; alarm -= dt
      // the other eye: it does not look for you. It walks round the second rope, and it never stops
      const [cx2, cz2] = S(HOLD[1][0] * 0.4, HOLD[1][1] * 0.72), w2 = time * 0.78; gaze2.to = cut === 1 ? 1 : 0; gaze2.r = 2.1; gaze2.at.set(cx2 + Math.sin(w2) * 4.6, 0, cz2 + Math.cos(w2) * 4.6); const lit2 = cut === 1 && gaze2.k > 0.5 && Math.hypot(you.x - gaze2.at.x, you.z - gaze2.at.z) < gaze2.r * 0.95; if (cut === 1 && gaze2.k > 0.4) once('both', () => neri('Now it looks with BOTH eyes! One goes round and round!', 3400))
      const goTo = (x: number, z: number, v: number) => { const ax = x - gaze.at.x, az = z - gaze.at.z, l = Math.hypot(ax, az); if (l > 0.02) { const s = Math.min(l, v * dt); gaze.at.x += (ax / l) * s; gaze.at.z += (az / l) * s } }
      if (look === 'away') { const f = place.feet[(cut * 2 + hits) % place.feet.length], [x, z] = S(f.a * 0.86, f.b * 0.86); goTo(x, z, 9); if (lt < 0 || alarm > 0) { look = 'seek'; once('see', () => { neri('It is looking for you. When the light comes, KNEEL!', 3600) }) } } else goTo(you.x, you.z, alarm > 0 ? 24 : [3.4, 4.4][Math.min(1, cut)])
      const lit = look === 'seek' && d < gaze.r * 0.95; if (lit && kn) { passed += dt; if (passed > (twice === 1 ? 0.7 : 1.15)) { passed = 0; look = 'away'; if (cut === 1 && twice === 0) { twice = 1; lt = 0.9; once('twice', () => neri('Stay down! It looks two times!', 2400)) } else { twice = 0; lt = cut ? 3.3 : 4.2; once('cut7', () => neri('It looked away. Now! Cut!', 1700)); if (cut === 1) once('king', () => own('Get up! Kings do not kneel!', 2600)) } } } else if (!lit) passed = 0
      if ((lit || lit2) && !kn) { m = Math.min(1, m + dt / (statues > 1 ? 1.9 : 1.25)); if (m > 0.2) once(`lift${statues}`, () => own(['There. Everybody can see you now.', 'Beautiful. Stay like that.', 'You belong up here.'][Math.min(2, statues)], 2600)) } else m = Math.max(0, m - dt / (kn ? 0.65 : 2.4)); if (m >= 1) void statue()
      const near2 = cut === 1 && Math.hypot(you.x - gaze2.at.x, you.z - gaze2.at.z) < gaze2.r + 1.1; ui.call(!kn && (lit || lit2 || (look === 'seek' && (alarm > 0 || d < gaze.r + 1.6)) || near2) ? '{hold} Kneel!' : '', 'loud'); if (m > 0.02) ui.meter('Turning to stone', m); else ui.meter('', null)
      // cut
      const i = cut, r = ropes[i], [hx, hz] = S(HOLD[i][0], HOLD[i][1]), q = Math.hypot(you.x - hx, you.z - hz); T7.set(hx, 2.15, hz); if (q < 3.1 && !kn && lift < 0.1) { at3(T7, hp[i] === HITS[i] ? '{hit}click to cut the rope' : `{hit}${hp[i]} more`); if (input.tapped('strike') && !hero.striking) { hero.strike(); hero.yawTo = Math.atan2(hx - you.x, hz - you.z); sound.play('swing'); sound.effort('swing'); after(0.2, () => { if (r.cut > 0 || cut !== i) return; hp[i]--; hits++; r.hum = 1; r.fray.value = 1 - hp[i] / HITS[i]; impact(0.07, 0.9); world.shake = 0.8; sound.play('split'); sound.play('guard'); sparks.burst(r.a, 34, 4, 0.4, 0.5); if (hp[i] <= 0) snap(i); else { alarm = 1.6; look = 'seek'; twice = 0; once('heard', () => neri('It felt that! Kneel!', 1800)) } }) } }
      else if (look === 'away' && q > 5 && time - nag > 9 && told.has('cut7')) { nag = time; lead7 = { x: hx, z: hz, t: 1.4 } }
    } else if (mode !== 'last') { ui.call(''); m = Math.max(0, m - dt / 1.2); if (!fell) ui.meter('', null) }
    { const to = mode === 'ropes' && !fell ? 2.7 * smooth(0.10, 0.9, m) : fell ? lift : 0; if (lift < 0.02) { px = you.x; pz = you.z } lift = damp(lift, to, 7, dt); plinth.set(px, lift, pz); plinth.g.visible = lift > 0.03; if (lift > 0.05 && to > lift + 0.05 && time - rung > 0.3) { rung = time; sound.play('stone') } }
    // the last rope
    if (mode === 'last' && !over) {
      gone7 += dt; m = 0; if (gone7 > 1.9 && gone7 < 3.4) { const k = 1 - Math.exp(-1.9 * dt), was = [rest.a, rest.b]; rest.a += (3.6 - rest.a) * k; rest.b += (rest.b * 0.16 - rest.b) * k; you.z += rest.a - was[0]; you.x += rest.b - was[1]; hero.pos.x = you.x; hero.pos.z = you.z; hero.vel.set((rest.b - was[1]) / Math.max(dt, 1e-3), 0, (rest.a - was[0]) / Math.max(dt, 1e-3)); if (Math.random() < dt * 30) dust.burst(new V(you.x, 0.1, you.z), 1, 0.8, 0.2, 0.4) } if (gone7 > 1.3) once('l0', () => { sound.play('swing'); sound.play('guard'); sting('hook', 0.6, 0.55); world.shake = 0.7; sound.effort('hurt') }); if (gone7 > 2.2) once('l1', () => neri('The last rope. It is tied to YOU!', 3000)); if (gone7 > 5.4) once('l2', () => own('You did nothing wrong. SHE opened the door.', 3400)); if (gone7 > 9) once('l3', () => { setGoal('Kneel down, and say sorry to Neri'); lead7 = null })
      const ok = gone7 > 7; if (ok) { if (kn) { sorry = Math.min(1, sorry + dt / 8.2); const W: [number, () => void][] = [[0.06, () => void ui.say('Neri.', 1100, 'You')], [0.22, () => own('Stop. Get up.', 1400)], [0.40, () => void ui.say('I said five minutes.', 1800, 'You')], [0.62, () => own('Do NOT say it! She will laugh at you!', 1600)], [0.82, () => void ui.say('I was wrong. I am sorry.', 2600, 'You')]]; while (word < W.length && sorry >= W[word][0]) W[word++][1](); if (sorry >= 1) won = true } else { if (sorry > 0.03 && time - nag > 4 && !won) { nag = time; own('Good. Stand tall. You are never wrong.', 2600) } sorry = Math.max(0, sorry - dt * 0.3); word = [0.06, 0.22, 0.40, 0.62, 0.82].filter((q) => q <= sorry).length } }
      ui.call(!ok ? '' : kn ? 'Keep holding {hold}' : 'Hold {hold} Kneel', kn ? 'soft' : 'loud'); if (ok) ui.meter('Say sorry', sorry); else ui.meter('', null); world.shake = Math.max(world.shake, 0.10 + 0.25 * sorry)
    }
    stone(fell ? 1 : mode === 'last' && !over ? 0.55 * smooth(1.6, 4, gone7) * (1 - smooth(0.1, 0.95, sorry)) : over ? 0 : 0.85 * smooth(0.05, 0.9, m))
    // the eye: close behind on the steps, low and far on the court
    const near = mode === 'last' && !over, up8 = stand && mode === 'climb' ? clamp((beast.at.y + 5 - hero.pos.y - 2) / Math.max(12, Math.hypot(beast.at.x - you.x, beast.at.z - you.z)), 0, 1.1) : 0; watch = near ? () => ({ x: beast.at.x, z: beast.at.z, slack: 0.1 }) : null; const D = stand ? [6.6, 1.8 - 0.5 * up8, 2.0 + 3.9 * up8] : near ? [6.4, 0.75, 3.4] : [6.9, 3.2, 2.5]; cam.dist = damp(cam.dist, D[0], 1.8, dt); cam.high = damp(cam.high, D[1] - (kn ? 0.7 : 0), 2.4, dt); cam.aim = damp(cam.aim, D[2], 1.8, dt)
  }
  const fall = async () => {
    over = true; awake7.delete('Pride'); setGoal(''); ui.call(''); ui.meter('', null); you.locked = true; watch = null; solemn = true; ui.hush(); hush(2.4); you.speed = 1; const r = ropes[2], run = tick, a0 = you.z - TOWER.z, b0 = you.x - TOWER.x, p0 = beast.at.clone(), [ex, ez] = S(Math.min(12.5, a0 + 7.5), clamp(b0 + (b0 > 0 ? -5.5 : 5.5), -9, 9)); r.cut = 0.001; sound.play('split'); sparks.burst(hero.chest, 60, 4, 0.4, 0.6); let e = 0, broke = false, splash = 0, out = false, lookAt7 = true
    shot([ex, 1.7, ez], [p0.x, p0.y, p0.z], 0, undefined, undefined, 3.2); cam.shot!.l = new V().copy(p0); after(0.9, () => neri('I know. Thank you for saying it.', 3000)); fovTo = 10; fovK = 1.4
    tick = (dt) => { run(dt); e += dt; const up = smooth(1.2, 3.6, e), tip = smooth(3.9, 6.2, e), k = tip * tip; burn7.value = 0.24 + 1.9 * smooth(1.6, 4.4, e) + (broke ? 1.2 * Math.exp(-(e - splash)) : 0); beast.eyes = 1.4 * (1 - smooth(3.4, 4.6, e)) + 0.02
      if (!broke) { const [bx, bz] = S(-21, 0), [cx, cz] = S(-52, 9); beast.at.lerpVectors(p0, aim.set(bx, 26, bz), up); if (tip > 0) { beast.at.lerp(aim.set(cx, 2, cz), k); beast.at.y += 9 * Math.sin(Math.PI * tip) } beast.pitch = damp(beast.pitch, up < 1 ? -0.15 : -0.35 - 0.9 * tip, 2, dt); beast.roll = 0.10 * Math.sin(e * 5) * up * (1 - tip) + 0.9 * k; if (e > 1.4 && e < 4 && Math.random() < dt * 7) { const [x, z] = S(rand(-14, -6), rand(-8, 8)); bits.burst(new V(x, 12, z), 8, 0.35, 4); sound.play('crack', Math.floor(rand(0, 4))) } world.shake = Math.max(world.shake, 0.3 * up)
        if (k > 0.62) { broke = true; splash = e; const v = new V(0, 1.5, -5); beast.head.updateMatrixWorld(true); shell.go(beast.head, v); beast.lose(); beast.onland = () => { sound.play('bell'); sound.play('plate'); sound.play('stone'); world.shake = 1.3; impact(0.06, 0.8); const [x, z] = S(-8.6, -1.6); dust.burst(new V(x, 0.3, z), 60, 5, 1); after(0.5, () => sound.play('plate')); after(0.9, () => sound.play('coin', 2)); after(1.25, () => sound.play('coin', 4)); after(1.5, () => sound.play('coin', 6)) }; world.shake = 2; impact(0.12, 1.3); sound.play('thunder'); sound.play('break'); sound.play('stone'); sound.play('plate'); ui.flash('warm'); for (let i = 0; i < 5; i++) dust.burst(beast.at.clone().add(new V(rand(-6, 6), rand(-4, 4), rand(-6, 6))), 40, 9, 1.8) } }
      else { const q = e - splash; beast.at.y -= (4 + 9 * q) * dt; beast.at.z -= 5 * dt; beast.base.y -= 6 * dt; const w = Math.max(0, q - 1.4), h7 = sea.u.hole7.value; h7.set(beast.at.x, beast.at.z + 6, 9 + 15 * w, 15 * Math.exp(-w * 0.34) * smooth(0, 0.7, w)); low7.u.hole7.value.copy(h7); if (q > 1.6 && !out) { out = true; sound.play('puff'); sound.play('fade') } }
      cam.shot && lookAt7 && cam.shot.l.lerp(aim.copy(broke ? beast.collar.position : beast.at).setY(Math.max(broke ? 2.5 : 4, (broke ? beast.collar.position.y : beast.at.y) - (broke ? 0 : 5))), 1 - Math.exp(-4.5 * dt)) }
    await until(() => broke, 12); fovTo = 4; await secs(4.6)
    // the piece of the sun comes up out of the clouds, and the first morning colour with it
    const orb = new THREE.Group(), fire = flame(1.5, 12, '#ffc36a'), lit = new THREE.PointLight('#ffcf8a', 160, 90, 1.4), [ox, oz] = S(-56, 6), way = new THREE.CatmullRomCurve3([new V(ox, -8, oz), new V(ox - 2, 5, oz + 4), new V(ox - 10, 17, oz - 24), new V(ox - 60, 30, oz - 190), new V(ox - 240, 44, oz - 620)]); const ball = ember('#ffa24a'); orb.add(fire, lit, ball); orb.position.set(ox, -8, oz); scene.add(orb); const t0 = world.time, run2 = tick; tick = (dt) => { run2(dt); const q = clamp((world.time - t0) / 5.4), k = q * (0.4 + 0.6 * q); way.getPoint(k, orb.position); const d = orb.position.distanceTo(world.cam.position); fire.scale.setScalar(3 + d * 0.17 * (1 - 0.5 * q)); ball.scale.setScalar(3 + d * 0.075); lit.intensity = 200 * (1 - q); if (Math.random() < dt * 40) sparks.burst(orb.position, 1, 0.6, 0.1, 0.8); if (cam.shot && lookAt7) cam.shot.l.lerp(aim.set(orb.position.x, Math.max(orb.position.y, 6), orb.position.z), 1 - Math.exp(-2 * dt)) }
    sound.play('light'); sting('hook', 0.6, 1.1); await secs(1.5); hero.yawTo = Math.PI - 0.1; { const p = hero.pos; shot([p.x + 2.3, 1.9, p.z + 5.2], [p.x - 1.5, 3.6, p.z - 12], 7, [p.x + 1.7, 2.3, p.z + 6.6], [p.x - 1.2, 4.0, p.z - 12], 5); camera(0, true); lookAt7 = false } await secs(1.3); hour(); await secs(3.2); neri('You said it. That was braver than the sword.', 3600); await secs(3.9)
    // and down again, through the cloud
    let t = 0, low = false; const [gx, gz] = [-92, -84], run3 = tick; tick = (dt) => { run3(dt); t += dt; if (!low) { between(world, HIGH, DAWN7, 1); cloudy(smooth(0, 1.5, t)) } else { H.hour(4, 1); cloudy(1 - smooth(0, 1.9, t)) } }; sound.play('fade'); await until(() => t > 1.6, 4); above(H, false); orb.removeFromParent(); ropes[2].mesh.visible = false; low = true; t = 0; warp(gx, gz, -1.3); fovTo = 0; tick = run3; const run4 = run; tick = (dt) => { run4(dt); t += dt; H.hour(4, 1); cloudy(1 - smooth(0, 1.9, t)) }; shot([gx + 5.2, groundY(gx, gz) + 1.9, gz - 1.8], [gx, groundY(gx, gz) + 1.5, gz], 0, undefined, undefined, 5); camera(0, true); await secs(2.4); tick = run4; H.hour(4, 1); stone(0); await smell(H); cam.shot = null; solemn = false; you.locked = false; Object.assign(cam, EYE)
  }
  prideTo = (to) => { if (to === 'ropes') { mode = 'ropes'; busy7 = 0.5; lt = 1 } else if (to === 'last') { ropes[0].cut = ropes[1].cut = 7; cut = 2; mode = 'last'; gone7 = 0; rest.a = you.z - TOWER.z; rest.b = you.x - TOWER.x } }
  prideAt = () => `${mode} ${best.toFixed(0)} u ${u.toFixed(1)} me ${(you.z - TOWER.z).toFixed(1)},${(you.x - TOWER.x).toFixed(1)} gaze ${look} ${(gaze.at.z - TOWER.z).toFixed(1)},${(gaze.at.x - TOWER.x).toFixed(1)} m ${m.toFixed(2)} cut ${cut} hp ${hp.join('/')} kn ${kneel7 ? 1 : 0} sorry ${sorry.toFixed(2)} statues ${statues} hits ${hits}`
  return { name: 'Pride', tick: go, won: () => won, fall, done: false }
}
/** Envy: a black lake. Your bait is on its line: you, one beat late. Whoever only watches the other one walks into the water. */
async function envy7(H: Home, hour: () => void): Promise<Beast> {
  const { x: cx, z: cz, R, y: Y, ux, uz } = LAKE, S = spot, ab = (x: number, z: number): [number, number] => [(x - cx) * ux + (z - cz) * uz, (x - cx) * uz - (z - cz) * ux], ice = new Ice(world.film.useAO), far7 = H.far.find((f) => f.name === 'Envy')!; world.scene.add(ice.g); ice7 = ice
  const [bx, bz] = S(-R - 6, 0), beast = new Angler(new V(bx, Y - 5, bz)); beast.g.visible = false; beast.at.set(bx, Y - 24, bz); world.scene.add(beast.g)
  // the other one: black glass, with your cloak, then your sword, then your lamp
  const dbl = await new Figure({ who: 'you', cloak: '#0a1216', lamp: 'lit', sword: true, armour: true }).build(); dbl.add(world.scene); glass(dbl.root); glass(dbl.world); dbl.lamp = 0; dbl.root.visible = dbl.world.visible = false; if (dbl.blade) dbl.blade.visible = false; if (dbl.lantern) dbl.lantern.visible = false
  for (const o of [hero.root, hero.world, dbl.root, dbl.world, beast.g, world.sky.mesh, H.sun.m, ...H.far.map((f) => f.m)]) mirrored(o); world.scene.traverse((o) => { if ((o as THREE.Light).isLight || o.userData.sky) o.layers.enable(MIRROR) })
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color('#58ffd8').multiplyScalar(1.3), transparent: true, opacity: 0, depthWrite: false })); ring.position.y = Y + 0.05; ring.renderOrder = 2; ring.userData.moves = true; world.scene.add(ring)
  type Thin = { i: number; a: number; b: number; r: number; his: boolean; k: number; /** thick ice: his weight is not enough, he has to hit it */ hard?: boolean; /** where it has bitten: it freezes over again, this many seconds later */ heal?: number }
  const thin: Thin[] = []; let slot = 0; const lay7 = (a: number, b: number, r: number, his: boolean, k = 0) => { const i = slot++ % Ice.N, old = thin.findIndex((q) => q.i === i); if (old >= 0) thin.splice(old, 1); const q: Thin = { i, a, b, r, his, k }; thin.push(q); const [x, z] = S(a, b); ice.thin[i].set(x, z, r, k); return q }
  const ROUND = [{ his: [[-10, 7.5, 3.6]], mine: [] as number[][] }, { his: [[-13, -8, 3.3]], mine: [[13.5, -1.2, 2.5], [6.3, -8.8, 2.3]] }, { his: [[-12, 3, 3.3]], mine: [[8.6, 8.6, 2.4], [17, 3.4, 2.4], [8.2, -4, 2.3]] }, { his: [[-20.5, -7.5, 4.4], [-22, 1.5, 4.8], [-20, 10, 4.4]], mine: [] as number[][] }], LAST = 3
  let mode: 'sleep' | 'rise' | 'play' | 'pull' | 'back' | 'gone' = 'sleep', t = 0, round = 0, over = false, won = false, seen = false, close7 = false, fell = false, life = 1, bite: 'idle' | 'wind' | 'strike' | 'rest' | 'lift' = 'idle', bt = 0, next = 7, tx = 0, tz = 0, slide = 0, sx = 0, sz = 0, da = -8, db = 0, still7 = 0, creak = 0, last9 = 0, asked = 0, plunges = 0, hits = 0, rowdy = 0
  const trail: { t: number; a: number; b: number; fa: number; fb: number }[] = [], told = new Set<string>(), once = (k: string, f: () => void) => { if (!told.has(k)) { told.add(k); f() } }, from = new V(), aim = new V(), hang = new V(), LATE = 0.55, to = (m: typeof mode, s: number) => { mode = m; t = s; from.copy(beast.at) }
  const old = bound; bound = (x, z, ox, oz) => { const d = Math.hypot(x - cx, z - cz); if (mode === 'sleep' || mode === 'gone' || over || Math.hypot(ox - cx, oz - cz) > R + 1) return old ? old(x, z, ox, oz) : [x, z]; let [a, b] = ab(x, z); if (d > R - 0.8) { a *= (R - 0.8) / d; b *= (R - 0.8) / d } a = Math.max(a, 1.5); return S(a, b) }
  const post7 = { x: 0, z: 0, r: 3.4, on: () => bite === 'rest' }; posts.push(post7)
  const show = () => { dbl.root.visible = dbl.world.visible = true; if (dbl.blade) dbl.blade.visible = round >= 1; if (dbl.lantern) dbl.lantern.visible = round >= LAST; dbl.lamp = round >= LAST ? 1 : 0; hero.lamp = round >= LAST ? 0 : 1; hero.lantern!.visible = round < LAST }
  const lay9 = () => { for (const [a, b, r] of ROUND[round].his) lay7(a, b, r, true).hard = round === 2; for (const [a, b, r] of ROUND[round].mine) lay7(a, b, r, false) }
  /** The ice under you is gone. */
  const plunge = async (q: Thin | null) => { fell = true; you.locked = true; plunges++; if (q) { q.k = 2; const [x, z] = S(q.a, q.b); ice.burst(x, z, q.r, 24) } sound.play('break'); sound.play('fade'); sound.effort('hurt'); hero.play('fall', { from: 0.05, to: 0.5, speed: 0.6, hold: true, fade: 0.1 }); drop7 = 0.001; await secs(0.7); await ui.fade(true, 320, false); drop7 = 0; hero.release(0.01); const [x, z] = S(11, 2); warp(x, z); orbit.yaw = cam.yaw = Math.atan2(ux, uz); camera(0, true); if (q) { q.k = 0.1 } for (const o of thin) if (o.heal !== undefined) { o.r = 0; o.k = 1.6; ice.thin[o.i].z = 0 } life = 1; bite = 'idle'; next = 5; trail.length = 0; await secs(0.6); void ui.fade(false, 700); neri(q ? (plunges === 1 ? 'You looked at him, not at your own feet!' : 'White ice is thin! Look at your own side too!') : 'Get up! It bites where you stand. Keep moving!', 3400); you.locked = false; fell = false }
  let drop7 = 0
  /** He goes through, and pulls the line. */
  const through7 = (q: Thin) => { q.k = 2; const [x, z] = S(q.a, q.b); ice.burst(x, z, q.r, 34); sound.play('break'); sound.play('thunder'); sound.play('crack'); world.shake = 1.1; impact(0.08, 0.8); dust.burst(new V(x, Y + 0.3, z), 50, 4, 0.9); dbl.play('fall', { from: 0.05, to: 0.5, speed: 0.7, hold: true, fade: 0.1 }); bite = 'idle'; if (round >= LAST) { won = true; to('gone', 9); return } to('pull', 3.8); setGoal('') }
  const go = (dt: number) => {
    const d = Math.hypot(you.x - cx, you.z - cz), [pa, pb] = ab(you.x, you.z); if (d < 150) ice.tick(dt, world.time); ice.g.visible = d < 190; onIce = d < R + 0.5
    ice.u.lamp.value.copy(hero.lantern!.position); ice.u.lampI.value = hero.lamp; beast.look.value.copy(world.cam.position); ice.u.lure.value.copy(beast.bait).setY(Y + 1.1); ice.u.lureI.value = beast.g.visible ? beast.heat : 0; const hi = world.film.useAO || world.quality !== 'low'; if (hi !== mirror7) { mirror7 = hi; ice.mirror(hi) }
    for (const q of thin) ice.thin[q.i].w = q.k; if (drop7 > 0) { drop7 += dt; hero.pos.y = Y - 7 * drop7 * drop7; hero.floor = hero.ground = hero.pos.y } if (over) { beast.tick(dt, world.time); return }
    if (d < 95 && !seen) { seen = true; far7.to = 0; far7.speed = 1.4; far7.lit = 0; sound.play('rise') } else if (d > 140 && seen && mode === 'sleep') { seen = false; far7.to = far7.lit = 1 }
    you.slip = d < R + 1 && !over ? 1 : 0; if (d > 150) return
    if (mode === 'sleep') { if (d < R - 5 && !riding && far7.up < 0.1) { beast.g.visible = true; { const [x, z] = S(-9, 0); dbl.pos.set(x, Y, z); beast.bait.set(x, Y - 1, z) } to('rise', 3.2); sound.play('thunder'); sting('hook', 0.6, 0.7); world.shake = 0.8; music({ unlit: 0.5 }, { fade: 2 }); lay9(); neri('Something is under the ice.', 2400) } else return }
    const near7 = d < R + 4; if (near7 !== close7) { close7 = near7; watch = near7 ? () => { if (mode === 'pull' || mode === 'rise') return { x: beast.at.x, z: beast.at.z, slack: 0.5 }; if (mode !== 'play' || round === LAST) return null; const [x, z] = S(da, db); return { x, z, slack: 0.55 } } : null; if (!near7) ui.meter('', null) } cam.dist = damp(cam.dist, near7 ? 7.6 : EYE.dist, 1.8, dt); cam.high = damp(cam.high, near7 ? 4.3 : EYE.high, 1.8, dt); cam.aim = damp(cam.aim, near7 ? 1.3 : EYE.aim, 1.8, dt)
    t -= dt; const [hx7, hz7] = S(da - 7.5, db * 0.8), home = aim.set(hx7, Y + 11.5 + Math.sin(world.time * 0.8) * 0.5, hz7); let open = 0.25, pitch = 0.42, face = Math.atan2(you.x - beast.at.x, you.z - beast.at.z)
    if (mode === 'rise') { const q = smooth(0, 1, 1 - t / 3.2); beast.at.lerpVectors(from, home, q); open = q > 0.7 ? 1 : 0.2; pitch = -0.2 + 0.6 * q; world.shake = Math.max(world.shake, 0.35); if (q > 0.35) once('hole', () => { const [x, z] = S(-R + 1, 0); ice.burst(x, z, 4, 40); sound.play('break') }); if (t <= 0) { to('play', 0); da = -Math.max(5, pa); db = pb; trail.length = 0; show(); neri('It is wearing your cloak!', 2600); setGoal('It copies you. Walk it onto the white ice'); after(4.2, () => { if (round === 0) neri('Look! It does what you do!', 2600) }); after(12, () => { if (round === 0 && mode === 'play') neri('The white ice is thin. Make him walk there!', 3400) }) } }
    if (mode === 'back') { const q = smooth(0, 1, 1 - t / 1.8); beast.at.lerpVectors(from, home, q); open = 0.7 * (1 - q); if (t <= 0) { to('play', 0); show(); if (round === 1) { neri('Now he has your sword too!', 2600); setGoal('Again. But look at your own feet too') } else if (round === 2) { neri('That ice is thick. Make him HIT it!', 3000); setGoal('Walk him onto the white ice, then swing your sword') } else { setGoal(''); neri('He has my light! I can not see!', 2800); asked = 0; last9 = 0 } } }
    // the double: your mirror image, one beat late, and it always finishes the step
    if (mode === 'play') {
      trail.push({ t: world.time, a: pa, b: pb, fa: Math.sin(hero.yaw) * ux + Math.cos(hero.yaw) * uz, fb: Math.sin(hero.yaw) * uz - Math.cos(hero.yaw) * ux }); while (trail.length > 2 && trail[1].t < world.time - LATE) trail.shift(); const q = trail[0], p = trail[Math.min(trail.length - 1, 4)], h = Math.max(0.016, p.t - q.t), va = trail.length > 5 ? (p.a - q.a) / h : 0, vb = trail.length > 5 ? (p.b - q.b) / h : 0; let wa = -(q.a + va * 0.32), wb = q.b + vb * 0.32; const l = Math.hypot(wa, wb); if (l > R - 1) { wa *= (R - 1) / l; wb *= (R - 1) / l } wa = Math.min(wa, -1.5)
      const na = damp(da, wa, 9, dt), nb = damp(db, wb, 9, dt), [x, z] = S(na, nb); dbl.vel.set((x - dbl.pos.x) / Math.max(dt, 1e-3), 0, (z - dbl.pos.z) / Math.max(dt, 1e-3)); if (dbl.vel.length() > 14) dbl.vel.set(0, 0, 0); da = na; db = nb; dbl.pos.set(x, Y, z); dbl.floor = dbl.ground = Y; dbl.yawTo = Math.atan2(-q.fa * ux + q.fb * uz, -q.fa * uz - q.fb * ux); if (hero.striking && rowdy <= 0) { rowdy = 0.9; after(LATE, () => { if (mode !== 'play' || !dbl.blade || round < 1) return; dbl.strike(); after(0.2, () => { const o = thin.find((q) => q.his && q.k < 1.5 && Math.hypot(da - q.a, db - q.b) < q.r); if (mode !== 'play' || !o?.hard) return; o.k = Math.min(1, o.k + 0.5); sound.play('stone'); sound.play('crack', 1); world.shake = 0.7; const [x, z] = S(o.a, o.b); ice.burst(x, z, 1.4, 10); if (o.k >= 1) through7(o); else once('more9', () => neri('Yes! Again!', 1600)) }) }) } rowdy -= dt
      // white ice, his and yours
      creak -= dt; for (const o of thin) { if (o.heal !== undefined && (o.heal -= dt) < 0 && o.k < 1.5) { o.r = Math.max(0, o.r - dt * 1.4); ice.thin[o.i].z = o.r; if (o.r < 0.6) { o.r = 0; ice.thin[o.i].z = 0; o.k = 1.6; continue } } if (o.k >= 1.5 || o.hard) continue; const [a, b] = o.his ? [da, db] : [pa, pb], on = Math.hypot(a - o.a, b - o.b) < o.r * (o.his ? 0.86 : 0.8) && (o.his || (you.y < 0.05 && !you.locked)); if (on) { o.k = Math.min(1, o.k + dt / (o.his ? 0.6 : 0.95)); if (creak < 0) { creak = 0.24; sound.play('crack', Math.floor(rand(0, 4))); world.shake = Math.max(world.shake, 0.25) } if (!o.his) once('mine', () => neri('Stop! The ice under YOU is cracking!', 2200)); if (o.k >= 1) { if (o.his) { through7(o); break } else { void plunge(o); break } } } else o.k = damp(o.k, 0.06, 0.5, dt) }
    }
    // it bites where you stand and stare
    still7 = Math.hypot(you.vx, you.vz) < 0.7 ? still7 + dt : 0; if (mode === 'play' && round >= 1 && !fell && !you.locked) { ui.meter('Your strength', life); next -= dt * (1 + 0.5 * Math.min(2, still7)); if (bite === 'idle' && next <= 0) { bite = 'wind'; bt = hits === 0 ? 1.7 : 1.35; sound.play('warn'); once('bite', () => neri('It is going to bite! Move!', 2200)) } } else if (mode !== 'play') { ui.meter('', null); if (bite !== 'idle') bite = 'idle' }
    bt -= dt; const R_ = ring.material as THREE.MeshBasicMaterial; let op = 0
    if (bite === 'wind') { open = 1; if (bt > 0.5) { tx = you.x; tz = you.z } op = 0.9; ring.position.x = tx; ring.position.z = tz; ring.scale.setScalar(2.7 * (1 + 0.35 * clamp(bt / 1.4))); beast.at.lerp(home.set(tx + (hx7 - tx) * 0.45, Y + 14, tz + (hz7 - tz) * 0.45), 1 - Math.exp(-4 * dt)); face = Math.atan2(tx - beast.at.x, tz - beast.at.z); pitch = 0.75; if (bt <= 0) { bite = 'strike'; bt = 0.26; from.copy(beast.at); sound.play('swing') } }
    else if (bite === 'strike') { const k = clamp(1 - bt / 0.26), w = beast.yaw; op = 0.9; open = 1; face = w; pitch = 0.95; beast.at.lerpVectors(from, home.set(tx - Math.sin(w) * 3.4, Y + 4.4, tz - Math.cos(w) * 3.4), k * k); if (bt <= 0) { bite = 'rest'; bt = 1.5; world.shake = 1.2; sound.play('stone'); sound.play('break'); ice.burst(tx, tz, 2, 16); post7.x = beast.at.x; post7.z = beast.at.z; const [a, b] = ab(tx, tz); if (a > 2) lay7(a, b, 1.9, false, 0.4).heal = 4.5; if (Math.hypot(you.x - tx, you.z - tz) < 2.7 && !you.locked) { hits++; life -= 0.34; const dx = you.x - tx, dz = you.z - tz, l = Math.hypot(dx, dz) || 1; sx = l < 0.4 ? ux : dx / l; sz = l < 0.4 ? uz : dz / l; slide = 0.6; you.stun = 0.9; hero.play('hit', { speed: 1.2, fade: 0.05 }); sound.play('hurt'); sound.effort('hurt'); ui.flash('hurt'); if (life <= 0.01) void plunge(null) } } }
    else if (bite === 'rest') { open = 0.12; face = beast.yaw; pitch = 0.95; if (bt <= 0) { bite = 'lift'; bt = 0.9 } } else if (bite === 'lift') { if (bt <= 0) { bite = 'idle'; next = round === LAST ? 7 : 5.2 } }
    R_.opacity = damp(R_.opacity, op, 12, dt); if (slide > 0) { slide -= dt; const q = 11 * Math.min(1, slide / 0.4); you.vx = sx * q; you.vz = sz * q }
    // he hangs in the water, it pulls, and it hits the ice with its chin
    if (mode === 'pull') { const e = 3.8 - t, q = thin.find((o) => o.his && o.k >= 2 && Math.hypot(o.a - da, o.b - db) < 6), [x, z] = q ? S(q.a, q.b) : [dbl.pos.x, dbl.pos.z]; dbl.pos.x = damp(dbl.pos.x, x, 4, dt); dbl.pos.z = damp(dbl.pos.z, z, 4, dt); dbl.pos.y = dbl.floor = dbl.ground = Y - Math.min(6, 5 * e * e); if (e > 1.2) dbl.root.visible = dbl.world.visible = false
      if (e < 1.5) { const k = smooth(0.25, 0.75, e); beast.at.lerpVectors(from, home.set(x - ux * 4.5, Y + 3.9, z - uz * 4.5), k * k); pitch = 0.4 + 0.5 * k; open = 0.6; face = Math.atan2(ux, uz); if (k > 0.98) once(`chin${round}`, () => { world.shake = 1.6; sound.play('stone'); sound.play('thunder'); ice.burst(x, z, 4, 30); dust.burst(new V(x, Y + 0.4, z), 60, 5, 1.1); hush(1.2) }) } else { pitch = 0.9; open = 0.1; face = Math.atan2(ux, uz); if (e > 2.2) once(`ha${round}`, () => neri(['Ha! He finished your step!', 'Yes! And you kept your feet dry!', 'He broke it himself! Ha!'][round], 2400)) }
      if (t <= 0) { round++; for (const o of thin) if (!o.his && o.k < 1.5) o.r = 0.05; lay9(); for (const o of thin) ice.thin[o.i].z = o.r; da = -9; db = 0; trail.length = 0; life = 1; next = 6; to('back', 1.8); sound.play('rise') } }
    else if (bite === 'idle' || bite === 'lift') { if (mode === 'play') beast.at.lerp(home, 1 - Math.exp(-(bite === 'lift' ? 2.6 : 2.2) * dt)) }
    // the last one: he has everything of yours. Look away, and walk where you want to go
    if (mode === 'play' && round === LAST && !fell) { last9 += dt; if (asked === 0 && last9 > 3) { asked = 1; ui.call('{hit} <b>TAKE IT BACK!</b>', 'loud'); void ui.say('That is yours! Look at him!', 2200, MINE); after(2.4, () => { if (asked === 1) neri('Do not listen! That is not me talking!', 2600) }) } else if (asked === 1 && last9 > 8) { asked = 2; ui.call(''); neri('Do not look at him. Where do YOU want to go?', 3400) } else if (asked === 2 && last9 > 14) { asked = 3; void ui.say('Look at him. Look how well he does it.', 3000, MINE) } else if (asked === 3 && last9 > 19) { asked = 4; neri('Turn around! Walk home! He has to do it too!', 3600); setGoal('Turn around and walk home') } else if (asked === 4 && last9 > 34) { asked = 3; last9 = 14 } if (hero.striking && asked > 0) once('mirror', () => neri('You can not hit a mirror!', 2200)) }
    if (mode === 'gone') { dbl.pos.y = dbl.floor = dbl.ground = Y - Math.min(6, 5 * (9 - t) ** 2); if (9 - t > 1.2) dbl.root.visible = dbl.world.visible = false }
    beast.open = damp(beast.open, open, bite === 'strike' ? 24 : 6, dt); beast.pitch = damp(beast.pitch, pitch, bite === 'strike' ? 16 : 5, dt); beast.yaw += turnBy(face - beast.yaw) * (1 - Math.exp(-4 * dt)); hang.set(0, 1.42, 0).applyAxisAngle(new V(0, 1, 0), dbl.yaw).add(dbl.pos); beast.bait.lerp(hang, 1 - Math.exp(-14 * dt)); beast.tight = damp(beast.tight, mode === 'pull' || mode === 'gone' ? 1 : 0.15, 5, dt); beast.tick(dt, world.time); if (dbl.root.visible) dbl.update(dt, world.time, wind)
  }
  envyAt = () => `${mode} ${round} ${t.toFixed(2)} me ${ab(you.x, you.z).map((q) => q.toFixed(1)).join(',')} he ${da.toFixed(1)},${db.toFixed(1)} bite ${bite} ${bt.toFixed(2)} ring ${ab(tx, tz).map((q) => q.toFixed(1)).join(',')} life ${life.toFixed(2)} plunges ${plunges} hits ${hits} asked ${asked} thin ${thin.map((q) => `${q.his ? 'h' : 'm'}:${q.a.toFixed(1)}:${q.b.toFixed(1)}:${q.r.toFixed(1)}:${q.k.toFixed(2)}`).join('|')}`
  const fall = async () => {
    over = true; awake7.delete('Envy'); setGoal(''); ui.call(''); ui.meter('', null); you.locked = true; watch = null; solemn = true; ui.hush(); hush(2); hero.yawTo = Math.atan2(-ux, -uz); const q = thin.find((o) => o.his && o.k >= 2 && o.a < -16) ?? { a: -22, b: 1.5 }, [hx7, hz7] = S(q.a, q.b), a0 = beast.at.clone(), p0 = beast.pitch, [ex, ez] = S(2.5, q.b + 13), eye: [number, number, number] = [ex, Y + 3.4, ez]; let e = 0, crash = false, home7 = false; const run = tick
    shot(eye, [hx7, Y + 5, hz7], 0, undefined, undefined, 4); camera(0, true); cam.shot!.l = new V(hx7, Y + 5, hz7)
    tick = (dt) => { run(dt); e += dt; const k = smooth(0.5, 1.15, e), s = smooth(1.3, 4.6, e); beast.tight = 1; beast.heat = 1 - 0.75 * smooth(2.4, 5, e); beast.open = damp(beast.open, k < 0.9 ? 1 : 0.15, 8, dt); beast.pitch = p0 + (1.15 - p0) * k; beast.at.lerpVectors(a0, aim.set(hx7 - ux * 3, Y + 2.8, hz7 - uz * 3), k * k); beast.at.y -= 15 * s; beast.at.x += ux * 5 * s; beast.at.z += uz * 5 * s; beast.bait.set(hx7, Y - 3 - 12 * s, hz7); cam.shot && (cam.shot.l.y = damp(cam.shot.l.y, Y + 5 - 4 * k, 5, dt))
      if (k > 0.97 && !crash) { crash = true; world.shake = 2; impact(0.12, 1.2); sound.play('thunder'); sound.play('break'); sound.play('stone'); for (const o of thin) if (o.his) { o.k = 2; const [x, z] = S(o.a, o.b); ice.thin[o.i].w = 2; ice.burst(x, z, o.r * 1.2, 26) } lay7(-20, 1, 8.5, true, 2); ice.thin[(slot - 1) % Ice.N].w = 2; dust.burst(new V(hx7, Y + 0.6, hz7), 90, 7, 1.6) }
      // it goes under you, once, and its light goes out
      const g = smooth(4.2, 8.6, e), D7 = ice.u.deep7.value; if (g > 0) { const [x, z] = S(-18 + 40 * g, 1 + 5 * Math.sin(g * 3)); D7.set(x, z, 5.5, 1.5 * Math.sin(Math.PI * Math.min(1, g * 1.02))) } if (s >= 1) beast.g.visible = false
      if (e > 2.6 && !home7) { home7 = true; for (let i = 0; i < 26; i++) sparks.burst(new V(hx7, Y + 0.6, hz7).lerp(hero.lantern!.position, i / 25).add(new V(0, 3 * Math.sin((i / 25) * Math.PI), 0)), 3, 0.5, 0.2, 0.7); sound.play('light'); after(0.5, () => { hero.lantern!.visible = true }) } if (home7) hero.lamp = damp(hero.lamp, 1, 2, dt) }
    await secs(4.3); shot([you.x + ux * 5.4 + uz * 2.2, Y + 2.6, you.z + uz * 5.4 - ux * 2.2], [you.x - ux * 5, Y - 0.4, you.z - uz * 5], 5, undefined, undefined, 5); camera(0, true); after(1.3, () => neri('Do not move.', 1800)); await secs(4.5); const p = new V(hx7, Y + 0.6, hz7); await sunUp(H, [p, p.clone().add(new V(0, 6, 0)), p.clone().add(new V(ux * 12, 20, uz * 12))], [you.x + ux * 6 + uz * 3, Y + 1.7, you.z + uz * 6 - ux * 3], hour); neri('You looked where YOU were going. Finally.', 3600); await secs(3.4); tick = run; you.slip = 0; hero.lamp = 1; hero.lantern!.visible = true; if (awake7.has('Pride')) { ui.hush(); await lifted(H); return } await tease(H); cam.shot = null; solemn = false; you.locked = false; cam.dist = EYE.dist; cam.high = EYE.high; cam.aim = EYE.aim
  }
  return { name: 'Envy', tick: go, won: () => won && t < 8.2, fall, done: false }
}
let onIce = false, mirror7 = true, ice7: Ice | null = null, envyAt = () => ''
const COAL = '#3a302b'
async function wrath7(H: Home, hour: () => void): Promise<Beast> {
  await loadWrath()
  const { x: cx, z: cz, R, ux, uz } = FIELD, S = (a: number, b: number): [number, number] => [cx + ux * a + uz * b, cz + uz * a - ux * b], [bx, bz] = S(-R - 1, 0), far7 = H.far.find((f) => f.name === 'Wrath')!, pride7 = H.far.find((f) => f.name === 'Pride')!, field7 = field(); world.scene.add(field7)
  type Head7 = { h: Helm; m: 'under' | 'rise' | 'idle' | 'aim' | 'lunge' | 'back' | 'stun' | 'dead' | 'face'; t: number; burn: number; need: number; from: THREE.Vector3; to: THREE.Vector3; sign: THREE.Mesh; id: number }
  const heads: Head7[] = [], names = [...BLAME].sort(() => Math.random() - 0.5), label = (t: string, w = 4.6) => { const m = carved(t, w, w * 0.3, 'rgba(0,0,0,0)', 'rgba(0,0,0,0)', 190); (m.material as THREE.Material).depthWrite = (m.material as THREE.Material).depthTest = false; (m.material as THREE.MeshStandardMaterial).emissiveIntensity = 1.5; m.renderOrder = 6; m.visible = false; m.userData.moves = true; world.scene.add(m); return m }, me = label('It was me.', 4.2)
  const add = (size: number, need: number, dx: number) => { const h = new Helm(new V(bx + uz * dx, -3, bz - ux * dx), size, heads.length + 1); h.onLand = (p) => { sound.play('drop', Math.floor(rand(0, 5))); sparks.burst(new V(p.x, groundY(p.x, p.z) + 0.2, p.z), 8, 2, 0.1) }; h.at.set(bx, -9 * size, bz); h.g.visible = false; world.scene.add(h.g); const q: Head7 = { h, m: 'under', t: 0, burn: 0, need, from: new V(), to: new V(), sign: label(`It was ${names[heads.length % names.length].replace(/^./, (c) => c.toLowerCase())}.`), id: heads.length }; heads.push(q); return q }
  clear7 = (p, r) => { for (const o of heads) o.h.clear(p, r) }
  add(1.5, 4, -1.6); add(1.1, 3, 1.8); const spare = [0.85, 0.8, 0.75].map((s, i) => { const q = add(s, 2, [0, -3.4, 3.4][i]); return q }); heads.length = 2
  let on = false, seen = false, over = false, next = 2.4, turn = 0, life = 1, raised = -9, was = false, strain = 0, out = 0, good = 0, cuts = 0, struck = false, slide = 0, sx = 0, sz = 0, sung = -99, fell = 0, faceT = 0, faced = false, goal9 = -1, close7 = false, still7 = false, hits = 0
  const told = new Set<string>(), once = (k: string, f: () => void) => { if (!told.has(k)) { told.add(k); f() } }, alive = () => heads.filter((q) => q.m !== 'dead'), to = (q: Head7, m: Head7['m'], t: number) => { q.m = m; q.t = t; q.from.copy(q.h.at) }, NUM = ['No', 'One', 'Two', 'Three', 'Four', 'Five']
  const reach = (p: THREE.Vector3) => { const dx = p.x - bx, dz = p.z - bz, d = Math.hypot(dx, dz), M = R * 2 + 3; if (d > M) { p.x = bx + (dx / d) * M; p.z = bz + (dz / d) * M } return p }
  /** It burns out. It falls, really, and it stays on the ground until the ash takes it. */
  const dies = (q: Head7) => { to(q, 'dead', 0); q.sign.visible = false; sound.play('rise'); next = Math.max(next, 2.6) }
  const breaks = (q: Head7, power: number) => { const p = q.h.at.clone(); p.y = groundY(p.x, p.z) + 0.5; q.h.crack(power); world.shake = 1.4 * power; impact(0.09, 0.9); sound.play('thunder'); sound.play('break'); sound.play('stone'); dust.burst(p, 80, 6, 1.2); sparks.burst(p, 90, 9, 0.8, 0.8); bits.burst(p, 26, 0.3, 7, 1, COAL) }
  const parry = (q: Head7) => { good++; q.burn++; const at = hero.lantern!.position; hero.play('blocked', { fade: 0.04 }); sound.play('guard'); sound.play('light'); impact(0.12, 1.2); world.shake = 0.9; sparks.burst(at, 90, 6, 0.6, 0.5); q.h.flare = 1; q.h.heat = 1 - 0.6 * (q.burn / q.need); q.h.swords = Math.round(13 * (1 - 0.62 * (q.burn / q.need))); bits.burst(q.h.at, 20, 0.2, 6, 1, COAL); life = Math.min(1, life + 0.12); to(q, 'stun', 1.5)
    if (q.burn >= q.need) { if (alive().length > 1) dies(q); else { to(q, 'face', 0); faced = true; faceT = 0 } } else if (good === 1) neri('Yes! Your light burns it!', 2400); else if (good === 2) void ui.say('Now hit it!', 2000, MINE) }
  const hurt = (q: Head7, soft = false) => { hits++; if (!soft) life -= 0.25; const dx = you.x - q.h.at.x, dz = you.z - q.h.at.z, d = Math.hypot(dx, dz) || 1; sx = dx / d; sz = dz / d; slide = soft ? 0.22 : 0.5; hero.play(soft ? 'blocked' : 'hit', { speed: 1.2, fade: 0.05 }); sound.play(soft ? 'guard' : 'hurt'); if (!soft) { you.stun = 0.6; sound.effort('hurt'); ui.flash('hurt'); world.shake = 1.2 } else { strain += 0.55; world.shake = 0.6; if (world.time - sung > 6) { sung = world.time; neri('Too early! Lift it when it jumps!', 2400) } } to(q, 'back', 0.9); if (life <= 0 && !fell) void down() }
  const down = async () => { fell = 1; you.locked = true; hero.play('fall', { from: 0.2, speed: 1.4, hold: true, fade: 0.15 }); await secs(1.2); await ui.fade(true, 700); const [x, z] = S(R - 2, 0); warp(x, z); hero.release(0.01); life = 1; strain = 0; for (const q of alive()) { to(q, 'idle', 1); q.burn = Math.max(0, q.burn - 1) } next = 3; await secs(0.6); void ui.fade(false, 800); neri('Get up! Watch its eyes. They flash before it jumps.', 3600); you.locked = false; fell = 0 }
  const cut = (q: Head7) => { cuts++; q.h.flare = 0.6; impact(0.1, 1); world.shake = 1; sound.play('split'); sparks.burst(q.h.at, 60, 5, 0.4); bits.burst(q.h.at, 20, 0.16, 5, 1, COAL); const n = spare.shift(); if (n) { heads.push(n); n.h.g.visible = true; n.h.at.copy(q.h.at); to(n, 'rise', 1.3) } ui.call(n ? `You cut it. Now there are ${NUM[alive().length].toLowerCase()}.` : 'You cut it, and it only gets angrier.', 'loud'); after(2.6, () => ui.call('')); if (!n) q.burn = Math.max(0, q.burn - 1); once('cut', () => after(1.2, () => neri('No! Do not cut it! Use the lamp!', 3000))); to(q, 'back', 0.8) }
  const go = (dt: number) => {
    const d = Math.hypot(you.x - cx, you.z - cz); field7.visible = d < 165 || riding; if (over) { for (const q of heads) if (q.h.g.visible) pose(q, dt); return }
    if (d < 92 && !seen) { seen = true; for (const f of [far7, pride7]) { f.to = 0; f.lit = 0 } far7.speed = 1.6; sound.play('rise'); if (!riding) neri('Careful. That one is angry.', 2800) } else if (d > 140 && seen && !on) { seen = false; for (const f of [far7, pride7]) f.to = f.lit = 1 }
    if (d > 140) return
    if (!on) { if (d < R - 1) { on = true; for (const q of heads) { q.h.g.visible = true; to(q, 'rise', 1.8) } sound.play('thunder'); sting('hook', 0.8, 0.8); world.shake = 1; music({ unlit: 0.5 }, { fade: 2 }); after(1.6, () => void ui.say('It started this. Not you.', 2600, MINE)) } else return }
    const near7 = d < R + 8; if (near7 !== close7) { close7 = near7; watch = near7 ? () => { const l = alive().filter((q) => q.m !== 'under'), a = l.find((q) => q.m === 'aim' || q.m === 'lunge') ?? l[0]; return a ? { x: a.h.at.x, z: a.h.at.z, slack: 0.38 } : null } : null; if (!near7) ui.meter('', null) } if (!faced) { cam.dist = damp(cam.dist, near7 ? 6.6 : EYE.dist, 1.8, dt); cam.high = damp(cam.high, near7 ? 2.7 : EYE.high, 1.8, dt); cam.aim = damp(cam.aim, near7 ? 2.3 : EYE.aim, 1.8, dt) }
    if (near7 && !faced) ui.meter('Your strength', life)
    if (near7 && !faced && (goal9 !== good || (good === 0 && !told.has('g')))) { told.add('g'); goal9 = good; setGoal(good < 2 ? 'Lift your lamp when a head jumps at you' : 'Burn both heads with your lamp') } else if (faced && goal9 !== -2) { goal9 = -2; setGoal('') }
    // the lamp is strong for a moment, not for ever
    const holding = input.held.has('hold') && !you.locked && out <= 0; if (holding && !was) raised = world.time; was = holding; strain = clamp(strain + (holding ? dt / 1.9 : -dt / 1.1), 0, 1.2); out = Math.max(0, out - dt); if (strain >= 1.1 && out <= 0) { out = 1.3; strain = 0.5; input.held.delete('hold'); sound.play('puff'); once('tired', () => neri('You cannot hold it up for ever. Only when it jumps!', 3200)) } hero.lamp = out > 0 ? 0.25 : 1 + (holding ? 0.5 * Math.max(0, 1 - (world.time - raised) / 0.6) : 0)
    // the sword
    if (!you.locked && !faced && input.tapped('strike') && !hero.striking) { hero.strike(); sound.play('swing'); after(0.19, () => { const q = alive().filter((o) => o.m === 'stun' || o.m === 'lunge' || o.m === 'back').sort((a, b) => a.h.at.distanceTo(hero.pos) - b.h.at.distanceTo(hero.pos))[0]; if (q && Math.hypot(q.h.at.x - you.x, q.h.at.z - you.z) < 5.4 && q.m !== 'back') cut(q) }) }
    // who jumps next
    const L = alive().filter((q) => q.m !== 'under'); next -= dt; if (!faced && !fell && near7 && next <= 0 && !you.locked && !L.some((q) => q.m === 'aim' || q.m === 'lunge' || q.m === 'rise')) { const c = L.filter((q) => q.m === 'idle'); if (c.length) { const q = c[turn++ % c.length], first = good === 0 && hits < 3; to(q, 'aim', first ? 1.7 : Math.max(0.62, 1.0 - good * 0.05)); sound.play('warn'); q.h.flare = 0.7; next = (first ? 1.9 : Math.max(0.3, 0.95 - good * 0.09)) + 0.3; once('how', () => neri('When it jumps, lift your lamp!', 2600)) } }
    if (slide > 0) { slide -= dt; const k = 15 * Math.min(1, slide / 0.3); you.vx = sx * k; you.vz = sz * k }
    L.forEach((q, i) => {
      const h = q.h, base = Math.atan2(bx - you.x, bz - you.z), n = L.length, a = base + (n > 1 ? (i - (n - 1) / 2) * 0.86 : 0) + 0.16 * Math.sin(world.time * 0.7 + i * 2.4), dist = 7.6 + h.size, y = groundY(you.x, you.z); q.t -= dt; const home = reach(new V(you.x + Math.sin(a) * dist, y + 2.6 + h.size * 0.9 + 0.35 * Math.sin(world.time * 1.4 + i * 2), you.z + Math.cos(a) * dist)); let open = 0.18
      if (q.m === 'rise') { h.at.lerp(home, 1 - Math.exp(-2.6 * dt)); open = 0.9; world.shake = Math.max(world.shake, 0.35); if (q.t <= 0) to(q, 'idle', 0) }
      else if (q.m === 'idle') h.at.lerp(home, 1 - Math.exp(-3.2 * dt))
      else if (q.m === 'aim') { home.y += 1.5; home.x += Math.sin(a) * 1.8; home.z += Math.cos(a) * 1.8; h.at.lerp(home, 1 - Math.exp(-6 * dt)); open = 1; if (q.t < 0.32) h.flare = 1; if (q.t < 0.42 && good < 2 && !struck) { struck = true; ui.call('{block} Lift it now!', 'loud'); after(0.8, () => { ui.call(''); struck = false }) } if (q.t <= 0) { to(q, 'lunge', 0.24); q.to.set(you.x + Math.sin(a) * (1.1 + 2.2 * h.size), y + 1.45, you.z + Math.cos(a) * (1.1 + 2.2 * h.size)); sound.play('swing') } }
      else if (q.m === 'lunge') { const k = clamp(1 - q.t / 0.24); h.at.lerpVectors(q.from, q.to, k * k); open = 1 - k * 0.6; if (q.t <= 0) { const e = Math.hypot(h.at.x - you.x, h.at.z - you.z); if (e > 2.2 + 2.6 * h.size || fell) { to(q, 'back', 0.9); dust.burst(h.at.clone().setY(y + 0.2), 24, 3, 0.5) } else if (holding || (input.held.has('hold') && out <= 0)) { if (world.time - raised < 0.62) parry(q); else hurt(q, true) } else hurt(q) } }
      else if (q.m === 'stun') { const p = new V(you.x + Math.sin(a) * (2.6 + 2 * h.size), y + 1.7 + 0.12 * Math.sin(world.time * 22), you.z + Math.cos(a) * (2.6 + 2 * h.size)); h.at.lerp(p, 1 - Math.exp(-7 * dt)); open = 0.7; h.pitch = damp(h.pitch, 0.5, 8, dt); if (q.t <= 0) to(q, 'back', 0.7) }
      else if (q.m === 'back') { h.at.lerp(home, 1 - Math.exp(-3.6 * dt)); if (q.t <= 0) to(q, 'idle', 0) }
      if (q.m !== 'stun' && q.m !== 'face') h.pitch = damp(h.pitch, Math.atan2(h.at.y - y - 1.4, dist) * 0.8 - (q.m === 'aim' ? 0.35 : 0), 7, dt); if (q.m !== 'face') { h.yaw += turnBy(Math.atan2(you.x - h.at.x, you.z - h.at.z) - h.yaw) * (1 - Math.exp(-7 * dt)); h.open = damp(h.open, open, q.m === 'lunge' ? 20 : 8, dt) }
    })
    for (const q of heads) if (q.h.g.visible) pose(q, dt)
    for (const i of [0, 1]) { const q = alive()[i], w = WARM.value[4 + i], P = q?.h.at; if (P && q.h.g.visible) w.set(P.x, P.y - 1, P.z, 5 + 16 * q.h.open * q.h.heat); else w.w = damp(w.w, 0, 2, dt) }
    if (Math.random() < dt * 9 && near7) { const a = rand(0, 6.283), e = rand(3, R); sparks.burst(new V(cx + Math.sin(a) * e, groundY(cx, cz) + 0.3, cz + Math.cos(a) * e), 1, 0.4, 0.5, 1.6) }
  }
  /** Names over their heads, and the ones that fall. */
  const pose = (q: Head7, dt: number) => {
    const h = q.h, s = q.m === 'face' ? me : q.sign; s.position.copy(h.at).add(new V(0, 2.9 * h.size + 0.5, 0)); s.quaternion.copy(world.cam.quaternion); if (q.m === 'face') q.sign.visible = false; { const w = T4.copy(s.position).project(world.cam); (s.material as THREE.MeshBasicMaterial).opacity = 1 - smooth(0.45, 0.62, w.y) * (1 - smooth(-0.36, -0.2, w.x)) } s.visible = (q.m === 'idle' || q.m === 'aim' || q.m === 'lunge' || q.m === 'back' || q.m === 'face') && !over
    if (q.m === 'dead') { q.t += dt; const g = groundY(h.at.x, h.at.z); if (!h.broken) { h.open = damp(h.open, 1, 9, dt); if (q.t < 0.55) { h.at.y = damp(h.at.y, g + 4.6 + 1.5 * h.size, 7, dt); h.pitch = damp(h.pitch, -0.75, 8, dt) } else { h.heat = damp(h.heat, 0.05, 6, dt); const f = q.t - 0.55; h.at.y = Math.max(g + 0.9 * h.size, h.at.y - 30 * f * dt); h.pitch = damp(h.pitch, 0.7, 9, dt); if (h.at.y <= g + 0.95 * h.size) { breaks(q, 0.8 + 0.2 * h.size); slow = 0.4 } } } else { h.heat = damp(h.heat, 0, 1.2, dt); h.limp = damp(h.limp, 1, 4, dt); if (q.t > 9) { h.sink += dt; if (Math.random() < dt * 10) dust.burst(new V(h.at.x + rand(-3, 3), g + 0.2, h.at.z + rand(-3, 3)), 2, 0.5, 0.6); if (q.t > 16) h.g.visible = false } } } h.tick(dt, world.time)
  }
  goadAt = () => heads.filter((q) => q.h.g.visible).map((q) => `${q.m}:${q.t.toFixed(2)}:${q.burn}/${q.need}`).join(' ') + ` life ${life.toFixed(2)} strain ${strain.toFixed(2)} good ${good} cuts ${cuts} hits ${hits}`
  /** Face to face. A big button says HIT IT. Whoever does not, wins. */
  const face7 = async () => {
    you.locked = true; solemn = true; faced = true; ui.meter('', null); watch = null; const q = alive()[0], h = q.h, a = Math.atan2(bx - you.x, bz - you.z), sn = Math.sin(a), cs = Math.cos(a), y = groundY(you.x, you.z); input.flush(); hush(1); ui.hush(); ui.call(''); q.sign.visible = false; for (const o of heads) { if (o.m === 'dead') { dust.burst(o.h.at, 40, 3, 1); o.h.sweep() } o.h.clear(new V(you.x + sn * 2 + cs * 5, 0, you.z + cs * 2 - sn * 5), 4.4) } hero.yawTo = a; poseHold = 0; const goal = new V(you.x + sn * (3.1 + 2.0 * h.size), y + 1.75, you.z + cs * (3.1 + 2.0 * h.size)), s0 = h.at.clone(); let e = 0, hit = false, go2 = true
    shot([you.x + sn * 2.1 + cs * 5.6, y + 1.7, you.z + cs * 2.1 - sn * 5.6], [you.x + sn * 2.3, y + 1.75, you.z + cs * 2.3], 7, [you.x + sn * 2.0 + cs * 4.3, y + 1.6, you.z + cs * 2.0 - sn * 4.3], [you.x + sn * 2.1, y + 1.75, you.z + cs * 2.1], 5); const run = tick
    tick = (dt) => { run(dt); if (!go2) return; e += dt; h.at.lerpVectors(s0, goal, smooth(0, 1.3, e)); h.at.x += Math.sin(world.time * 41) * 0.03 * Math.min(1, e / 4); h.pitch = damp(h.pitch, 0.02, 4, dt); h.yaw += turnBy(a + Math.PI - h.yaw) * (1 - Math.exp(-6 * dt)); h.open = damp(h.open, 0.35 + 0.65 * Math.abs(Math.sin(e * 2.6)), 9, dt); h.heat = damp(h.heat, 1.3, 2, dt); h.flare = Math.max(h.flare, 0.25 * smooth(1, 6, e)); if (e > 1.2) { world.shake = Math.max(world.shake, 0.25 + 0.5 * smooth(1.2, 6.5, e)); if (input.tapped('strike')) hit = true } }
    await secs(1.4); ui.call('{hit} <b>HIT IT!</b>', 'loud'); sound.play('warn'); neri('Do nothing. Please. Just stand there.', 2200)
    for (const [t, w] of [['It started this!', 1.7], ['They all deserve it!', 1.7], ['HIT IT!', 1.6]] as const) { if (await until(() => hit, w)) break; void ui.say(t, 1500, MINE); sound.play('warn') } if (!hit) await until(() => hit, 1.5)
    ui.call(''); go2 = false; tick = run; cam.shot = null
    if (hit) { faced = solemn = false; q.burn = q.need - 1; you.locked = false; hero.strike(); sound.play('swing'); to(q, 'stun', 0.5); after(0.19, () => cut(q)); next = 2.6; after(3.2, () => neri('That is what it wants! Next time, do nothing.', 3600)); return }
    still7 = true
  }
  const fall = async () => {
    over = true; awake7.delete('Wrath'); const q = alive()[0], h = q.h, a = h.yaw + Math.PI, sn = Math.sin(a), cs = Math.cos(a), y = groundY(h.at.x, h.at.z); solemn = true; ui.hush(); hush(3); h.flare = 0; const eye: [number, number, number] = [you.x + sn * 1.2 + cs * 7.5, y + 2.0, you.z + cs * 1.2 - sn * 7.5]; camera(0); h.keep.set(you.x + sn * 2.6 + cs * 13.5, 0, you.z + cs * 2.6 - sn * 13.5); for (const o of heads) { o.h.clear(h.keep, 6.5); o.h.clear(new V(eye[0], 0, eye[2]), 3) }
    // it waits for the blow. The blow does not come. Everything it carries falls out of it, it stands up once more, and then it breaks
    let e = 0; const run = tick, y0 = h.at.y, look = new V(h.at.x + (you.x - h.at.x) * 0.3, y + 2.1, h.at.z + (you.z - h.at.z) * 0.3), x0 = h.at.x, z0 = h.at.z; h.swords = 13; let roar = false, dead7 = 0
    shot([h.keep.x, groundY(h.keep.x, h.keep.z) + 1.0, h.keep.z], look.toArray() as [number, number, number], 0, undefined, undefined, 1.8); cam.shot!.l = look
    tick = (dt) => { run(dt); e += dt
      if (!h.broken) { h.swords = Math.max(0, 13 - Math.floor(Math.max(0, e - 0.6) / 0.15)); if (e < 2.7) { h.heat = damp(h.heat, 0.3, 0.9, dt); h.open = damp(h.open, 0.08, 2, dt); h.pitch = damp(h.pitch, 0.3, 1.4, dt) } else if (e < 4.1) { if (!roar) { roar = true; cam.shot!.k = 5; sound.play('rise'); sound.play('warn') } h.heat = damp(h.heat, 1.5, 4, dt); h.open = damp(h.open, 1, 5, dt); h.at.y = y0 + 7.5 * smooth(2.7, 3.9, e); h.at.x = x0 + sn * 2.5 * smooth(2.7, 3.9, e); h.at.z = z0 + cs * 2.5 * smooth(2.7, 3.9, e); h.pitch = damp(h.pitch, -0.8, 4, dt); world.shake = Math.max(world.shake, 0.5) } else { h.heat = damp(h.heat, 0, 9, dt); const f = e - 4.35; if (f > 0) { h.at.y = Math.max(y + 0.9 * h.size, y0 + 7.5 - 19 * f * f); h.pitch = damp(h.pitch, 0.75, 8, dt); if (h.at.y <= y + 0.92 * h.size) { breaks(q, 1.35); dead7 = e } } } look.y = damp(look.y, y + 2.1 + (h.at.y - y0) * 0.72, 5, dt) }
      else { h.limp = damp(h.limp, 1, 4, dt); look.y = damp(look.y, y + 1.2, 5, dt); if (e - dead7 > 8) h.sink += dt } }
    await until(() => h.broken > 1.1, 9); const p = h.at.clone(); p.y = y + 1.4; await sunUp(H, [p, p.clone().add(new V(0, 5, 0)), p.clone().add(new V(ux * 14, 20, uz * 14))], eye, hour); neri('You did nothing. That was the hardest one.', 3600); await secs(3.4); tick = run; if (awake7.has('Envy')) { cam.shot = null; await hooked(H); return }
    await tease(H)
    cam.shot = null; solemn = false; you.locked = false; cam.dist = EYE.dist; cam.high = EYE.high; cam.aim = EYE.aim
  }
  void (async () => { for (;;) { await until(() => heads.some((q) => q.m === 'face')); await face7(); if (still7) return; await until(() => !heads.some((q) => q.m === 'face')) } })()
  return { name: 'Wrath', tick: go, won: () => still7, fall, done: false }
}

// ================================================================ start
let last = 0
/** ?perf=1 shows how fast it runs, in a corner, for a screenshot. Nothing is sent anywhere. */
const box = Q.has('perf') ? document.body.appendChild(Object.assign(document.createElement('pre'), { id: 'perf' })) : null; let since = 0, frames = 0, longest = 0; if (box) Object.assign(window, { PERF: world })
function perf(gap: number) { since += gap; frames++; longest = Math.max(longest, gap); if (since < 1) return; box!.textContent = `${Math.round(frames / since)} fps\nslowest frame ${Math.round(longest * 1000)} ms\ngraphics ${taste.graphics}${taste.graphics === 'auto' ? `: ${LEVEL[world.level]}` : ''}\npicture ${world.size.join(' x ')} on ${innerWidth} x ${innerHeight} at ${devicePixelRatio}\nms: ${Object.entries(laps).map(([k, v]) => `${k} ${(v / frames).toFixed(1)}`).join(', ')}${world.told.length ? `\nmeasured on the title, ms: ${world.told.join(', ')}` : ''}\n${world.card}`; since = frames = longest = 0; for (const k in laps) laps[k] = 0 }
let due = 0
function frame(now: number) {
  requestAnimationFrame(frame); if (now < due - 1.5) return; due = Math.max(due + 1000 / 60, now - 8) // 60 pictures a second are enough, also on a faster screen
  const gap = Math.max(0.001, (now - last) / 1000 || 0.016), raw = Math.min(0.25, gap); last = now
  if (paused) { if (stale) { stale = false; world.render(0) } return } // the world stands still, and stays on the screen
  step(Math.min(raw, 0.05)); world.adapt(gap); if (box) perf(gap)
}
/** With ?perf=1: how many milliseconds each part of a picture takes. */
const laps: Record<string, number> = {}; let lapT = 0; const lap = (n: string) => { if (box) { const t = performance.now(); if (n) laps[n] = (laps[n] ?? 0) + t - lapT; lapT = t } }
function step(real: number) {
  lap('')
  sound.ambient(real, hero.lamp); bar(real); lap('sound'); let dt = real; if (stop > 0) { stop -= real; dt = real * 0.06 } if (slow > 0) { slow -= real; dt *= 0.35 } if (brake) { if (brake(real)) dt = real * 0.05; else brake = null } punch = Math.max(0, punch - real * 4.5); const fov = (world.cam.aspect < 1 ? 60 : 46) - punch * punch * 5 * (world.reduced ? 0 : 1) + Math.min(1, Math.hypot(you.vx, you.vz) / 5) * 3 + (fovUp = damp(fovUp, fovTo, fovK, real)); if (Math.abs(fov - world.cam.fov) > 0.02) { world.cam.fov = damp(world.cam.fov, fov, 14, real); world.cam.updateProjectionMatrix() } world.film.mOut.uniforms.warp.value = punch * 0.6
  if (auto && you.locked) { you.vx = damp(you.vx, auto.x, 6, dt); you.vz = damp(you.vz, auto.z, 6, dt); const keep = [you.vx, you.vz]; you.x += keep[0] * dt; you.z += keep[1] * dt; const g = groundY(you.x, you.z); hero.pos.set(you.x, g, you.z); hero.floor = hero.ground = g; hero.vel.set(keep[0], 0, keep[1]); if (Math.hypot(...(keep as [number, number])) > 0.3) hero.yawTo = Math.atan2(keep[0], keep[1]); hero.hold = damp(hero.hold, poseHold, 4, dt) } else move(dt)
  lap('move'); tick(dt); lap('world'); if (flicker > 0) { flicker = Math.max(0, flicker - dt * 2.6); world.film.mOut.uniforms.ex.value = sets.MOODS.shore.exposure * (1 + (flicker > 0.7 || (flicker > 0.3 && flicker < 0.5) ? 1.1 : 0.15) * flicker * (world.reduced ? 0.2 : 1)) }
  hero.update(dt, world.time, wind); lap('you'); for (const f of others) f.update(dt, world.time, wind); lap('others'); around(dt); shatter.tick(dt); bits.tick(dt); halo.tick(dt, world.time); glint.tick(dt); dust.tick(dt); sparks.tick(dt); lap('dust'); camera(dt); lap('camera'); guide(); lap('words'); world.follow(hero.pos); world.render(dt); lap('draw')
  for (let i = waits.length - 1; i >= 0; i--) { const w = waits[i]; w.t -= dt; if (w.f()) { waits.splice(i, 1); w.r(true) } else if (w.t <= 0) { waits.splice(i, 1); w.r(false) } }
  input.endFrame() // only now: whoever is waiting for a key has to see it first
}
/** A phone has no keyboard, so it gets a picture and the link, and downloads nothing else. */
function onPhone() {
  const m = (q: string) => matchMedia(`(${q})`).matches // only a device that really has fingers on glass, and nothing finer. When in doubt, it is a computer
  if (TEST || Q.has('touch') || !navigator.maxTouchPoints || !m('any-pointer: coarse') || (m('any-pointer: fine') && Math.min(screen.width, screen.height) > 500)) return false
  document.body.classList.add('phone'); $('phone').hidden = false; $('here').hidden = Math.min(screen.width, screen.height) < 600; void ui.fade(false, 600); const b = $('send2'), url = 'https://obviously.live'
  b.onclick = async () => { try { if (navigator.share) await navigator.share({ title: 'The Sevenfold', url }); else { await navigator.clipboard.writeText(url); b.textContent = 'Copied: obviously.live' } } catch { /* they closed the sheet */ } }
  return true
}
async function main() {
  if (onPhone()) return
  if (TEST && Q.has('fast')) pace.k = 0.1
  ui.voice = (text, id) => { const k = id ?? LINES[text]; return k ? sound.speak(k, k[0] === 'o' ? 0.12 : k[0] === 'c' ? 0.7 : k[0] === 'n' ? 0.22 : k[0] === 's' ? 0.5 : 1.1) : 0 }
  ui.tap = () => sound.play('nudge'); addEventListener('click', (e) => { if ((e.target as HTMLElement).closest?.('button')) sound.play('click') })
  const begin = $('begin') as HTMLButtonElement; $('mute').onclick = () => { $('mute').textContent = sound.toggle() ? 'Sound off' : 'Sound on' }; $('menu').onclick = () => pause(true); $('resume').onclick = () => pause(false); $('restart').onclick = restart; $('quit').onclick = () => { leaving = true; location.href = location.pathname }; $('credits').onclick = () => ui.credits(null); $('ideas').onclick = () => { $('ideatext').hidden = !$('ideatext').hidden }
  const share = DRAGON ? 0.45 : 1; loading((k) => { if (begin.disabled) begin.textContent = `Lighting the lamp ${Math.round(k * 100 * share)}%` })
  await Promise.all([loadKit(), document.fonts.ready])
  prints = new Prints(); bits = new Bits(260, scanned('worn_rock_natural_01', { tint: '#9aa0a8', macro: 0.4 })); dust = new Puff(420, '#c9d2dc', 0.34, false, 0.25); sparks = new Puff(420, '#ff9a3d', 0.03, true, 0.7)
  halo = new Halo(); glint = new Glint(); shatter = new Shatter(scanned('dark_rock_02', { tint: '#a9b0b8', cover: 0.5, coverCol: '#e8eef6', macro: 0.6, normal: 1.3, repeat: 0.6 })); hero = await new Figure({ ...(DRAGON ? { who: 'you' as const, cloak: '#332b25' } : { cloak: '#37312d' }), lamp: 'lit', sword: true, armour: true }).build(); hero.onStep = () => { sound.play('step'); if (!soft || onIce || aloft) return; foot = -foot; const c = Math.cos(hero.yaw), q = Math.sin(hero.yaw), x = hero.pos.x + c * 0.1 * foot + q * 0.12, z = hero.pos.z - q * 0.1 * foot + c * 0.12, y = groundY(x, z); prints.add(x, y, z, hero.yaw, 0); dust.burst(new V(x, y + 0.04, z), world.mood === sets.MOODS.sloth ? 5 : 2, 0.32, 0.07, 0.5) }
  if (DRAGON) return dragon(begin)
  wall = await HookWall.make(world.level > 3 ? 130 : 230); dark = new THREE.Scene(); dark.add(wall.group)
  await enter('shore', sets.shoreY, {}); const set = await sets.buildShore(world); set.stones.visible = false; warp(0, -27); let idle = true; tick = (dt) => { set.kn.tick(dt); sets.burn(set.fires, dt, world.time) }; for (const q of set.fires) q.now = q.to = 0
  shot([0.15, 0.95, -20.5], [0, 4.6, -60], 26, [-0.25, 1.35, -24.0], [0, 4.2, -60], 6); camera(0, true); world.follow(hero.pos); world.scene.updateMatrixWorld(); world.lamps(0); try { await world.renderer.compileAsync(world.scene, world.cam) } catch { /* compiled on first frame */ } last = performance.now(); requestAnimationFrame(frame)
  if (!TEST) world.probe(); graphics(); last = performance.now(); void ui.fade(false, 1800); if (world.soft) $('soft').hidden = false; begin.disabled = false; begin.textContent = 'Carry the lamp'; document.title = 'The Sevenfold'; if (TEST) Object.assign(window, { READY: 1 })
  const from = Q.get('realm'), kept = from || (TEST && !Q.has('save')) ? null : saved(), cont = $('continue') as HTMLButtonElement
  if (kept) { $('where').textContent = `You stopped ${AT[kept.where]}. ${soFar(kept.done.length)}.`; $('where').hidden = cont.hidden = false; begin.textContent = 'Start again'; begin.className = 'quiet'; cont.focus({ preventScroll: true }) }
  const on = TEST ? !!kept : await new Promise<boolean>((r) => { begin.onclick = () => r(false); cont.onclick = () => r(true) }); playing = true; document.body.classList.add('playing')
  sound.start(); sound.recorded = true; sound.setMood('shore'); for (const c of ['unlit', 'shore', 'hook', 'wail', 'face'] as const) void sound.score.load(c); sound.voices.preload(''); fetchRest(); ui.show('title', false); ui.show('touch', true); idle = false; void idle
  await ui.fade(true, 700); input.grab()
  const order = ['shore', 'sloth', 'greed', 'wrath', 'self', 'dawn'], go = Math.max(0, order.indexOf(from ?? 'shore'))
  if (go > 1 && TEST) for (const [realm, did] of [['sloth', 'You left 2 of the 5 steps for later, and they came back bigger.'], ['greed', 'You carried 36 gold, and left the child behind.'], ['wrath', 'You hit back 9 times, and each one made one more. It ended when you stopped.']] as const) if (order.indexOf(realm) < go) ledger.push({ realm, did, facts: did, truth: '' })
  keeps = !from; let fresh = true, back: Way | null = null
  const road = async () => { set.stones.visible = true; if (fresh) fresh = false; else { await enter('shore', sets.shoreY, {}); await shore(await sets.buildShore(world)); return } await shore(set) }
  if (on) { given = kept!.given; put(kept!); where = kept!.where; if (where === 'shore') { await play(road); keep('crossing') } else if (where === 'dawn') { await play(dawn); return over() } else if (where !== 'crossing') back = where } else if (go <= 0 && !from) { forget(); where = 'shore'; await play(road); keep('crossing') } else given = { ...oracle.NOTHING, name: 'your homework', steps: THINGS[0].steps }
  const realms = { sloth, greed, wrath }
  if (go >= 1 && go <= 3) { const n = order[go] as 'sloth' | 'greed' | 'wrath'; for (const q of ['sloth', 'greed', 'wrath'] as const) if (order.indexOf(q) < go) done.add(q); await play(realms[n]); done.add(n) }
  if (from?.startsWith('crossing')) for (const q of ['sloth', 'greed', 'wrath'].slice(0, Number(from.slice(8) || 0))) done.add(q)
  if (go <= 3) for (;;) { const w: Way = back ?? (from?.startsWith('void-') && !done.size ? (from.slice(5) as Way) : await play(crossing)); part = null; if (!back) await passage(w); back = null; keep(w); if (w === 'self') break; await play(realms[w]); done.add(w); keep('crossing') }
  await play(self); keep('dawn'); await play(dawn); over()
}
async function dragon(begin: HTMLButtonElement) {
  document.body.classList.add('dragon'); $('kept').textContent = 'This early version does not save yet.'; await world.skyTex('dawn'); last = performance.now(); requestAnimationFrame(frame); void ui.fade(false, 900); await fetchNext((k) => { begin.textContent = `Lighting the lamp ${Math.round(45 + 55 * k)}%` }); begin.disabled = false; begin.textContent = 'Begin'; document.title = 'The Sevenfold'; if (world.soft) $('soft').hidden = false; if (TEST) Object.assign(window, { READY: 1 })
  await new Promise<void>((r) => { begin.onclick = () => r() }); playing = true; document.body.classList.add('playing'); sound.start(); sound.recorded = true; for (const c of ['dawn', 'unlit', 'hook', 'wail'] as const) void sound.score.load(c); ui.show('title', false); await ui.fade(true, 500); input.grab()
  const H = await play(opening); await valley(H)
}
/** The end has been seen. There is nothing left to come back to. */
function over() { forget(); leaving = true; playing = false; document.body.classList.remove('playing') }
if (TEST) Object.assign(window, { G: { first, get home() { return house7 }, wall: () => wall, dark: () => dark, goal: () => goal, orbit, folk, warp, world, hill: () => hillState(), chest: () => chest7, field: FIELD, lake: LAKE, envy: () => envyAt(), pride: () => prideAt(), prideTo: (m: string) => prideTo(m), tower: TOWER, sky: () => sea7, ice: () => ice7, gold: () => goldAt(), goad: () => goadAt(), win: (n: string) => void forced.add(n), you, hero: () => hero, input, step, cam, ledger, weight } })
main().catch((e) => { console.error(e); $('begin').textContent = 'The lamp will not light. Please reload.' })
