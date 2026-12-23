import * as THREE from 'three'
import { air, at, flame, kit, many, mist, prop, scanned, seeded, smooth, weather, Drift, type Mood, type World } from './engine.js'
import { Kneelers, MOODS, glowPool } from './sets.js'
import { Far, Hill, Shards, Sun, type Head } from './dragon.js'

// The house, the evening, and the valley behind it. The whole first minute happens in one place, so nothing has to load.
const V = THREE.Vector3
/** A warm evening. The only warm light for a long time. */
export const GOLD = MOODS.home
export const RED: Mood = { ...GOLD, skyTint: '#d8472c', skyGain: 0.62, sat: 1.0, horizon: 3.4, fog: '#4a1613', fogSun: '#e2562a', density: 0.0017, sun: '#ff5426', sunPower: 2.6, env: 0.1, exposure: 0.98, lift: '#080203', gain: '#ffeadf', bloom: 0.22, contrast: 1.18, final: 1.04 }
export const NIGHT: Mood = { ...GOLD, sky: 'self', turn: 0.35, skyTint: '#7f97c4', skyGain: 0.24, sat: 0.4, horizon: 7, fog: '#131c2d', fogSun: '#1c2942', density: 0.0034, fall: 0.012, sun: '#9db4e0', sunPower: 0.55, sunDir: [0.5, 0.75, 0.35], env: 0.13, exposure: 1.22, lift: '#02040a', gain: '#f4f6ff', bloom: 0.2, rays: 0.1, contrast: 1.12, final: 0.92 }
/** One hour later: the first blue. */
const step = (o: Partial<Mood>): Mood => ({ ...NIGHT, ...o })
export const HOUR: Mood[] = [NIGHT,
  step({ skyTint: '#8fb0ea', skyGain: 0.5, sat: 0.6, fog: '#263a5a', fogSun: '#38547e', density: 0.003, sun: '#a9c2ee', sunPower: 1.15, env: 0.24, exposure: 1.26, final: 0.98 }),
  step({ skyTint: '#a4c4f4', skyGain: 0.68, sat: 0.7, fog: '#38557f', fogSun: '#5a7cab', density: 0.0027, sun: '#bdd2f6', sunPower: 1.4, env: 0.32, exposure: 1.26, final: 0.99 }),
  step({ skyTint: '#c2cbd8', skyGain: 0.86, sat: 0.55, fog: '#5c6c80', fogSun: '#8796a8', density: 0.0025, sun: '#d3dce8', sunPower: 1.6, env: 0.42, exposure: 1.22, final: 1 }),
  step({ skyTint: '#c9b4e4', skyGain: 0.98, sat: 0.75, fog: '#6d6288', fogSun: '#a78cb4', density: 0.0024, sun: '#e6c9e8', sunPower: 1.8, env: 0.48, exposure: 1.2, final: 1 })]
const A = new THREE.Color(), B = new THREE.Color(), C = new THREE.Color()
/** Somewhere between two moods that share a sky. */
export function between(w: World, a: Mood, b: Mood, k: number) {
  const n = (p: keyof Mood) => (a[p] as number) + ((b[p] as number) - (a[p] as number)) * k, c = (p: keyof Mood) => C.copy(A.set(a[p] as string)).lerp(B.set(b[p] as string), k), o = w.film.mOut.uniforms, u = w.sky.u
  u.tint.value.copy(c('skyTint')); u.k.value.set(n('skyGain'), n('sat'), n('horizon')); air.fCol.value.copy(c('fog')); air.fSun.value.copy(c('fogSun')); air.fP.value.set(n('density'), n('fall'), n('base'), n('tight')); w.sun.color.copy(c('sun')); w.sun.intensity = n('sunPower'); w.scene.environmentIntensity = n('env')
  o.ex.value = n('exposure'); o.lift.value.copy(c('lift')).convertLinearToSRGB(); o.gain.value.copy(c('gain')).convertLinearToSRGB(); o.bl.value = n('bloom'); o.ra.value = n('rays'); o.con.value = n('contrast'); o.sat.value = n('final')
}

