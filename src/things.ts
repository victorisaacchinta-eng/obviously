import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { model, tex } from './engine.js'
import { own } from './own.js'

// What stands and lies on the way up. Few things, all made or scanned one by one, all placed by hand, and each of them says that somebody was here.
let src: Record<string, THREE.Mesh[]> | null = null, mats: Record<string, THREE.MeshStandardMaterial> | null = null
export async function loadThings() {
  if (src) return; const o: Record<string, THREE.Mesh[]> = {}; (await model('things')).scene.traverse((q) => { const m = q as THREE.Mesh; if (m.isMesh) (o[m.name.split('_')[0]] ??= []).push(m) }); src = o; const surf = (t: string) => new THREE.MeshStandardMaterial({ map: tex(t + '_d', true), normalMap: tex(t + '_n'), roughnessMap: tex(t + '_r') }), sheet = Object.values(o).flat().find((m) => m.name.endsWith('props'))!.material as THREE.MeshStandardMaterial
  mats = {
    wood: own(surf('brown_planks_09'), { tint: '#7d6c60', sat: 0.4, val: 0.62, dirt: 0.85, wear: 0.5, wearCol: '#8d8a86', frost: 0.7, snow: 1, normal: 1.6 }), props: own(sheet, { sat: 0.5, val: 0.8, dirt: 0.8, wear: 0.3, frost: 0.55, snow: 1, normal: 1.4 }),
    bone: own(surf('worn_rock_natural_01'), { tint: '#cbbfa6', sat: 0.35, val: 1.5, dirt: 0.95, dirtCol: '#2a2016', wear: 0.55, wearCol: '#d8d0be', frost: 0.45, snow: 1, normal: 1.2, roughMul: 0.8 }), plate: own(surf('dark_rock_02'), { tint: '#77807c', sat: 0.4, val: 0.85, dirt: 0.8, wear: 0.75, wearCol: '#a5aaa4', frost: 0.45, snow: 1, normal: 1.1, roughMul: 0.72 }) }
}
/** The surfaces, for other places. */
export const surface = (n: 'wood' | 'props' | 'bone' | 'plate') => mats![n]
/** One shape of them, for other uses. */
export const shape = (n: string) => src![n][0].geometry
/** what, x, z, turned by, how big, leaning (x, z), sunk in by */
export type Spot = [string, number, number, number, number?, number?, number?, number?]
const O = new THREE.Object3D(); O.rotation.order = 'YXZ'
/** Everything in one place becomes at most four pieces, one for each material. y: the ground here. */
export function lay(list: Spot[], y: (x: number, z: number) => number, shadow = true) {
  const by: Record<string, THREE.BufferGeometry[]> = {}, g = new THREE.Group()
  for (const [n, x, z, a, k = 1, tx = 0, tz = 0, sunk = 0] of list) { O.position.set(x, y(x, z) - sunk, z); O.rotation.set(tx, a, tz); O.scale.setScalar(k); O.updateMatrix(); for (const m of src![n]) { const q = m.geometry.clone(); q.applyMatrix4(O.matrix); (by[m.name.split('_')[1]] ??= []).push(q) } }
  for (const k in by) { const m = new THREE.Mesh(mergeGeometries(by[k]), mats![k]); m.castShadow = shadow; m.receiveShadow = true; g.add(m) } return g
}
