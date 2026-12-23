import * as THREE from 'three'
import { bake, model } from './engine.js'
import { own } from './own.js'

/** Many copies of one thing, over a whole valley. What is near gets all its detail, what is far gets a few triangles. */
export class Scatter {
  g = new THREE.Group(); private m: THREE.InstancedMesh[] = []; private x = 1e9; private z = 1e9; /** how far the finer versions reach: 1 on High */ detail = 1; private was = 1; private at: Float32Array
  /** levels: geometry, material, how far away it is still used (metres), and whether it throws a shadow. tone: a little brighter, darker, warmer or colder, so no two are alike */
  private shade: THREE.InstancedMesh | null = null; private reach = 0
  constructor(private levels: { geo: THREE.BufferGeometry; mat: THREE.Material; far: number; shadow?: boolean }[], private list: THREE.Matrix4[], private tone?: THREE.Color[], private step = 3, /** one light shape that throws the shadow for all levels, and how far */ shade?: { geo: THREE.BufferGeometry; mat: THREE.Material; far: number }) {
    this.at = new Float32Array(list.length * 2); list.forEach((q, i) => { this.at[i * 2] = q.elements[12]; this.at[i * 2 + 1] = q.elements[14] })
    for (const l of levels) { const m = new THREE.InstancedMesh(l.geo, l.mat, list.length); m.castShadow = !!l.shadow; m.receiveShadow = true; m.frustumCulled = false; m.count = 0; if (tone) m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(list.length * 3).fill(1), 3); this.m.push(m); this.g.add(m) }
    if (shade) { const m = (this.shade = new THREE.InstancedMesh(shade.geo, shade.mat, list.length)); m.castShadow = true; m.frustumCulled = false; m.count = 0; m.renderOrder = -2; this.reach = shade.far; this.g.add(m) }
  }
  /** x, z: where the eye is, in the space of the list. */
  tick(x: number, z: number, force = false) {
    if (!force && this.was === this.detail && Math.hypot(x - this.x, z - this.z) < this.step) return; this.was = this.detail; this.x = x; this.z = z; const n = this.m.map(() => 0)
    for (let i = 0; i < this.list.length; i++) { const d = Math.hypot(this.at[i * 2] - x, this.at[i * 2 + 1] - z); let k = 0; while (k < this.levels.length - 1 && d > this.levels[k].far * this.detail) k++; if (d > this.levels[k].far) continue; const m = this.m[k], j = n[k]++; m.setMatrixAt(j, this.list[i]); if (this.tone) m.setColorAt(j, this.tone[i]) }
    if (this.shade) { let s = 0; for (let i = 0; i < this.list.length; i++) if (Math.hypot(this.at[i * 2] - x, this.at[i * 2 + 1] - z) < this.reach * this.detail) this.shade.setMatrixAt(s++, this.list[i]); this.shade.count = s; this.shade.visible = s > 0; this.shade.instanceMatrix.needsUpdate = true }
    this.m.forEach((m, k) => { m.count = n[k]; m.visible = n[k] > 0; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true })
  }
  /** No more shadows: what falls over has none that fits. */
  calm() { for (const m of this.m) m.castShadow = false; if (this.shade) this.shade.castShadow = false }
}
/** Brightness and warmth for one copy. */
export function tones(n: number, r: () => number, lo = 0.74, hi = 1.22) { return Array.from({ length: n }, () => { const k = lo + (hi - lo) * r(), w = (r() - 0.5) * 0.07; return new THREE.Color(k * (1 + w), k, k * (1 - w)) }) }

// three rocks, scanned from real ones, in three sizes of detail
let parts: { geo: THREE.BufferGeometry[]; mat: THREE.MeshStandardMaterial }[] | null = null
export async function loadRocks() {
  if (parts) return; const g = (await model('rocks')).scene, out: { geo: THREE.BufferGeometry[]; mat: THREE.MeshStandardMaterial }[] = [0, 1, 2].map(() => ({ geo: [], mat: null as never })); g.updateMatrixWorld(true)
  g.traverse((o) => { const m = o as THREE.Mesh, k = /^r(\d)_(\d)/.exec(o.name); if (!m.isMesh || !k) return; const q = out[+k[1]]; q.geo[+k[2]] = bake(m); q.mat ??= own(m.material as THREE.MeshStandardMaterial, { tint: '#b4b8c0', sat: 0.3, val: 0.72, dirt: 0.75, wear: 0.35, frost: 0.5, snow: 1, normal: 1.5 }) }); parts = out
}
export const rockGeo = (i: number, detail = 0) => parts![i % 3].geo[detail]
export const rockMat = (i: number) => parts![i % 3].mat
