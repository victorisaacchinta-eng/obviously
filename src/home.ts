import * as THREE from 'three'
import { air, at, flame, kit, many, mist, prop, scanned, seeded, smooth, Drift, type Mood, type World } from './engine.js'
import { MOODS, glowPool } from './sets.js'
import { buildRoom } from './room.js'
import { loadEye } from './eye.js'
import { Forest, loadTrees } from './trees.js'
import { loadRocks, rockGeo, rockMat, Scatter, tones } from './scatter.js'
import { GLOW, snowfield } from './snow.js'
import { loadGiant } from './giant.js'
import { lay, loadThings, type Spot } from './things.js'
import { HOUSE } from './lust.js'
import { Far, Hill, Eater, loadHeads, loadMaw, Shards, Sun, type Head } from './dragon.js'

// The house, the evening, and the valley behind it. The whole first minute happens in one place, so nothing has to load.
const V = THREE.Vector3
/** A warm evening. The only warm light for a long time. */
export const GOLD = MOODS.home
export const RED: Mood = { ...GOLD, skyTint: '#d8472c', skyGain: 0.62, sat: 1.0, horizon: 3.4, fog: '#4a1613', fogSun: '#e2562a', density: 0.0017, sun: '#ff5426', sunPower: 2.6, env: 0.1, exposure: 0.98, lift: '#080203', gain: '#ffeadf', bloom: 0.22, contrast: 1.18, final: 1.04 }
export const NIGHT: Mood = { ...GOLD, sky: 'self', turn: 0.385, skyTint: '#90a8d2', skyGain: 0.5, sat: 0.55, horizon: 5, fog: '#1d2c43', fogSun: '#7ca6e0', tight: 7, density: 0.0040, fall: 0.03, base: 0, sun: '#b9d0ff', sunPower: 4.1, sunDir: [-0.62, 0.36, -0.72], env: 0.42, exposure: 1.5, lift: '#02040a', gain: '#f8f9ff', bloom: 0.17, rays: 0.25, contrast: 1.22, final: 0.97 }
/** One hour later: the first blue. */
const step = (o: Partial<Mood>): Mood => ({ ...NIGHT, ...o })
export const HOUR: Mood[] = [NIGHT,
  step({ skyTint: '#9db8e6', skyGain: 0.68, sat: 0.62, fog: '#304766', fogSun: '#6d92c4', density: 0.0038, sun: '#c2d6fb', sunPower: 3.5, env: 0.5, exposure: 1.42, final: 0.98 }),
  step({ skyTint: '#a4c4f4', skyGain: 0.68, sat: 0.7, fog: '#3f5c84', fogSun: '#7597c4', density: 0.0033, sun: '#cbdcf8', sunPower: 3.2, env: 0.55, exposure: 1.36, final: 0.99 }),
  step({ skyTint: '#c2cbd8', skyGain: 0.86, sat: 0.55, fog: '#5c6c80', fogSun: '#8796a8', density: 0.0028, sun: '#dbe4ee', sunPower: 2.8, env: 0.55, exposure: 1.28, final: 1 }),
  step({ skyTint: '#c9b4e4', skyGain: 0.98, sat: 0.75, fog: '#6d6288', fogSun: '#a78cb4', density: 0.0024, sun: '#e9cfe9', sunPower: 2.6, env: 0.55, exposure: 1.24, final: 1 }),
  step({ skyTint: '#edbcc0', skyGain: 1.05, sat: 0.85, fog: '#8c6f80', fogSun: '#cf9690', density: 0.0022, sun: '#ffd6c8', sunPower: 2.8, env: 0.6, exposure: 1.2, final: 1 }),
  step({ skyTint: '#ffb896', skyGain: 1.12, sat: 1, fog: '#a4705f', fogSun: '#f0a070', density: 0.0019, sun: '#ffc79a', sunPower: 3.2, env: 0.62, exposure: 1.15, final: 1.02 }),
  step({ skyTint: '#ffd092', skyGain: 1.3, sat: 1.15, fog: '#c08e5c', fogSun: '#ffc878', density: 0.0017, sun: '#ffd8a2', sunPower: 3.9, env: 0.68, exposure: 1.1, final: 1.05 })]
