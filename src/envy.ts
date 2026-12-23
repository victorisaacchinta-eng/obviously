import * as THREE from 'three'
import { air, at, FOG, many, seeded, weather } from './engine.js'
import type { Figure } from './figure.js'
import { LAKE, land } from './home.js'

// Envy. Wet black glass on a frozen lake. It has no face and no shape of its own, so it wears yours, and it is one beat late.
const V = THREE.Vector3, up = new V(0, 1, 0)

/** Dark ice. White lines run through it, and the lamp shines into it. */
function iceMat(o: { thin?: boolean; ribbon?: boolean } = {}) {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, uniforms: { ...air, you: { value: new V() }, k: { value: 1 }, warm: { value: 1 } }, vertexShader: 'varying vec3 vWP; varying vec2 vU; void main(){ vU=uv; vec4 p=modelMatrix*vec4(position,1.); vWP=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }', fragmentShader: `varying vec3 vWP; varying vec2 vU; uniform vec3 you; uniform float k,warm; ${FOG}
 float vein(vec2 p,float w){ float n=texture2D(tNoise,p).r+.5*texture2D(tNoise,p*2.3+.37).g; return smoothstep(w,0.,abs(fract(n*3.1)-.5)*.32); }
 void main(){ vec3 eye=normalize(cameraPosition-vWP); float f=pow(1.-max(eye.y,0.),3.); vec2 p=vWP.xz; float a=vein(p*.011,.035), b=vein(p*.037+.2,.03)*.5; vec3 sky=mix(vec3(.02,.035,.06),fogColor2(),.9);
  vec3 c=mix(vec3(.006,.013,.022),sky*1.15,.12+.75*f); c+=vec3(.42,.6,.78)*(a*.32+b*.16)*(.35+.65*texture2D(tNoise,p*.09).g); float d=length(p-you.xz); c+=vec3(1.5,.82,.36)*warm*(exp(-d*d*.045)*(.10+.5*a+.35*b)+.25*exp(-d*.35)*pow(max(dot(normalize(vec3(you.x-vWP.x,1.6,you.z-vWP.z)),reflect(-eye,vec3(0.,1.,0.))),0.),26.));
  float al=.86; ${o.thin ? 'float r=length(vU-.5)*2., g=atan(vU.y-.5,vU.x-.5); float ray=smoothstep(.12,.0,abs(fract(g*1.91+.35*sin(r*9.)+texture2D(tNoise,vU*.6).r*.6)-.5))*smoothstep(1.,.1,r), ring=smoothstep(.07,0.,abs(fract(r*2.6+texture2D(tNoise,vU*.9).g*.7)-.5))*.7; vec3 w=vec3(.50,.78,.95)*(.20+1.2*ray+.9*ring); float edge=smoothstep(1.,.82,r+.12*(texture2D(tNoise,vU*1.3).r-.5)); c=mix(c,w*(.75+.25*sin(time*2.2)),.85); c+=vec3(1.2,.75,.4)*warm*exp(-d*d*.03)*.25; al=edge*k*.95;' : ''}${o.ribbon ? 'al*=smoothstep(0.,.13,vU.x+.05*(texture2D(tNoise,p*.05).r-.5))*smoothstep(1.,.87,vU.x-.05*(texture2D(tNoise,p*.05+.3).r-.5));' : ''}
  gl_FragColor=vec4(breathe(c,vWP),al); }`.replace('fogColor2()', 'fCol') })
}
/** The lake, and the places where it is thin. */
export class Ice {
  g = new THREE.Group(); private mats: THREE.ShaderMaterial[] = []; thin: { x: number; z: number; r: number; m: THREE.Mesh; gone: boolean }[] = []; private holes = new THREE.Group(); private chunk: THREE.InstancedMesh; private c: { x: THREE.Vector3; v: THREE.Vector3; r: THREE.Euler; w: THREE.Vector3; s: number; t: number }[] = []; private ci = 0; private o = new THREE.Object3D(); private water = new THREE.MeshBasicMaterial({ color: '#010305' })
  constructor() {
    const m = iceMat(); this.mats.push(m); const sheet = new THREE.Mesh(new THREE.CircleGeometry(LAKE.R + 2, 72).rotateX(-Math.PI / 2), m); sheet.position.set(LAKE.x, LAKE.y, LAKE.z); sheet.renderOrder = 1; sheet.userData.moves = true; this.g.add(sheet, this.holes)
    const r = seeded(51), L: THREE.Matrix4[] = []; for (let i = 0; i < 90; i++) { const a = (i / 90) * 6.283 + r() * 0.05, q = LAKE.R + 1.2 + r() * 3.2, x = LAKE.x + Math.sin(a) * q, z = LAKE.z + Math.cos(a) * q, k = 0.35 + r() * r() * 1.5; L.push(at(x, land(x, z) + k * 0.1, z, r() * 6, [k * 1.4, k * (0.5 + r() * 0.5), k])) }
    const rim = weather(new THREE.MeshStandardMaterial({ color: '#8fa3b8', roughness: 0.4 }), { macro: 0.6, cover: 0.5, coverCol: '#c6d0dc' }); this.g.add(many(new THREE.DodecahedronGeometry(1, 0), rim, L))
    this.chunk = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(1, 0).scale(1, 0.34, 1), new THREE.MeshStandardMaterial({ color: '#7fa6c4', roughness: 0.16, metalness: 0.1, transparent: true, opacity: 0.9 }), 160); this.chunk.frustumCulled = false; this.chunk.userData.moves = true; this.chunk.castShadow = true; for (let i = 0; i < 160; i++) { this.c.push({ x: new V(0, -99, 0), v: new V(), r: new THREE.Euler(), w: new V(), s: 0, t: 99 }); this.chunk.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0)) } this.g.add(this.chunk)
  }
  /** A pale place. You are light enough for it. It is not. */
  weak(x: number, z: number, r: number) { const m = iceMat({ thin: true }); this.mats.push(m); const q = new THREE.Mesh(new THREE.CircleGeometry(r, 40).rotateX(-Math.PI / 2), m); q.position.set(LAKE.x + x, LAKE.y + 0.02, LAKE.z + z); q.renderOrder = 2; q.userData.moves = true; this.g.add(q); const p = { x: LAKE.x + x, z: LAKE.z + z, r, m: q, gone: false }; this.thin.push(p); return p }
  /** It breaks: a black hole, and ice in the air. */
  burst(x: number, z: number, r: number, power = 1) {
    const h = new THREE.Mesh(new THREE.CircleGeometry(r, 13).rotateX(-Math.PI / 2), this.water); h.position.set(x, LAKE.y + 0.04, z); h.rotation.y = Math.random() * 6; h.renderOrder = 3; h.userData.moves = true; (h.material as THREE.Material).depthWrite = false; this.holes.add(h)
    for (let i = 0; i < 46; i++) { const q = this.c[this.ci++ % this.c.length], a = Math.random() * 6.283, d = Math.sqrt(Math.random()) * r; q.x.set(x + Math.sin(a) * d, LAKE.y + 0.2, z + Math.cos(a) * d); q.v.set(Math.sin(a) * (2 + Math.random() * 5), 4 + Math.random() * 9 * power, Math.cos(a) * (2 + Math.random() * 5)); q.w.set(Math.random() * 8 - 4, Math.random() * 8 - 4, Math.random() * 8 - 4); q.s = 0.25 + Math.random() ** 2 * 1.5; q.t = 0 }
  }
  tick(dt: number, you: THREE.Vector3, lamp: number) {
    for (const m of this.mats) { (m.uniforms.you.value as THREE.Vector3).copy(you); m.uniforms.warm.value = lamp } let live = false
    this.c.forEach((q, i) => { if (q.t > 30) return; live = true; q.t += dt; q.v.y -= 15 * dt; q.x.addScaledVector(q.v, dt); if (q.x.y < LAKE.y + q.s * 0.14) { q.x.y = LAKE.y + q.s * 0.14; if (q.v.y < 0) q.v.y *= -0.25; const f = Math.exp(-1.6 * dt); q.v.x *= f; q.v.z *= f; q.w.multiplyScalar(Math.exp(-5 * dt)); q.r.x *= Math.exp(-6 * dt); q.r.z *= Math.exp(-6 * dt) } q.r.x += q.w.x * dt; q.r.y += q.w.y * dt; q.r.z += q.w.z * dt; this.o.position.copy(q.x); this.o.rotation.copy(q.r); this.o.scale.setScalar(q.s); this.o.updateMatrix(); this.chunk.setMatrixAt(i, this.o.matrix) }); if (live) this.chunk.instanceMatrix.needsUpdate = true
  }
}
/** A frozen river: a ribbon of ice that lies on the snow. */
export function river(way: THREE.Curve<THREE.Vector3>, w: number, floor: (x: number, z: number) => number) {
  const N = 220, g = new THREE.BufferGeometry(), pos: number[] = [], uv: number[] = [], ix: number[] = [], p = new V(), t = new V(); for (let i = 0; i <= N; i++) { way.getPointAt(i / N, p); way.getTangentAt(i / N, t); const h = w * (0.8 + 0.25 * Math.sin(i * 0.21)); for (let j = 0; j <= 4; j++) { const o = (j / 4 - 0.5) * h, x = p.x - t.z * o, z = p.z + t.x * o; pos.push(x, floor(x, z) + 0.05, z); uv.push(j / 4, i / N); if (i < N && j < 4) { const a = i * 5 + j; ix.push(a, a + 1, a + 5, a + 1, a + 6, a + 5) } } }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); const m = iceMat({ ribbon: true }); m.side = THREE.DoubleSide; const q = new THREE.Mesh(g, m); q.frustumCulled = false; q.renderOrder = 1; q.userData.moves = true; return { m: q, tick: (you: THREE.Vector3) => (m.uniforms.you.value as THREE.Vector3).copy(you) }
}
/** You, under the ice: a black shape with a light in its hand. It can be late, and it can go its own way. */
export class Under {
  g = new THREE.Group(); private l: { a: THREE.Object3D; b: THREE.Mesh }[] = []; private glow: THREE.Mesh; private h: { t: number; x: number; y: number; z: number; w: number }[] = []; private M = new THREE.Matrix4(); private A = new THREE.Matrix4(); private B = new THREE.Matrix4(); late = 0; size = 1; /** its own place, once it no longer follows */ own: { x: number; z: number; w: number } | null = null; at = new V()
  constructor(private f: Figure) {
    const dark = new THREE.MeshBasicMaterial({ color: '#020305', depthFunc: THREE.GreaterDepth, depthWrite: false, side: THREE.DoubleSide })
    for (const r of [f.root, f.world]) r.traverse((o) => { const m = o as THREE.SkinnedMesh; if (!m.isMesh || (m.material as THREE.ShaderMaterial).isShaderMaterial) return; const b = m.isSkinnedMesh ? new THREE.SkinnedMesh(m.geometry, dark) : new THREE.Mesh(m.geometry, dark); if (m.isSkinnedMesh) { const s = b as unknown as THREE.SkinnedMesh; s.bindMode = THREE.DetachedBindMode; s.bind(m.skeleton, m.bindMatrix); s.updateMatrixWorld = () => {} /* its place is set by hand, below */ } b.matrixAutoUpdate = false; b.matrixWorldAutoUpdate = false; b.frustumCulled = false; b.renderOrder = 4; b.userData.moves = true; this.g.add(b); this.l.push({ a: m, b }) })
    this.glow = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: { k: { value: 1 } }, vertexShader: 'varying vec2 vU; void main(){ vU=uv; vec4 v=modelViewMatrix*vec4(0.,0.,0.,1.); v.xy+=position.xy; gl_Position=projectionMatrix*v; }', fragmentShader: 'varying vec2 vU; uniform float k; void main(){ float r=length(vU-.5)*2.; gl_FragColor=vec4(vec3(1.3,.72,.3)*k*(pow(max(1.-r,0.),2.6)*.7+pow(max(1.-r*4.,0.),1.6)*1.5),1.); }' })); this.glow.renderOrder = 5; this.glow.userData.moves = true; this.g.add(this.glow)
  }
  tick(time: number, floor: number) {
    const f = this.f, p = f.pos; this.h.push({ t: time, x: p.x, y: p.y, z: p.z, w: f.yaw }); while (this.h.length > 2 && this.h[1].t < time - 1.6) this.h.shift(); let q = this.h[this.h.length - 1]; for (let i = this.h.length - 1; i >= 0; i--) { q = this.h[i]; if (q.t <= time - this.late) break }
    const x = this.own ? this.own.x : q.x, z = this.own ? this.own.z : q.z, w = this.own ? this.own.w : q.w, lift = q.y - floor, s = this.size; this.at.set(x, floor, z)
    // turn it back from where you are now to where you were, then hang it upside down under the ice
    this.M.makeTranslation(-p.x, -p.y, -p.z); this.A.makeRotationY(w - f.yaw); this.M.premultiply(this.A); this.A.makeScale(s, -s, s); this.M.premultiply(this.A); this.A.makeTranslation(x, floor - lift - 0.02, z); this.M.premultiply(this.A)
    for (const { a, b } of this.l) { b.visible = a.visible && f.root.visible; b.matrixWorld.multiplyMatrices(this.M, a.matrixWorld); const k = b as unknown as THREE.SkinnedMesh; if (k.isSkinnedMesh) k.bindMatrixInverse.copy(a.matrixWorld).invert() }
    if (f.lantern) { this.glow.position.copy(f.lantern.position).add(new V(0, -0.25, 0)).applyMatrix4(this.M); this.glow.scale.setScalar(1); (this.glow.material as THREE.ShaderMaterial).uniforms.k.value = 0.7 * f.lamp }
  }
}
/** It wears your clothes, but they are made of wet black glass, and in the hood there is only a mouth. */
export function glass(f: Figure) {
  for (const m of f.mats) { m.color.set('#141b26'); m.roughness = 0.2; m.metalness = 0.25; m.roughnessMap = null; m.emissive?.set('#000') } const bone = new THREE.MeshStandardMaterial({ color: '#c9d6e2', roughness: 0.25 }), hood = (f as unknown as { hood: THREE.Group }).hood, r = seeded(5)
  for (let i = 0; i < 13; i++) for (const q of [-1, 1]) { const a = (i / 12 - 0.5) * 2.2, h = 0.045 + r() * 0.05, t = new THREE.Mesh(new THREE.ConeGeometry(0.0075, h, 5), bone); t.position.set(Math.sin(a) * 0.082, 0.19 + q * (0.045 - 0.018 * Math.abs(a)) - q * h * 0.35, 0.02 + Math.cos(a) * 0.078); if (q > 0) t.rotation.x = Math.PI; hood.add(t) }
}
/** The neck that holds it: black glass, out of a hole in the ice, into its back. */
export class Cord {
  m: THREE.InstancedMesh; private o = new THREE.Object3D(); static readonly N = 44
  constructor(public from: THREE.Vector3) { this.m = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshStandardMaterial({ color: '#0d131c', roughness: 0.14, metalness: 0.3 }), Cord.N); this.m.frustumCulled = false; this.m.castShadow = true; this.m.userData.moves = true }
  tick(to: THREE.Vector3, back: THREE.Vector3, time: number) {
    const a = this.from, d = a.distanceTo(to), P1 = a.clone().addScaledVector(up, 7 + d * 0.22), P2 = to.clone().addScaledVector(back, 5 + d * 0.2).addScaledVector(up, 4.5), p = new V(), q = new V(), t = new V(), pos = (k: number, o: THREE.Vector3) => { const e = 1 - k; return o.set(0, 0, 0).addScaledVector(a, e * e * e).addScaledVector(P1, 3 * e * e * k).addScaledVector(P2, 3 * e * k * k).addScaledVector(to, k * k * k) }
    for (let i = 0; i < Cord.N; i++) { const k = i / (Cord.N - 1); pos(k, p); pos(Math.min(1, k + 0.02), q); t.subVectors(q, p); if (t.lengthSq() < 1e-6) t.copy(up); t.normalize(); const w = (1.5 - 0.95 * k) * (1 + 0.08 * Math.sin(i * 1.7 - time * 3)); this.o.quaternion.setFromUnitVectors(up, t); this.o.position.copy(p); this.o.scale.set(w, Math.max(0.5, (d / Cord.N) * 1.25), w); this.o.updateMatrix(); this.m.setMatrixAt(i, this.o.matrix) } this.m.instanceMatrix.needsUpdate = true
  }
}