/** The door, in metres. Its middle is a little to the left. */
export const DOOR = { x: -0.4, w: 2.7, h: 2.62 }, STEP = { x: -0.4, z: -0.95 }
const ROOM = { x0: -3.5, x1: 4.3, z1: 7.4, h: 3.5 }, WALL = 0.45
const noise = (x: number, z: number) => Math.sin(x * 0.021 + 1.3) * Math.sin(z * 0.027 - 0.6) * 2.1 + Math.sin(x * 0.063 - z * 0.041) * 0.7 + Math.sin(x * 0.19 + 2) * Math.sin(z * 0.23) * 0.16
/** A rock with uneven sides. */
export function rock() { const g = new THREE.DodecahedronGeometry(1, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 0.86 + 0.28 * Math.abs(Math.sin(p.getX(i) * 9 + p.getY(i) * 5 + p.getZ(i) * 7)); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.72, p.getZ(i) * k) } g.computeVertexNormals(); return g }
/** Wrath lives here: burnt ground. u points home. */
export const FIELD = { x: 108, z: -306, R: 19, ux: -0.333, uz: 0.943 }
/** Greed lives here: a gorge, a rock in the middle, one bridge. u points to the bridge, and home. */
export const GORGE = { x: 158, z: -176, P: 15, R: 35, y: 0.3, ux: -0.668, uz: 0.744 }
/** Envy lives here: a frozen lake. */
export const LAKE = { x: -84, z: -334, R: 36, y: -0.3 }
/** The valley floor without the hill. Flat around the house, higher at the rim. */
export const land = (x: number, z: number, flat = false) => { const d = Math.hypot(x, z + 2), c = Math.hypot(x, z + 190), rim = smooth(215, 330, c); if (!flat && Math.hypot(x - GORGE.x, z - GORGE.z) < GORGE.R + 0.5) return -70; const lake = Math.hypot(x - LAKE.x, z - LAKE.z); return -0.42 + noise(x, z) * smooth(12, 60, d) * smooth(LAKE.R - 2, LAKE.R + 22, lake) + rim * 34 + rim * Math.sin(x * 0.05) * Math.sin(z * 0.06) * 7 }
export const inside = (x: number, z: number) => x > ROOM.x0 && x < ROOM.x1 && z > -WALL - 0.12 && z < ROOM.z1
export type Thing = 'book' | 'letter' | 'shoes'
/** Which head stands where, how high, and which way it looks. Every one of them can be seen from the step. */
export const PLACES: [Head, number, number, number, boolean][] = [['Gluttony', -236, -92, 96, true], ['Lust', -214, -236, 178, true], ['Envy', -132, -318, 214, true], ['Pride', 46, -396, 268, false], ['Wrath', 152, -286, 168, false], ['Greed', 214, -186, 142, false]]

