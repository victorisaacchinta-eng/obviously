import * as THREE from 'three'

// Nobody walks through stone. The walls are not placed by hand: every triangle that stands between
// knee and head height darkens the ground under it, and the player is kept a shoulder's width away
// from anything dark. A second map, at the height of the camera, keeps the eye out of the stone too.

const S = 0.125 // metres per cell
type Poly = [number, number, number][]
/** The part of a polygon on one side of a height. */
function cut(p: Poly, y: number, above: boolean): Poly {
  const out: Poly = []
  for (let i = 0; i < p.length; i++) {
    const a = p[i], b = p[(i + 1) % p.length], ia = above ? a[1] >= y : a[1] <= y, ib = above ? b[1] >= y : b[1] <= y
    if (ia) out.push(a)
    if (ia !== ib) { const t = (y - a[1]) / (b[1] - a[1]); out.push([a[0] + (b[0] - a[0]) * t, y, a[2] + (b[2] - a[2]) * t]) }
  }
  return out
}
class Layer {
  solid: Uint8Array; far: Float32Array
  constructor(public x0: number, public z0: number, public w: number, public h: number) { this.solid = new Uint8Array(w * h); this.far = new Float32Array(w * h) }
  private dot(i: number, j: number) { if (i >= 0 && j >= 0 && i < this.w && j < this.h) this.solid[j * this.w + i] = 1 }
  /** Darken every cell a flat shape touches: along its edges, and inside it. */
  fill(p: Poly) {
    if (p.length < 2) return; let lo = Infinity, hi = -Infinity
    const q = p.map(([x, , z]) => { const v = [(x - this.x0) / S, (z - this.z0) / S]; lo = Math.min(lo, v[1]); hi = Math.max(hi, v[1]); return v })
    for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length], n = Math.max(1, Math.ceil(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])) * 1.5)); if (n > 4000) continue; for (let k = 0; k <= n; k++) this.dot(Math.floor(a[0] + ((b[0] - a[0]) * k) / n), Math.floor(a[1] + ((b[1] - a[1]) * k) / n)) }
    for (let j = Math.max(0, Math.floor(lo)); j <= Math.min(this.h - 1, Math.floor(hi)); j++) {
      const y = j + 0.5; let l = Infinity, r = -Infinity
      for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length]; if (a[1] <= y === b[1] <= y) continue; const x = a[0] + ((y - a[1]) / (b[1] - a[1])) * (b[0] - a[0]); l = Math.min(l, x); r = Math.max(r, x) }
      for (let i = Math.max(0, Math.floor(l)); i <= Math.min(this.w - 1, Math.floor(r)); i++) this.dot(i, j)
    }
  }
  /** How far each cell is from anything solid, in metres. Two sweeps are close enough. */
  measure() {
    const { w, h, far: d } = this, D = Math.SQRT2 * S; for (let i = 0; i < d.length; i++) d[i] = this.solid[i] ? 0 : 99
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = j * w + i; let v = d[k]; if (i) v = Math.min(v, d[k - 1] + S); if (j) { v = Math.min(v, d[k - w] + S); if (i) v = Math.min(v, d[k - w - 1] + D); if (i < w - 1) v = Math.min(v, d[k - w + 1] + D) } d[k] = v }
    for (let j = h - 1; j >= 0; j--) for (let i = w - 1; i >= 0; i--) { const k = j * w + i; let v = d[k]; if (i < w - 1) v = Math.min(v, d[k + 1] + S); if (j < h - 1) { v = Math.min(v, d[k + w] + S); if (i) v = Math.min(v, d[k + w - 1] + D); if (i < w - 1) v = Math.min(v, d[k + w + 1] + D) } d[k] = v }
  }
  at(x: number, z: number) {
    const a = (x - this.x0) / S - 0.5, b = (z - this.z0) / S - 0.5, i = Math.floor(a), j = Math.floor(b); if (i < 0 || j < 0 || i >= this.w - 1 || j >= this.h - 1) return 99
    const u = a - i, v = b - j, k = j * this.w + i, d = this.far; return (d[k] * (1 - u) + d[k + 1] * u) * (1 - v) + (d[k + this.w] * (1 - u) + d[k + this.w + 1] * u) * v
  }
}

