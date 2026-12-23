import * as THREE from 'three'
import { seeded, tex } from './engine.js'
import { own, type Own } from './own.js'

const V = THREE.Vector3
type U = Record<string, { value: unknown }>
/** Bends a surface on the graphics card, and its shadow with it. code: GLSL that changes `transformed` and `objectNormal`. */
export function bend(mesh: THREE.Mesh, m: THREE.MeshStandardMaterial, u: U, head: string, code: string, key: string) {
  const was = m.onBeforeCompile, k = m.customProgramCacheKey.call(m), put = (sh: { vertexShader: string; uniforms: U }) => { Object.assign(sh.uniforms, u); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + head).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + code) }
  m.onBeforeCompile = (sh, r) => { was.call(m, sh, r); put(sh); sh.vertexShader = sh.vertexShader.replace('#include <beginnormal_vertex>', '').replace('#include <defaultnormal_vertex>', '').replace('#include <normal_vertex>', '').replace('#include <begin_vertex>', '#include <beginnormal_vertex>\n#include <begin_vertex>').replace('#include <project_vertex>', '#include <defaultnormal_vertex>\n#include <normal_vertex>\n#include <project_vertex>') }
  m.customProgramCacheKey = () => k + key; const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); d.onBeforeCompile = (sh) => { put(sh); if (code.includes('_cav')) sh.vertexShader = 'attribute vec4 _cav;\n' + sh.vertexShader; sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', 'vec3 objectNormal=normal;\n#include <begin_vertex>') }; d.customProgramCacheKey = () => 'depth' + key
  mesh.material = m; mesh.customDepthMaterial = d; mesh.frustumCulled = false; mesh.userData.moves = true
}
const scale = (n: string, s = false) => { const t = tex(n, s).clone(); t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping; t.anisotropy = 8; t.needsUpdate = true; return t }
/** A long neck with real scales, skin in folds, a ridge of horns, and a ruff where the head begins. It runs along a curve through four points. */
export class Neck {
  mesh: THREE.Mesh; readonly m: THREE.MeshStandardMaterial; readonly p = [new V(), new V(), new V(), new V()]; /** which way the back looks */ readonly back = new V(0, 0, -1); /** 1 normal, more is thicker in the middle */ readonly fat = { value: 0 }; private a = new V(); private b = new V()
  /** r0, r1: how thick at the ground and at the head, in metres. rings, round: how finely. long: about how long it gets, for the scales. */
  constructor(o: { r0: number; r1: number; rings?: number; round?: number; long?: number; seed?: number; ruff?: number; look?: Own }) {
    const N = o.rings ?? 96, R = o.round ?? 28, L = o.long ?? 44, r = seeded(o.seed ?? 3), J = Array.from({ length: (N + 1) * R }, () => r()), pos: number[] = [], nor: number[] = [], uv: number[] = [], sh: number[] = [], cav: number[] = [], idx: number[] = [], ruff = o.ruff ?? 1
    for (let i = 0; i <= N; i++) { const k = i / N, f = 1 - ((i / 5) % 1), rad = o.r0 + (o.r1 - o.r0) * k ** 0.8
      for (let j = 0; j <= R; j++) { const a = (j / R) * Math.PI * 2, jj = j % R, spine = Math.abs(jj - Math.round(R * 0.25)), end = N - i; let q = rad * (0.9 + 0.17 * f ** 0.7 + 0.03 * Math.sin(a * 3 + i * 0.35) + 0.05 * (J[i * R + jj] - 0.5)), fwd = 0, ao = 120 + 110 * f, horn = 0
        if (i % 5 === 2 && end > 9 && spine <= 1) { horn = spine ? 0.12 : 0.85; q += rad * horn * (0.8 + 0.4 * J[i * R]); fwd = spine ? 0 : -rad * 0.35 } else if (i % 5 === 4 && end > 9 && Math.abs(spine - 4) < 1) { horn = 0.35; q += rad * 0.3 }
        if (ruff && end <= 6 && end >= 3) { const big = jj % 2, s = end === 4 ? 1 : end === 5 ? 0.45 : 0.3; q += rad * ruff * s * (0.22 + big * (0.4 + 0.5 * J[jj])); fwd += end === 4 ? rad * ruff * (0.15 + big * (0.5 + 0.6 * J[jj + 3])) : 0; horn = big * s }
        pos.push(Math.cos(a) * q, k, -Math.sin(a) * q); nor.push(Math.cos(a), 0, -Math.sin(a)); uv.push((j / R) * 5, (k * L) / 3.4); sh.push(fwd); cav.push(ao, 128 + horn * 127, horn > 0.3 ? 51 : 0, 255); if (i < N && j < R) { const A = i * (R + 1) + j, B = A + R + 1; idx.push(A, A + 1, B, B, A + 1, B + 1) } } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('fwd', new THREE.Float32BufferAttribute(sh, 1)); g.setAttribute('_cav', new THREE.BufferAttribute(new Uint8Array(cav), 4, true)); g.setIndex(idx)
    // the normals see the folds: worked out once on the straight neck
    { const w = g.clone(), P = w.attributes.position as THREE.BufferAttribute; for (let i = 0; i < P.count; i++) P.setY(i, P.getY(i) * L + sh[i]); w.computeVertexNormals(); const Q = w.attributes.normal, T = g.attributes.normal as THREE.BufferAttribute; for (let i = 0; i <= N; i++) { const A = i * (R + 1), B = A + R; const x = Q.getX(A) + Q.getX(B), y = Q.getY(A) + Q.getY(B), z = Q.getZ(A) + Q.getZ(B), l = Math.hypot(x, y, z) || 1; for (const c of [A, B]) Q.setXYZ(c, x / l, y / l, z / l) } T.copyArray(Q.array); T.needsUpdate = true }
    this.m = own(new THREE.MeshStandardMaterial({ map: scale('scales_d', true), normalMap: scale('scales_n') }), { sat: 0.35, val: 0.62, tint: '#a8aeb0', dirt: 0.95, wear: 0.5, wearCol: '#b9ad92', frost: 0.12, snow: 0.35, slip: 0.2, normal: 1.6, rim: 1.4, roughMul: 0.75, regs: [['#ffffff', 1, 0], ['#d8cdb4', 0.7, 0]], ...o.look }); this.m.side = THREE.DoubleSide; this.mesh = new THREE.Mesh(g, this.m); this.mesh.castShadow = this.mesh.receiveShadow = true
    bend(this.mesh, this.m, { nP: { value: this.p }, nB: { value: this.back }, nF: this.fat }, 'uniform vec3 nP[4],nB; uniform float nF; attribute float fwd; vec3 nAt(float k){ float a=1.-k; return nP[0]*a*a*a+nP[1]*3.*a*a*k+nP[2]*3.*a*k*k+nP[3]*k*k*k; } vec3 nTo(float k){ float a=1.-k; return normalize((nP[1]-nP[0])*a*a+(nP[2]-nP[1])*2.*a*k+(nP[3]-nP[2])*k*k); }',
      ` { float k=position.y; vec3 T_=nTo(k), S_=normalize(cross(T_,nB)), B_=cross(S_,T_); float w_=1.+nF*.4*sin(3.1416*k); transformed=nAt(k)+(S_*position.x-B_*position.z)*w_+T_*fwd; objectNormal=normalize(S_*normal.x+T_*normal.y-B_*normal.z); }`, '|neck')
  }
  /** Where it is at k (0 ground, 1 head), and which way it runs there. */
  at(k: number, o: THREE.Vector3, dir?: THREE.Vector3) { const [A, B, C, D] = this.p, a = 1 - k; o.set(0, 0, 0).addScaledVector(A, a * a * a).addScaledVector(B, 3 * a * a * k).addScaledVector(C, 3 * a * k * k).addScaledVector(D, k * k * k); if (dir) { dir.set(0, 0, 0).addScaledVector(this.a.subVectors(B, A), a * a).addScaledVector(this.b.subVectors(C, B), 2 * a * k).addScaledVector(this.a.subVectors(D, C), k * k).normalize() } return o }
}