/** In the belly: one red light behind the skin, and air like steam. */
export const GUT: Mood = step({ skyTint: '#401008', skyGain: 0.1, sat: 1, horizon: 1, fog: '#120505', fogSun: '#5e1d0e', tight: 3, density: 0.013, fall: 0.02, base: 0, sun: '#ffa878', sunPower: 2.3, env: 0.42, exposure: 1.25, contrast: 1.16, final: 1.02, lift: '#080101', gain: '#fff1e8', bloom: 0.22, rays: 0 })
/** Above the clouds: clear, cold and violet, with the moon right behind its head. And the same place when the first light comes. */
export const HIGH: Mood = step({ skyTint: '#a99ae0', skyGain: 0.52, sat: 0.7, horizon: 4.4, fog: '#3c3769', fogSun: '#9a86c8', tight: 6, density: 0.0011, fall: 0.10, base: -8, sun: '#d6d0ff', sunPower: 3.5, env: 0.36, exposure: 1.18, contrast: 1.24, final: 1 })
export const DAWN7: Mood = { ...HIGH, skyTint: '#f0a9b4', skyGain: 0.82, sat: 1, horizon: 4.2, fog: '#7d567c', fogSun: '#ffb488', tight: 5, sun: '#ffcfa6', sunPower: 3.6, env: 0.45, exposure: 1.06, contrast: 1.26, final: 1.06 }
/** In the theatre while everybody looks at you: gold, red, and one hard white light. And the same house when nobody looks: cold, grey, and no light at all. */
export const SHOW: Mood = step({ skyTint: '#201008', skyGain: 0.1, sat: 1, horizon: 1, fog: '#2a0f08', fogSun: '#6e3414', tight: 2, density: 0.010, fall: 0.02, base: 0, sun: '#fff1dc', sunPower: 7, sunDir: [0.12, 0.60, -0.79], env: 0.55, exposure: 1.18, contrast: 1.17, final: 1.05, lift: '#0a0302', gain: '#fff6ec', bloom: 0.22, rays: 0 })
export const EMPTY: Mood = { ...SHOW, fog: '#0a101c', fogSun: '#16243c', density: 0.017, sun: '#a9c4f0', sunPower: 0.4, env: 0.085, exposure: 1.25, contrast: 1.12, final: 0.62, lift: '#02050b', gain: '#e6eeff', bloom: 0.16 }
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
/** Snow that the wind has pushed together: long low backs, steep on one side. */
const drift = (x: number, z: number) => { const q = z * 0.42 + x * 0.13 + Math.sin(x * 0.09 + 1) * 1.7, s = Math.sin(q), k = 0.5 + 0.5 * Math.sin(x * 0.061 - z * 0.047); return (0.17 * (s > 0 ? s ** 1.6 : -((-s) ** 0.8) * 0.5) + 0.07 * Math.sin(q * 2.3 + x * 0.31)) * (0.35 + 0.9 * k) }
/** Wrath lives here: burnt ground. u points home. */
export const FIELD = { x: 108, z: -306, R: 19, ux: -0.333, uz: 0.943 }
/** Greed lives here: a gorge, a rock in the middle, one bridge. u points to the bridge, and home. */
export const GORGE = { x: 158, z: -176, P: 15, R: 35, y: 0.3, ux: -0.668, uz: 0.744 }
/** Envy lives here: black ice. u points home, across the long crack. */
export const LAKE = { x: -88, z: -322, R: 27, y: -1.2, ux: 0.70, uz: 0.714 }
/** The valley floor without the hill. Flat around the house, higher at the rim. */
/** The hole in the ground is only there when the place around it is built. */
export const PIT = { on: false, /** and the ground burns where the third head lives */ burn: false, /** and the lake is frozen where the fourth one fishes */ lake: false, /** and it is flat where the theatre stands */ show: false }
/** How far it is to the theatre, 0 inside. */
export const near8 = (x: number, z: number) => Math.hypot(Math.max(0, Math.abs(x - HOUSE.x) - 12), Math.max(0, Math.abs(z - HOUSE.z + 5) - 20))
export const land = (x: number, z: number, flat = false) => { const d = Math.hypot(x, z + 2), c = Math.hypot(x, z + 190), rim = smooth(215, 330, c); if (!flat && PIT.on && Math.hypot(x - GORGE.x, z - GORGE.z) < GORGE.R + 0.5) return -70; let h = -0.42 + noise(x, z) * smooth(12, 60, d) + drift(x, z) * smooth(3.5, 13, d) + rim * 34 + rim * Math.sin(x * 0.05) * Math.sin(z * 0.06) * 7; if (PIT.on) { const a = (x - GORGE.x) * GORGE.ux + (z - GORGE.z) * GORGE.uz - GORGE.R - 3, b = (x - GORGE.x) * GORGE.uz - (z - GORGE.z) * GORGE.ux, q = Math.hypot(Math.max(0, Math.abs(a) - 3), Math.max(0, Math.abs(b) - 2)); if (q < 11) h += (GORGE.y - 0.12 - h) * (1 - smooth(0, 11, q)) } /* the snow comes up to the first plank of the bridge */ if (PIT.show) { const q = near8(x, z); if (q < 16) return HOUSE.g + (h - HOUSE.g) * smooth(1, 16, q) } if (!PIT.lake) return h; const l = Math.hypot(x - LAKE.x, z - LAKE.z); return l > LAKE.R + 12 ? h : LAKE.y + (Math.max(h, LAKE.y + 0.35) - LAKE.y) * smooth(LAKE.R - 0.5, LAKE.R + 9, l) }
export const inside = (x: number, z: number) => x > ROOM.x0 && x < ROOM.x1 && z > -WALL - 0.12 && z < ROOM.z1
/** Which head stands where, and how high. Every one of them can be seen from the step. */
export const PLACES: [Head, number, number, number][] = [['Gluttony', -236, -92, 96], ['Lust', -214, -236, 178], ['Envy', -132, -318, 214], ['Pride', 46, -396, 268], ['Wrath', 152, -286, 168], ['Greed', 214, -186, 142]]