export class Walls {
  low: Layer | null = null; high: Layer | null = null
  clear() { this.low = this.high = null }
  /** Reads the scene. Anything drawn with a solid stone, metal or cloth material counts, apart from what is marked as moving. */
  build(scene: THREE.Scene, box: { minX: number; maxX: number; minZ: number; maxZ: number }, ground: (x: number, z: number) => number) {
    const M = 1.5, w = Math.ceil((box.maxX - box.minX + M * 2) / S), h = Math.ceil((box.maxZ - box.minZ + M * 2) / S), low = new Layer(box.minX - M, box.minZ - M, w, h), high = new Layer(box.minX - M, box.minZ - M, w, h)
    const m4 = new THREE.Matrix4(), ball = new THREE.Sphere(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(); scene.updateMatrixWorld()
    const one = (g: THREE.BufferGeometry, m: THREE.Matrix4) => {
      if (!g.boundingSphere) g.computeBoundingSphere(); ball.copy(g.boundingSphere!).applyMatrix4(m); if (ball.center.x + ball.radius < box.minX - M || ball.center.x - ball.radius > box.maxX + M || ball.center.z + ball.radius < box.minZ - M || ball.center.z - ball.radius > box.maxZ + M) return
      const p = g.attributes.position, ix = g.index, n = ix ? ix.count : p.count
      for (let i = 0; i < n; i += 3) {
        a.fromBufferAttribute(p, ix ? ix.getX(i) : i).applyMatrix4(m); b.fromBufferAttribute(p, ix ? ix.getX(i + 1) : i + 1).applyMatrix4(m); c.fromBufferAttribute(p, ix ? ix.getX(i + 2) : i + 2).applyMatrix4(m)
        const x0 = Math.min(a.x, b.x, c.x), x1 = Math.max(a.x, b.x, c.x), z0 = Math.min(a.z, b.z, c.z), z1 = Math.max(a.z, b.z, c.z); if (x1 < box.minX - M || x0 > box.maxX + M || z1 < box.minZ - M || z0 > box.maxZ + M) continue
        const y0 = Math.min(a.y, b.y, c.y), y1 = Math.max(a.y, b.y, c.y), g0 = ground(Math.max(box.minX, Math.min(box.maxX, (x0 + x1) / 2)), Math.max(box.minZ, Math.min(box.maxZ, (z0 + z1) / 2))), t: Poly = [[a.x, a.y, a.z], [b.x, b.y, b.z], [c.x, c.y, c.z]]
        if (y1 > g0 + 0.38 && y0 < g0 + 1.7) low.fill(cut(cut(t, g0 + 0.38, true), g0 + 1.7, false))
        if (y1 > g0 + 1.55 && y0 < g0 + 3.3) high.fill(cut(cut(t, g0 + 1.55, true), g0 + 3.3, false))
      }
    }
    const walk = (o: THREE.Object3D) => {
      if (!o.visible || o.userData.moves) return
      const q = o as THREE.InstancedMesh; if (q.isMesh && !(o as unknown as THREE.SkinnedMesh).isSkinnedMesh) { const k = (Array.isArray(q.material) ? q.material[0] : q.material) as THREE.MeshStandardMaterial; if (k.isMeshStandardMaterial && !k.transparent && !q.geometry.userData.ground) { if (q.isInstancedMesh) for (let i = 0; i < q.count; i++) { q.getMatrixAt(i, m4); one(q.geometry, m4.premultiply(q.matrixWorld)) } else one(q.geometry, q.matrixWorld) } }
      for (const k of o.children) walk(k)
    }
    walk(scene); low.measure(); high.measure(); this.low = low; this.high = high
  }
  /** Out of the stone, by the shortest way. */
  push(x: number, z: number, r: number): [number, number] {
    const L = this.low; if (!L) return [x, z]
    for (let n = 0; n < 4; n++) { const d = L.at(x, z); if (d >= r) break; const e = S, gx = L.at(x + e, z) - L.at(x - e, z), gz = L.at(x, z + e) - L.at(x, z - e), l = Math.hypot(gx, gz); if (l < 1e-4) break; x += (gx / l) * (r - d); z += (gz / l) * (r - d) }
    return [x, z]
  }
  /** One move, in small steps, so nothing is fast enough to jump through a wall. */
  slide(x: number, z: number, nx: number, nz: number, r: number): [number, number] {
    if (!this.low) return [nx, nz]; const n = Math.max(1, Math.ceil(Math.hypot(nx - x, nz - z) / 0.09)), sx = (nx - x) / n, sz = (nz - z) / n
    for (let i = 0; i < n; i++) { const [a, b] = this.push(x + sx, z + sz, r); if (this.low.at(a, b) < r * 0.55) break; x = a; z = b }
    return [x, z]
  }
  /** How far the eye may go from the head before it meets stone. */
  see(x: number, z: number, tx: number, tz: number): number {
    const H = this.high; if (!H) return 1; const l = Math.hypot(tx - x, tz - z), n = Math.ceil(l / 0.1); for (let i = 1; i <= n; i++) if (H.at(x + ((tx - x) * i) / n, z + ((tz - z) * i) / n) < 0.24) return Math.max(0.16, (i - 1.5) / n); return 1
  }
}