export async function buildHome(w: World) {
  const s = w.scene, r = seeded(17); await w.setMood(GOLD); await Promise.all([w.skyTex('self'), w.env('self')]) // the night is ready before anyone needs it
  const hill = new Hill(), sun = new Sun(27), shards = new Shards(), y = (x: number, z: number) => (inside(x, z) ? 0 : Math.hypot(x - GORGE.x, z - GORGE.z) < GORGE.R + 1.2 ? GORGE.y : Math.abs(x - STEP.x) < 1.75 && z > -1.75 && z < 0 ? -0.16 : Math.max(land(x, z), hill.y(x, z))); s.add(hill.g, sun.m, shards.g)
  // the ground
  const g = new THREE.PlaneGeometry(760, 760, 190, 190); g.rotateX(-Math.PI / 2); g.translate(0, 0, -190); { const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, land(x, z)); uv.setXY(i, x / 5, z / 5) } g.computeVertexNormals(); g.userData.ground = true }
  const earth = new THREE.Mesh(g, scanned('burned_ground_01', { tint: '#6d675f', normal: 1.2, macro: 0.9, cover: 0.45, coverCol: '#8f9ba8', wet: 0.2 })); earth.receiveShadow = true; s.add(earth)
  // the house: plain blocks for now
  const mat = scanned('stone_tile_wall', { tint: '#6a5847', macro: 0.7 }), wood = weather(new THREE.MeshStandardMaterial({ color: '#33241a', roughness: 0.75 }), { macro: 0.9 }), dark = weather(new THREE.MeshStandardMaterial({ color: '#1c1613', roughness: 0.95 }), { macro: 0.6, cover: 0.4, coverCol: '#8f9ba8' })
  const block = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, m: THREE.Material = mat, k = 3) => { const W = x1 - x0, H = y1 - y0, D = z1 - z0, b = new THREE.BoxGeometry(W, H, D), u = b.attributes.uv; for (let i = 0; i < 24; i++) { const f = i >> 2, [a, c] = f < 2 ? [D, H] : f < 4 ? [W, D] : [W, H]; u.setXY(i, (u.getX(i) * a) / k, (u.getY(i) * c) / k) } const q = new THREE.Mesh(b, m); q.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); q.castShadow = q.receiveShadow = true; s.add(q); return q }
  const R = ROOM, front = new THREE.Shape(); front.moveTo(R.x0 - 0.4, -0.7); front.lineTo(R.x1 + 0.4, -0.7); front.lineTo(R.x1 + 0.4, R.h); front.lineTo((R.x0 + R.x1) / 2, R.h + 2.6); front.lineTo(R.x0 - 0.4, R.h); front.closePath()
  const hole = new THREE.Path(), a = DOOR.x - DOOR.w / 2, b = DOOR.x + DOOR.w / 2, spring = DOOR.h - 0.72; hole.moveTo(a, 0); hole.lineTo(a, spring); hole.bezierCurveTo(a, spring + 0.62, a + 0.52, DOOR.h, DOOR.x, DOOR.h); hole.bezierCurveTo(b - 0.52, DOOR.h, b, spring + 0.62, b, spring); hole.lineTo(b, 0); hole.closePath(); front.holes.push(hole)
  const fg = new THREE.ExtrudeGeometry(front, { depth: WALL, bevelEnabled: false, curveSegments: 14 }); { const u = fg.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) / 3, u.getY(i) / 3) } const fw = new THREE.Mesh(fg, mat); fw.position.z = -WALL; fw.castShadow = fw.receiveShadow = true; s.add(fw)
  block(R.x0 - 0.4, R.x0, -0.7, R.h, -0.05, R.z1); block(R.x1, R.x1 + 0.4, -0.7, R.h, -0.05, R.z1); block(R.x0 - 0.4, R.x1 + 0.4, -0.7, R.h, R.z1, R.z1 + 0.4); block(R.x0, R.x1, -0.3, 0, -WALL, R.z1, scanned('monastery_stone_floor', { tint: '#7d6a58', macro: 0.6 }), 2.6).castShadow = false
  for (const q of [-1, 1]) { const len = Math.hypot((R.x1 - R.x0) / 2 + 0.8, 2.75), p = block(-len / 2, len / 2, -0.12, 0.12, -0.9, R.z1 + 0.8, dark); p.position.set((R.x0 + R.x1) / 2 + q * ((R.x1 - R.x0) / 4 + 0.36), R.h + 1.28, R.z1 / 2); p.rotation.z = -q * Math.atan2(2.6, (R.x1 - R.x0) / 2 + 0.4) }
  for (let i = 0; i < 4; i++) block(R.x0, R.x1, R.h - 0.3, R.h - 0.06, 1 + i * 1.9, 1.22 + i * 1.9, wood)
  block(STEP.x - 1.75, STEP.x + 1.75, -0.7, -0.16, -1.75, -WALL + 0.02); block(STEP.x - 1.4, STEP.x + 1.4, -0.7, -0.34, -2.3, -1.7)
  // how tall she was, one mark for every year. The last two are missing
  for (const [i, h] of [0.72, 0.8, 0.87, 0.93, 0.99, 1.05].entries()) block(b + 0.1, b + (i % 2 ? 0.3 : 0.22), h, h + 0.012, 0, 0.012, wood)
  // the table, the bench, and the thing on the table
  const T = { x: 1.2, z: 2.2, y: 0.74 }; block(T.x - 0.62, T.x + 0.9, T.y - 0.06, T.y, T.z - 0.42, T.z + 0.42, wood); for (const [x, z] of [[-0.52, -0.34], [-0.52, 0.34], [0.8, -0.34], [0.8, 0.34]]) block(T.x + x - 0.04, T.x + x + 0.04, 0, T.y - 0.06, T.z + z - 0.04, T.z + z + 0.04, wood); block(1.55, 2.45, 0, 0.44, 2.85, 3.3, wood)
  const paper = weather(new THREE.MeshStandardMaterial({ color: '#c9b48c', roughness: 0.9, side: THREE.DoubleSide }), { macro: 0.3 }), leather = weather(new THREE.MeshStandardMaterial({ color: '#4a2c1a', roughness: 0.7 }), { macro: 0.6 }), things: Record<Thing, THREE.Group> = { book: new THREE.Group(), letter: new THREE.Group(), shoes: new THREE.Group() }
  const put = (g: THREE.Group, W: number, H: number, D: number, x: number, yy: number, z: number, m: THREE.Material, rx = 0, ry = 0, rz = 0) => { const q = new THREE.Mesh(new THREE.BoxGeometry(W, H, D), m); q.position.set(x, yy, z); q.rotation.set(rx, ry, rz); q.castShadow = true; g.add(q) }
  put(things.book, 0.2, 0.03, 0.29, -0.1, 0.03, 0, paper, 0, 0, 0.14); put(things.book, 0.2, 0.03, 0.29, 0.1, 0.03, 0, paper, 0, 0, -0.14); put(things.book, 0.43, 0.012, 0.31, 0, 0.006, 0, leather)
  put(things.letter, 0.21, 0.004, 0.29, 0, 0.004, 0, paper, 0, 0.2); put(things.letter, 0.2, 0.012, 0.13, 0.25, 0.008, 0.06, paper, 0, -0.35); put(things.letter, 0.008, 0.2, 0.008, 0.1, 0.09, -0.08, wood, 0.5, 0, -0.4); put(things.letter, 0.06, 0.06, 0.06, -0.2, 0.03, -0.12, leather)
  for (const q of [-1, 1]) { put(things.shoes, 0.1, 0.08, 0.27, q * 0.08, 0.04, 0, leather, 0, q * 0.08); put(things.shoes, 0.095, 0.1, 0.11, q * 0.08, 0.12, 0.08, leather, -0.12, q * 0.08) }
  for (const k in things) { const q = things[k as Thing]; q.position.set(T.x - 0.22, T.y, T.z - 0.02); q.rotation.y = 0.45; q.visible = false; s.add(q) }
  // you, at the table, from behind. The same shape that kneels by the road, on a bench
  const sit = await Kneelers.make([[1.94, 0.36, 3.0, Math.PI + 0.62, 1.02]], '#3a332e'); sit.group.children.slice(2).forEach((q) => { q.visible = false }); sit.group.traverse((o) => { o.userData.moves = true }); s.add(sit.group)
  // the second lamp. It is yours
  const lamp = new THREE.Group(), brass = await prop('brass_diya_lantern', { macro: 0.2 }); brass.scale.setScalar(2.05); brass.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; const k = m.material as THREE.MeshStandardMaterial; if (o.name.includes('chain') || k.name.includes('flame')) m.visible = false; if (k.name.includes('glass')) { k.transparent = true; k.opacity = 0.25; k.emissive.set('#ff9a40'); k.emissiveIntensity = 1.4; m.castShadow = false } m.userData.moves = true }); lamp.add(brass)
  const fire = flame(0.42, 7); fire.position.y = 0.125; lamp.add(fire); const pl = new THREE.PointLight('#ffb573', 4, 16, 1.7); pl.position.set(0, 0.3, -0.05); lamp.add(pl); lamp.position.set(DOOR.x + 0.84, -0.16, -0.78); s.add(lamp); const pool = glowPool(5.5, '#ff9a48'); pool.position.set(lamp.position.x, -0.14, lamp.position.z); pool.visible = false; s.add(pool)
  // rocks and dead trees, so that walking has something to pass
  const L: THREE.Matrix4[] = [], stone = rock(), posts: [number, number, number][] = []
  for (let i = 0; i < 420; i++) { const q = r() * 6.283, d = 14 + Math.sqrt(r()) * 250, x = Math.sin(q) * d, z = -120 - Math.cos(q) * d * 0.9, k = 0.25 + r() ** 5 * 5.5; if (Math.hypot(x, z) < 11 || Math.hypot(x - GORGE.x, z - GORGE.z) < GORGE.R + 7 || Math.hypot(x - FIELD.x, z - FIELD.z) < FIELD.R + 8 || Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.R + 3 || (Math.abs(x) < 3 && z > -60 && z < 0) || Hill.top(x - hill.at.x, z - hill.at.z) > 1) continue; L.push(at(x, land(x, z) + k * 0.12, z, r() * 6, [k, k * (0.6 + r() * 0.7), k])); if (k > 0.7) posts.push([x, z, k * 0.92]) }
  s.add(many(stone, scanned('dark_rock_02', { tint: '#8d9096', cover: 0.6, coverCol: '#a7b2c0', macro: 0.6 }), L))
  const far = PLACES.map(([n, x, z, h, f]) => new Far(n, x, z, land(x, z) - 3, h, f)), biter = new Far('biter', 35, -320, -52, 204, true), jaw = new Far('jaw', 35, -320, -52, 204, true); for (const f of [...far, biter, jaw]) s.add(f.g)
  const haze = mist(Array.from({ length: 22 }, () => [(r() - 0.5) * 380, 1 + r() * 5, -40 - r() * 330, 60 + r() * 80, 7 + r() * 12] as [number, number, number, number, number]), '#52627c', 0.3), dust = new Drift(420, { color: '#ffd9a0', size: 0.016, box: [9, 4, 9], fall: 0.03, sway: 0.18, bright: 1 }).points, ash = new Drift(1100, { color: '#c4cfdd', size: 0.03, box: [40, 18, 40], fall: 0.4, sway: 0.6, bright: 0.8 }).points; haze.visible = ash.visible = false; s.add(haze, dust, ash)
  // your sword leans beside the door. You did not need it today
  const blade = new THREE.Mesh(kit.sword, scanned('metal_plate_02', { tint: '#b9b6b2', metal: 1, rough: 0.8, repeat: 1, macro: 0.9 })); kit.sword.computeBoundingBox(); { const b = kit.sword.boundingBox!, h = b.max.y - b.min.y; blade.position.set(DOOR.x - DOOR.w / 2 - 0.62, 0.02 - b.min.y * (1.32 / h), 0.34); blade.scale.setScalar(1.32 / h); blade.rotation.set(-0.2, 0.35, 0.05) } blade.castShadow = true; s.add(blade)
  let now = 1; const set = {
    blade, hill, sun, shards, far, biter, jaw, sit, lamp, fire, pl, pool, things, posts, haze, dust, ash, y, night: false, /** the lamp on the step: 1 burns, 0 is nearly out */ dim: 1,
    /** 0 is a warm evening, 1 is the last red light. */
    dusk(k: number) { between(w, GOLD, RED, k); sun.u.col.value.set('#ffd890').lerp(B.set('#ff6a34'), k); sun.u.k.value = 1 - 0.35 * k },
    /** k runs from one hour to the next. */
    hour(n: number, k: number) { between(w, HOUR[n], HOUR[Math.min(HOUR.length - 1, n + 1)], k) },
    async dark() { set.night = true; hill.snow(0.95); sun.m.visible = dust.visible = false; haze.visible = ash.visible = pool.visible = true; await w.setMood(NIGHT); w.sky.u.stars.value = 1.1; for (const f of [...far, biter, jaw]) { f.u.edge.value.set('#3a5078'); f.u.body.value.set('#04060b'); f.u.far.value = 0.3 } },
    tick(dt: number, time: number) { hill.tick(dt); shards.tick(dt); sit.tick(dt); for (const f of [...far, biter, jaw]) f.tick(dt); now += (set.dim - now) * (1 - Math.exp(-(set.dim < now ? 22 : 3) * dt)); const q = (0.92 + 0.08 * Math.sin(time * 11) * Math.sin(time * 7.3)) * now; (fire.material as THREE.ShaderMaterial).uniforms.p.value = 7 * now; pl.intensity = lamp.visible ? 5 * q : 0; (pool.material as THREE.ShaderMaterial).uniforms.p.value = lamp.visible ? 0.55 * q : 0 },
  }
  for (const f of [...far, biter, jaw]) { f.u.edge.value.set('#8a2614'); f.u.far.value = 0.1 }
  return set
}
export type Home = Awaited<ReturnType<typeof buildHome>>