export async function buildHome(w: World) {
  const s = w.scene, r = seeded(17); await w.setMood(GOLD); GLOW.value = 0.95; await Promise.all([w.skyTex('self'), w.env('self'), loadRocks(), loadEye(), loadTrees(), loadHeads(), loadGiant(), loadThings(), loadMaw()]) // the night is ready before anyone needs it
  const hill = new Hill(), sun = new Sun(27), shards = new Shards(), y = (x: number, z: number) => (inside(x, z) ? 0 : Math.hypot(x - GORGE.x, z - GORGE.z) < GORGE.R + 1.2 ? GORGE.y : Math.abs(x - STEP.x) < 1.75 && z > -1.75 && z < 0 ? -0.16 : Math.max(land(x, z), hill.y(x, z))); s.add(hill.g, sun.m, shards.g)
  // the ground
  const g = new THREE.PlaneGeometry(2, 2, 230, 230); { const p = g.attributes.position, far = (a: number, near: number, all: number) => Math.sign(a) * (Math.abs(a) * near + Math.abs(a) ** 3 * (all - near)); for (let i = 0; i < p.count; i++) { const x = far(p.getX(i), 46, 385), z = -62 - far(p.getY(i), 84, 510); const gd = Math.hypot(x - GORGE.x, z - GORGE.z) - GORGE.R; p.setXYZ(i, x, PIT.on && gd < 7 ? -200 : PIT.on && gd < 25 ? land(x, z, true) - 0.6 : land(x, z) - (PIT.burn ? 0.55 * (1 - smooth(FIELD.R - 4, FIELD.R + 7, Math.hypot(x - FIELD.x, z - FIELD.z))) : 0) - (PIT.lake ? 1.6 * (1 - smooth(LAKE.R - 3, LAKE.R + 1.5, Math.hypot(x - LAKE.x, z - LAKE.z))) : 0), z) } // small squares where you walk, big ones where nobody goes
    g.computeVertexNormals(); g.userData.ground = true }
  const earth = new THREE.Mesh(g, snowfield()); earth.receiveShadow = true; s.add(earth)
  // on the lower settings the ground has a quarter of its triangles
  const fine = g.index!, S = 231, rough: number[] = []; for (let j = 0; j < S - 1; j += 2) for (let i = 0; i < S - 1; i += 2) { const a = j * S + i, b = a + 2, c = a + 2 * S, d = c + 2; rough.push(a, c, b, c, d, b) } const whole = (l: ArrayLike<number>) => { if (!PIT.on) return new THREE.BufferAttribute(new Uint32Array(l), 1); const p = g.attributes.position, o: number[] = []; for (let i = 0; i < l.length; i += 3) if (p.getY(l[i]) > -99 && p.getY(l[i + 1]) > -99 && p.getY(l[i + 2]) > -99) o.push(l[i], l[i + 1], l[i + 2]); return new THREE.BufferAttribute(new Uint32Array(o), 1) }, coarse = whole(rough), solid7 = whole(fine.array); let was = -1
  // the house, with everything that lies around in it
  const T = { x: 1.3, y: 0.744, z: 2.27 }, room = await buildRoom(w, T), { things, sitter } = room; sitter.place(1.94, 0, 3.0, Math.PI + 0.62)
  // the second lamp. It is yours
  const lamp = new THREE.Group(), brass = await prop('brass_diya_lantern', { macro: 0.2 }); brass.scale.setScalar(2.05); brass.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; const k = m.material as THREE.MeshStandardMaterial; if (o.name.includes('chain') || k.name.includes('flame')) m.visible = false; if (k.name.includes('glass')) { k.transparent = true; k.opacity = 0.25; k.emissive.set('#ff9a40'); k.emissiveIntensity = 1.4; m.castShadow = false } m.userData.moves = true }); lamp.add(brass)
  const fire = flame(0.42, 7); fire.position.y = 0.125; lamp.add(fire); const pl = new THREE.PointLight('#ffb573', 4, 16, 1.7); pl.position.set(0, 0.3, -0.05); lamp.add(pl); lamp.position.set(DOOR.x + 0.86, 0.028, -0.4); s.add(lamp); const pool = glowPool(5.5, '#ff9a48'); pool.position.set(lamp.position.x, 0.05, lamp.position.z); pool.visible = false; s.add(pool)
  // rocks and dead trees, so that walking has something to pass
  const L: THREE.Matrix4[][] = [[], [], []], posts: [number, number, number][] = []
  for (let i = 0; i < 420; i++) { const q = r() * 6.283, d = 14 + Math.sqrt(r()) * 250, x = Math.sin(q) * d, z = -120 - Math.cos(q) * d * 0.9, k = 0.25 + r() ** 5 * 5.5; if (Math.hypot(x, z) < 11 || Math.hypot(x - GORGE.x, z - GORGE.z) < GORGE.R + 7 || Math.hypot(x - FIELD.x, z - FIELD.z) < FIELD.R + 8 || (PIT.show && near8(x, z) < 7) || (Math.abs(x) < 3 && z > -60 && z < 0) || Hill.top(x - hill.at.x, z - hill.at.z) > 1) continue; L[i % 3].push(at(x, land(x, z) + k * 0.02, z, r() * 6, [k * 1.15, k * (0.9 + r() * 0.8), k * 1.15], (r() - 0.5) * 0.3, (r() - 0.5) * 0.3)); if (k > 0.7) posts.push([x, z, k * 0.92]) }
  const rocks = L.map((q, i) => new Scatter([{ geo: rockGeo(i, 0), mat: rockMat(i), far: 20, shadow: true }, { geo: rockGeo(i, 1), mat: rockMat(i), far: 90, shadow: true }, { geo: rockGeo(i, 2), mat: rockMat(i), far: 900 }], q, tones(q.length, r))); for (const q of rocks) { q.tick(0, 0, true); s.add(q.g) }
  // groups of firs in the valley. They leave the way free, and show how far away things are
  const W: THREE.Matrix4[] = [], groups: [number, number, number, number][] = [[-19, -27, 9, 9], [21, -34, 10, 10], [-27, -80, 11, 11], [38, -78, 15, 12], [-62, -30, 18, 13], [66, -44, 18, 14], [-134, -50, 18, 14], [74, -118, 16, 9], [-30, 26, 12, 8], [34, 22, 14, 9], [-128, -150, 26, 14], [16, -262, 24, 12]]
  for (const [gx, gz, R, n] of groups) for (let i = 0, t = 0; i < n && t < 90; t++) { const a = r() * 6.283, d = Math.sqrt(r()) * R, x = gx + Math.cos(a) * d, z = gz + Math.sin(a) * d; if (W.some((q) => Math.hypot(q.elements[12] - x, q.elements[14] - z) < 2.6) || Math.hypot(x - GORGE.x, z - GORGE.z) < GORGE.R + 9 || Math.hypot(x - FIELD.x, z - FIELD.z) < FIELD.R + 10 || (PIT.show && near8(x, z) < 6) || Hill.top(x - hill.at.x, z - hill.at.z) > 2) continue; const k = 6 + r() * r() * 9, f = 0.95 + r() * 0.45; W.push(at(x, land(x, z) - 0.3, z, r() * 6, [k * f, k, k * f], (r() - 0.5) * 0.1, (r() - 0.5) * 0.1)); posts.push([x, z, 0.2 + k * 0.025]); i++ }
  const wood = new Forest(W, r, hill.you, { value: 0 }); s.add(wood.g)
  // somebody lived here before you: a fence that sinks into the snow, a cart that never got home, stumps, and an axe
  const LEFT: Spot[] = [['fence0', -7.5, -23.2, 1.66], ['fence1', -8.2, -29.8, 1.5, 1, 0.05], ['fence2', -9.3, -36.6, 1.62, 1, -0.06, 0, 0.3], ['fence1', 7.2, -46.5, 1.32, 1, 0.08, 0, 0.42], ['fence2', 8.9, -53, 1.4, 1, 0, 0.05, 0.6], ['cart', 4.4, -61, 2.25, 1, 0.03, -0.07, 0.12], ['stump0', 6.2, -30.4, 0.6], ['stump1', 10.4, -33.6, 2.2, 1.15], ['stump1', -6.4, -45.5, 4, 0.9], ['stump1', -9.8, -58, 1, 1.2]], left = lay(LEFT, (x, z) => land(x, z)); s.add(left); posts.push([4.4, -61, 1.5], [6.2, -30.4, 0.75], [10.4, -33.6, 0.8], [-6.4, -45.5, 0.7], [-9.8, -58, 0.85])
  const far = PLACES.map(([n, x, z, h]) => new Far(n, x, z, land(x, z) - 3, h)), eater = new Eater(sun.m.position); for (const f of [...far, eater]) s.add(f.g); { const m = snowfield({ rock: 1, thin: 0.85 }); for (const f of far) f.root(land, m) }
  const haze = mist(Array.from({ length: 22 }, () => [(r() - 0.5) * 380, 1 + r() * 5, -40 - r() * 330, 60 + r() * 80, 7 + r() * 12] as [number, number, number, number, number]), '#52627c', 0.3), dust = new Drift(420, { color: '#ffd9a0', size: 0.016, box: [9, 4, 9], fall: 0.03, sway: 0.18, bright: 1 }).points, ash = new Drift(1100, { color: '#c4cfdd', size: 0.03, box: [40, 18, 40], fall: 0.4, sway: 0.6, bright: 0.8 }).points; haze.visible = ash.visible = false; s.add(haze, dust, ash)
  // your sword leans beside the door. You did not need it today
  const blade = new THREE.Mesh(kit.sword, scanned('metal_plate_02', { tint: '#b9b6b2', metal: 1, rough: 0.8, repeat: 1, macro: 0.9 })); kit.sword.computeBoundingBox(); { const b = kit.sword.boundingBox!, h = b.max.y - b.min.y; blade.position.set(DOOR.x - DOOR.w / 2 - 0.62, 0.02 - b.min.y * (1.32 / h), 0.34); blade.scale.setScalar(1.32 / h); blade.rotation.set(-0.2, 0.35, 0.05) } blade.castShadow = true; s.add(blade)
  let shown = true; let now = 1; const set = {
    blade, hill, sun, shards, far, eater, room, sitter, lamp, fire, pl, pool, things, posts, haze, dust, ash, y, night: false, /** nobody is here now */ off: false, /** the lamp on the step: 1 burns, 0 is nearly out */ dim: 1,
    /** 0 is a warm evening, 1 is the last red light. */
    dusk(k: number) { between(w, GOLD, RED, k); sun.u.col.value.set('#ffd890').lerp(B.set('#ff6a34'), k); sun.u.k.value = 1 - 0.35 * k },
    /** k runs from one hour to the next. */
    hour(n: number, k: number) { between(w, HOUR[n], HOUR[Math.min(HOUR.length - 1, n + 1)], k) },
    async dark() { set.night = true; room.night(); GLOW.value = 0.5; hill.snow(0.95); sun.m.visible = dust.visible = false; haze.visible = ash.visible = pool.visible = true; await w.setMood(NIGHT); w.sky.u.stars.value = 1.1; },
    /** At night the moon stands behind the hill, so the house throws its shadow away from you. When it is behind the camera, nobody needs it. */
    hideHouse(c: THREE.PerspectiveCamera) { let on = true; if (set.night && c.position.z < -1.6) { const e = c.matrixWorld.elements, p = c.position; on = -e[8] * ((e[8] < 0 ? 8 : -7) - p.x) - e[9] * ((e[9] < 0 ? 9 : -1) - p.y) - e[10] * ((e[10] < 0 ? 10 : -1.4) - p.z) > 0 } if (on === shown) return; shown = on; room.g.traverse((m) => { if ((m as THREE.Mesh).isMesh) { m.userData.lay ??= m.layers.mask; m.layers.mask = on ? (m.userData.lay as number) : 0 } }) },
    tick(dt: number, time: number) { if (set.off) return; set.hideHouse(w.cam); if (w.level !== was) { was = w.level; g.setIndex(was > 1 ? coarse : solid7) } hill.tick(dt); shards.tick(dt); room.tick(time); const d = [1, 1, 0.8, 0.62, 0.45, 0.35][w.level] ?? 0.35, f7 = [1, 0.85, 0.62, 0.45, 0.34, 0.26][w.level] ?? 0.26, e = w.cam.position; for (const q of rocks) { q.detail = d; q.tick(e.x, e.z) } hill.wood.tick(e.x - hill.at.x, e.z - hill.at.z, f7); wood.tick(e.x, e.z, f7); for (const f of far) f.tick(dt); eater.tick(dt); now += (set.dim - now) * (1 - Math.exp(-(set.dim < now ? 22 : 3) * dt)); const q = (0.92 + 0.08 * Math.sin(time * 11) * Math.sin(time * 7.3)) * now; (fire.material as THREE.ShaderMaterial).uniforms.p.value = 7 * now; pl.intensity = lamp.visible ? 5 * q : 0; (pool.material as THREE.ShaderMaterial).uniforms.p.value = lamp.visible ? 0.55 * q : 0 },
  }
  return set
}
export type Home = Awaited<ReturnType<typeof buildHome>>
