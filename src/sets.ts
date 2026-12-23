import * as THREE from 'three'
import { Reflector } from 'three/examples/jsm/objects/Reflector.js'
import { Figure } from './figure.js'
import ROLL from '../shared/credits.json'
import { view, air, at, bake, copyMat, crows, Drift, flame, FOG, kit, many, mist, model, prop, scanned, seeded, shaft, tex, water, weather, type Mood, type Surf, type World } from './engine.js'

type M4 = THREE.Matrix4
const V = THREE.Vector3
export type Place = 'home' | 'shore' | 'sloth' | 'greed' | 'wrath' | 'self' | 'dawn' | 'crossing' | 'void'
/** The same stone, with its top torn off. */
function broken(m: THREE.MeshStandardMaterial, top: number, depth: number) { const k = copyMat(m); k.side = THREE.DoubleSide; return weather(k, { ...(m.userData.s as Surf), ruin: [top, depth] }) }
export const MOODS: Record<Place, Mood> = {
  home: { sky: 'dawn', turn: 0.145, skyTint: '#ffd6a0', skyGain: 1.2, sat: 1.0, horizon: 4.5, fog: '#b5794a', fogSun: '#ffcb80', density: 0.0021, fall: 0.012, base: 0, tight: 5, sun: '#ffbe74', sunPower: 6.5, sunDir: [0.078, 0.15, -1], env: 0.3, exposure: 1.0, lift: '#0a0504', gain: '#fff2e2', bloom: 0.2, rays: 0.55, contrast: 1.14, final: 1.05, shadow: 13 },
  shore: { sky: 'shore', turn: 0.28, skyTint: '#b3bcc9', skyGain: 0.95, sat: 0.9, horizon: 5, fog: '#5d6872', fogSun: '#a9a79e', density: 0.0046, fall: 0.016, base: 0, tight: 6, sun: '#e2dccf', sunPower: 1.9, sunDir: [0.3, 0.3, -1], env: 0.75, exposure: 1.0, lift: '#05080d', gain: '#fff8ec', bloom: 0.11, rays: 0.2, contrast: 1.16, final: 0.95 },
  sloth: { sky: 'sloth', turn: 0.1, skyTint: '#c3d4ea', skyGain: 1.5, sat: 0.7, horizon: 3, fog: '#5d7288', fogSun: '#b9cbdd', density: 0.011, fall: 0.012, base: 0, tight: 5, sun: '#dce9ff', sunPower: 4.2, sunDir: [-0.62, 0.95, -0.55], env: 0.42, exposure: 1.02, lift: '#050a14', gain: '#f4f9ff', bloom: 0.15, rays: 0.22, contrast: 1.13, final: 0.88 },
  greed: { sky: 'ember', turn: 0.02, skyTint: '#ffc36b', skyGain: 0.7, sat: 0.75, horizon: 2.5, fog: '#33261a', fogSun: '#c78f45', density: 0.0105, fall: 0.02, base: -14, tight: 5, sun: '#ffc26a', sunPower: 4.6, sunDir: [0.55, 0.62, -0.75], env: 0.42, exposure: 1.02, lift: '#03070c', gain: '#fff5e2', bloom: 0.17, rays: 0.3, contrast: 1.15, final: 1.02 },
  wrath: { sky: 'ember', turn: 0.02, skyTint: '#c9907c', skyGain: 0.36, sat: 0.55, horizon: 5, fog: '#1c1716', fogSun: '#9a5a3c', density: 0.0085, fall: 0.03, base: 0, tight: 5, sun: '#ff9d6e', sunPower: 4.2, sunDir: [-0.28, 0.24, -1], env: 0.5, exposure: 1.08, lift: '#03060b', gain: '#fff3ea', bloom: 0.16, rays: 0.5, contrast: 1.18, final: 0.88 },
  self: { sky: 'self', turn: 0.35, skyTint: '#a9b4c8', skyGain: 0.34, sat: 0.35, horizon: 8, fog: '#12161c', fogSun: '#6f7f90', density: 0.0052, fall: 0.03, base: 0, tight: 3, sun: '#c3d2ee', sunPower: 1.5, sunDir: [0.1, 0.4, -1], env: 0.3, exposure: 1.18, lift: '#02040a', gain: '#f6f7ff', bloom: 0.15, rays: 0.15, contrast: 1.16, final: 0.72 },
  crossing: { sky: 'self', turn: 0.2, skyTint: '#9fb0bf', skyGain: 0.5, sat: 0.4, horizon: 6, fog: '#1d262c', fogSun: '#8f9688', density: 0.012, fall: 0.03, base: 0, tight: 4, sun: '#cfdcea', sunPower: 3.0, sunDir: [0.25, 1, -0.35], env: 0.42, exposure: 1.12, lift: '#03070a', gain: '#fff6e8', bloom: 0.15, rays: 0.12, contrast: 1.16, final: 0.9 },
  void: { sky: 'self', turn: 0.2, skyTint: '#8894a4', skyGain: 0.03, sat: 0.3, horizon: 8, fog: '#040507', fogSun: '#0c0e12', density: 0.02, fall: 0.02, base: 0, tight: 3, sun: '#aebbd0', sunPower: 0.35, sunDir: [0.3, 0.8, 0.5], env: 0.1, exposure: 1.2, lift: '#020305', gain: '#fff8ee', bloom: 0.2, rays: 0.0, contrast: 1.2, final: 0.8 },
  dawn: { sky: 'dawn', turn: 0.145, skyTint: '#ffdcb8', skyGain: 1.25, sat: 1.05, horizon: 6, fog: '#a87f72', fogSun: '#ffc88a', density: 0.0035, fall: 0.03, base: 0, tight: 5, sun: '#ffd09a', sunPower: 3.6, sunDir: [0.02, 0.1, -1], env: 0.8, exposure: 1.08, lift: '#0a0608', gain: '#fff6ea', bloom: 0.18, rays: 0.55, contrast: 1.08, final: 1.06 },
}
const list = (n: number, f: (i: number) => [number, number, number, number, number]) => Array.from({ length: n }, (_, i) => f(i))
async function rock(name: string, tint: string, s: Parameters<typeof weather>[1]) {
  const m = await model(name); let q!: THREE.Mesh; m.scene.traverse((o) => { if ((o as THREE.Mesh).isMesh && (!o.name.includes('LOD') || o.name.includes('LOD0'))) q = o as THREE.Mesh })
  const b = bake(q); b.computeBoundingBox(); const e = b.boundingBox!.getSize(new V()), k = (q.material as THREE.MeshStandardMaterial).clone(); b.scale(1 / e.x, 1 / e.x, 1 / e.x); k.color.set(tint); return [b, weather(k, s)] as const
}
function ground(w: number, L: number, nx: number, nz: number, h: (x: number, z: number) => number, uvk: number) {
  const g = new THREE.PlaneGeometry(w, L, nx, nz); g.rotateX(-Math.PI / 2); g.translate(0, 0, -L / 2 + 16); const P = g.attributes.position, uv = g.attributes.uv
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i); P.setY(i, h(x, z)); uv.setXY(i, x / uvk, z / uvk) } g.computeVertexNormals(); g.userData.ground = true; return g
}

// ------------------------------------------------------------------ those who said tomorrow
/** A crowd of kneeling lampbearers. Their lamps are dead until light(i) is called. */
/** Cloth on someone who is alive: a breath, a slow sway, a head that turns, each at its own time. a runs from 0, on the knees, to 1, standing. */
function alive(m: THREE.MeshStandardMaterial) {
  const was = m.onBeforeCompile, key = m.customProgramCacheKey; m.customProgramCacheKey = () => key.call(m) + 'alive'
  m.onBeforeCompile = (sh, r) => { was.call(m, sh, r); sh.uniforms.time = air.time
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 stand,standN; attribute float a; uniform float time; float up_,ph_,hd_;')
      .replace('#include <beginnormal_vertex>', `up_=smoothstep(.2,.95,a); ph_=instanceMatrix[3].x*1.7+instanceMatrix[3].z*.93; vec3 objectNormal=normalize(mix(normal,standN,up_)+vec3(0.,1e-4,0.));
 { float y_=mix(position.y,stand.y,up_); hd_=smoothstep(mix(.66,1.36,up_),mix(.86,1.52,up_),y_)*(sin(time*.23+ph_*3.)*.2+sin(time*.61+ph_)*.07); float c_=cos(hd_),s_=sin(hd_); objectNormal.xz=mat2(c_,-s_,s_,c_)*objectNormal.xz; }
#ifdef USE_TANGENT
 vec3 objectTangent = vec3( tangent.xyz );
#endif`)
      .replace('#include <begin_vertex>', `vec3 transformed=mix(position,stand,up_); { float h_=clamp(transformed.y,0.,1.8),c_=cos(hd_),s_=sin(hd_),z_=mix(.27,.02,up_); transformed.z-=z_; transformed.xz=mat2(c_,-s_,s_,c_)*transformed.xz; transformed.z+=z_;
 transformed.y+=sin(time*(1.25+.25*sin(ph_*1.3))+ph_*2.)*.008*h_; transformed.x+=sin(time*.41+ph_*2.)*.012*h_*h_; transformed.z+=sin(time*.33+ph_)*.012*h_*h_; }`) }
}
/** The same shape with fewer points. With a cell of 0 only true doubles go. With a bigger one, points that lie close together and face the same way, on the knees and standing, become one, and triangles go too. */
function few(g: THREE.BufferGeometry, cell: number) {
  const p = g.attributes.position, s = g.attributes.stand, q = g.attributes.normal, u = g.attributes.uv, ix = g.index, n = ix ? ix.count : p.count, seen = new Map<string, number>(), rep = new Uint32Array(p.count), out: number[] = []
  const r = (v: number) => (cell ? Math.round(v / cell) : v.toFixed(4)), f = (v: number) => (cell ? Math.round(v * 1.4) : v.toFixed(2))
  for (let i = 0; i < p.count; i++) { const k = [r(p.getX(i)), r(p.getY(i)), r(p.getZ(i)), r(s.getX(i) / 2), r(s.getY(i) / 2), r(s.getZ(i) / 2), f(q.getX(i)), f(q.getY(i)), f(q.getZ(i)), cell || !u ? '' : u.getX(i).toFixed(3) + ',' + u.getY(i).toFixed(3)].join(); if (!seen.has(k)) seen.set(k, i); rep[i] = seen.get(k)! }
  for (let i = 0; i < n; i += 3) { const [a, b, c] = [0, 1, 2].map((j) => rep[ix ? ix.getX(i + j) : i + j]); if (a !== b && b !== c && a !== c) out.push(a, b, c) }
  return new THREE.BufferAttribute(new Uint32Array(out), 1)
}
export class Kneelers {
  group = new THREE.Group(); lit: number[] = []; private glow: THREE.InstancedMesh; private pools: THREE.InstancedMesh; private gm: THREE.ShaderMaterial; private at: THREE.InstancedBufferAttribute; private burn: THREE.InstancedBufferAttribute; private brass: THREE.InstancedMesh[]
  /** Whose lamp burns, and who has picked it up from the ground. */
  flame: number[]; private up: number[]; private upTo: number[]
  private constructor(public spots: [number, number, number, number, number?][], geo: THREE.BufferGeometry, lampGeo: [THREE.BufferGeometry, THREE.Material][], tint: string, cover: number, coverCol: string) {
    const cloth = scanned('rough_linen', { tint, normal: 1.4, side: THREE.DoubleSide, cover, coverCol, macro: 0.6 }); cloth.aoMap = null
    // Each of them breathes and looks round in his own time, and stands up when his lamp is lit. One draw call for the whole crowd.
    this.at = new THREE.InstancedBufferAttribute(new Float32Array(spots.length), 1); alive(cloth); this.where = spots.map(([x, y, z, ry, k]) => at(x, y, z, ry, k ?? 1))
    // Those who are near get all their folds. From further away nobody can tell, so they are drawn with fewer triangles.
    const crowd = [few(geo, 0), few(geo, 0.075)].map((ix) => { const own = new THREE.BufferGeometry(); for (const k in geo.attributes) own.setAttribute(k, geo.attributes[k]); own.setIndex(ix); own.setAttribute('a', new THREE.InstancedBufferAttribute(new Float32Array(spots.length), 1)); const m = many(own, cloth, this.where); m.frustumCulled = false; return m }), dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); dm.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 stand; attribute float a;').replace('#include <begin_vertex>', 'vec3 transformed=mix(position,stand,smoothstep(.2,.95,a));') }; for (const m of crowd) m.customDepthMaterial = dm; this.crowd = crowd; this.group.add(...crowd); this.sort()
    const L = spots.map(([x, y, z, ry, k = 1]) => new V(x + Math.sin(ry) * 0.85 * k - Math.cos(ry) * 0.18 * k, y, z + Math.cos(ry) * 0.85 * k + Math.sin(ry) * 0.18 * k)); this.lamps = L
    this.brass = lampGeo.map(([g, m]) => many(g, m, L.map((p, i) => at(p.x, p.y, p.z, i * 1.7, 2.1)))); this.group.add(...this.brass); this.burn = new THREE.InstancedBufferAttribute(new Float32Array(spots.length), 1); this.flame = spots.map(() => 0); this.up = spots.map(() => 0); this.upTo = spots.map(() => 0)
    const q = new THREE.PlaneGeometry(1, 1); q.setAttribute('a', this.burn); this.lit = spots.map(() => 0)
    this.gm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...air, day: { value: 1 } }, vertexShader: 'attribute float a; varying vec2 vU; varying float vA; varying float vS; void main(){ vU=uv; vA=a; vS=instanceMatrix[3].x*3.1+instanceMatrix[3].z; vec4 p=modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.); float s=length(instanceMatrix[0].xyz); vec4 v=viewMatrix*p; v.xy+=position.xy*s*2.6; v.z+=.12; gl_Position=projectionMatrix*v; }', fragmentShader: `varying vec2 vU; varying float vA,vS; uniform float day; ${FOG} void main(){ float r=length(vU-.5)*2.; float f=.85+.15*sin(time*9.+vS*5.); float c=smoothstep(.13,.0,r)*9.+pow(max(1.-r,0.),3.)*.85; gl_FragColor=vec4(vec3(1.,.58,.24)*c*vA*f*day,1.); }` })
    this.glow = new THREE.InstancedMesh(q, this.gm, spots.length); L.forEach((p, i) => this.glow.setMatrixAt(i, at(p.x, p.y + 0.2, p.z))); this.glow.frustumCulled = false; this.glow.renderOrder = 7; this.group.add(this.glow)
    // warm pools on the ground
    const pool = new THREE.PlaneGeometry(1, 1); pool.rotateX(-Math.PI / 2); pool.setAttribute('a', this.burn)
    const pm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, uniforms: { ...air }, vertexShader: 'attribute float a; varying vec2 vU; varying float vA; varying vec3 vWP; void main(){ vU=uv; vA=a; vec4 p=modelMatrix*instanceMatrix*vec4(position,1.); vWP=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }', fragmentShader: `varying vec2 vU; varying float vA; varying vec3 vWP; ${FOG} void main(){ float r=length(vU-.5)*2.; float n=.6+.8*texture2D(tNoise,vWP.xz*.4).b; gl_FragColor=vec4(vec3(1.,.5,.2)*pow(max(1.-r,0.),2.2)*.5*vA*n,1.); }` })
    const pl = new THREE.InstancedMesh(pool, pm, spots.length); L.forEach((p, i) => pl.setMatrixAt(i, at(p.x, p.y + 0.06, p.z, 0, 4.6))); pl.frustumCulled = false; pl.renderOrder = 3; this.group.add(pl); this.pools = pl
  }
  lamps: THREE.Vector3[]; private crowd: THREE.InstancedMesh[]; private where: THREE.Matrix4[]
  /** Who is near enough to be drawn in full. */
  private sort() { const n = [0, 0]; this.spots.forEach(([x, y, z], i) => { const k = Math.hypot(x - view.eye.x, y - view.eye.y, z - view.eye.z) < view.near ? 0 : 1, m = this.crowd[k], j = n[k]++; m.setMatrixAt(j, this.where[i]); (m.geometry.attributes.a as THREE.InstancedBufferAttribute).setX(j, this.at.getX(i)) }); this.crowd.forEach((m, k) => { m.count = n[k]; m.visible = n[k] > 0; m.instanceMatrix.needsUpdate = m.geometry.attributes.a.needsUpdate = true }) }
  /** By day a lamp is a small thing. */
  day() { this.gm.uniforms.day.value = 0.4 }
  light(i: number) { this.lit[i] = this.flame[i] = 1 }
  /** Gets up. With a lamp, if somebody once lit it: then it comes along in his hand. */
  stand(i: number, lamp: boolean) { this.lit[i] = 1; if (lamp) this.flame[i] = this.upTo[i] = 1 }
  tick(dt: number) { for (let i = 0; i < this.lit.length; i++) this.at.setX(i, this.at.getX(i) + (this.lit[i] - this.at.getX(i)) * (1 - Math.exp(-2.2 * dt))); this.at.needsUpdate = true; this.sort()
    for (let i = 0; i < this.flame.length; i++) { this.burn.setX(i, this.burn.getX(i) + (this.flame[i] - this.burn.getX(i)) * (1 - Math.exp(-2.2 * dt))); if (this.up[i] === this.upTo[i]) continue; this.up[i] = Math.min(1, this.up[i] + dt / 1.9); const e = this.up[i] ** 2 * (3 - 2 * this.up[i]), p = this.lamps[i], [x, , z, , k = 1] = this.spots[i], d = 0.42 * e, hx = p.x + (x - p.x) * d, hy = p.y + 0.74 * k * e, hz = p.z + (z - p.z) * d; for (const m of this.brass) { m.setMatrixAt(i, at(hx, hy, hz, i * 1.7, 2.1 - 0.5 * e)); m.instanceMatrix.needsUpdate = true } this.glow.setMatrixAt(i, at(hx, hy + 0.2 - 0.04 * e, hz)); this.glow.instanceMatrix.needsUpdate = true }
    this.burn.needsUpdate = true }
  static geo: THREE.BufferGeometry | null = null
  static async make(spots: [number, number, number, number, number?][], tint = '#5d5148', cover = 0, coverCol = '#e8eef6') {
    if (!Kneelers.geo) { const f = await new Figure({ cloak: '#fff', pose: 'kneel' }).build(); f.place(0, 0, 0, 0); f.freeze(150); const g = f.static(); f.frozen = false; f.kneel = 1e-4; f.freeze(170); const up = f.static(); f.remove(); if (up.attributes.position.count === g.attributes.position.count) { g.setAttribute('stand', up.attributes.position); g.setAttribute('standN', up.attributes.normal) } else { g.setAttribute('stand', g.attributes.position); g.setAttribute('standN', g.attributes.normal) } Kneelers.geo = g }
    const lg = await prop('brass_diya_lantern', { macro: 0.4, cover: cover * 0.8, coverCol }), parts: [THREE.BufferGeometry, THREE.Material][] = []; lg.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && !o.name.includes('chain') && !(m.material as THREE.Material).name.includes('glass')) parts.push([bake(m), m.material as THREE.Material]) })
    return new Kneelers(spots, Kneelers.geo, parts, tint, cover, coverCol)
  }
}
/** A doorway filled with bright, moving fog. */
export function fogDoor(w: number, h: number, color: string, power = 1) {
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...air, col: { value: new THREE.Color(color) }, p: { value: power }, sz: { value: new THREE.Vector2(w, h) } }, vertexShader: 'varying vec2 vU; varying vec3 vWP; void main(){ vU=uv; vec4 p=modelMatrix*vec4(position,1.); vWP=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }', fragmentShader: `varying vec2 vU; varying vec3 vWP; uniform vec3 col; uniform float p; uniform vec2 sz; ${FOG} void main(){ vec2 e=vec2(abs(vU.x-.5)*sz.x,vU.y*sz.y-sz.y*.56); float R=sz.x*.98; if(e.y>0.&&length(e+vec2(R-sz.x*.5,0.))>R) discard; float a=texture2D(tNoise,vU*vec2(.5,.9)+vec2(time*.02,-time*.05)).r,b=texture2D(tNoise,vU*vec2(.9,1.3)-vec2(time*.035,time*.03)+a*.3).g; float k=smoothstep(.2,.8,a*.6+b*.6); gl_FragColor=vec4(breathe(col*(.55+k*1.5)*p,vWP),smoothstep(0.,.02,vU.y)*.96); }` })
  const g = new THREE.PlaneGeometry(w, h); g.translate(0, h / 2, 0); return new THREE.Mesh(g, m)
}
/** A way in. You look down a passage: its walls catch the glow near the frame, fog hangs in it in veils, and there is a light at the far end.
 *  me: where the hero stands, seen from the door. The fog parts around him. go: from 0 to 1 the light comes and takes him. */
export function deepDoor(w: number, h: number, color: string, power = 1) {
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...air, col: { value: new THREE.Color(color) }, p: { value: power }, sz: { value: new THREE.Vector2(w, h) }, me: { value: new V(0, 0, 30) }, go: { value: 0 } }, vertexShader: 'varying vec2 vU; varying vec3 vWP,vP,vE; void main(){ vU=uv; vP=position; vE=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz; vec4 p=modelMatrix*vec4(position,1.); vWP=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }',
    fragmentShader: `varying vec2 vU; varying vec3 vWP,vP,vE; uniform vec3 col,me; uniform float p,go; uniform vec2 sz; ${FOG}
float inside(vec2 q){ vec2 e=vec2(abs(q.x),q.y-sz.y*.56); float R=sz.x*.98; return e.y>0.?R-length(e+vec2(R-sz.x*.5,0.)):sz.x*.5-e.x; }
void main(){ vec2 q=vec2((vU.x-.5)*sz.x,vU.y*sz.y); float ed=inside(q); if(ed<0.) discard;
 vec3 v=normalize(vP-vE); vec2 s=v.xy/max(abs(v.z),.15); vec4 n0=texture2D(tNoise,q*.11+vec2(time*.02,-time*.045)); float k=smoothstep(.2,.8,n0.r*.6+texture2D(tNoise,q*.19-vec2(time*.035,time*.03)+n0.r*.3).g*.6);
 // where he stands the fog gives way
 vec2 hv=(q-vec2(me.x,1.05))/vec2(1.,1.5); float near=smoothstep(7.5,1.4,abs(me.z)), hd=length(hv)+(n0.g-.5)*.7, open=near*smoothstep(1.5,.7,hd); vec2 push=hv/(.4+dot(hv,hv))*near*.45;
 // how far the eye gets before it meets a wall, the floor or the vault
 float D=0., sp=max(length(s),.02); for(int i=0;i<7;i++) D+=max(min(inside(q+s*D),s.y<0.?(q.y+s.y*D)*sp/-s.y:9.),0.)/sp; D=min(D,17.); vec2 e=q+s*D; float hit=step(D,16.9), grd=smoothstep(.35,.0,e.y);
 // stone in the light that comes from behind you and from the far end, an arch every few steps
 float st=texture2D(tNoise,vec2(D*.17,(e.x*sign(e.x)+e.y)*.23)).r, rb=abs(fract(D/3.1+.5)-.5)*3.1, rib=smoothstep(.34,.20,rb)*(1.-grd), lee=smoothstep(.2,.55,rb)*smoothstep(1.1,.5,rb);
 vec3 c=col*hit*(.05+.30*st*st)*(exp(-D*.30)*.95+exp(-(17.-D)*.42)*.8)*(1.+rib*1.5-lee*.45+grd*.5);
 // the light at the far end, and what it leaves on the floor
 vec2 far=(q+s*17.-vec2(0.,1.7))*vec2(1.,.8); c+=col*(exp(-dot(far,far)*mix(.42,.004,go))*(1.1+go*2.5)+exp(-length(far)*.55)*.10); c+=col*hit*grd*exp(-abs(e.x)*1.4)*(.10+.12*st)*smoothstep(0.,9.,D);
 for(int i=2;i>=0;i--){ float d=1.4+float(i)*float(i)*1.7+float(i)*1.4; if(d<D){ vec2 z=q+s*d+push*(1.-float(i)*.25); float a=texture2D(tNoise,z*.085+vec2(float(i)*.37+time*.012*float(i+1),-time*(.03-.006*float(i)))).r, b=texture2D(tNoise,z*.21+a*.35-vec2(time*.02,0.)).g, low=smoothstep(3.4,.2,z.y); c+=col*(.05+.20*b*b)*exp(-d*.06)*smoothstep(.42,.9,a*.62+b*.5+low*.22)*(.55+.5*low); } }
 // the first veil clings to the frame and lies on the sill. In the middle it is thin
 float rag=(n0.b-.5)*1.3+(k-.5)*.5, veil=clamp(pow(smoothstep(1.35,-.1,ed+rag),1.6)*.95+pow(smoothstep(1.5,-.1,q.y+rag),1.5)*.6,0.,1.)*(1.-open);
 c=mix(c,col*(.22+k*k*1.15),veil); c+=col*near*exp(-pow((hd-1.45)*2.4,2.))*.28*k;
 float self=exp(-max(hd-.2,0.)*1.1); c=c*p+col*p*(go*go*(1.7+k*1.1)+smoothstep(0.,.45,go)*self*1.2); // the light comes to him first, then to all of the door
 gl_FragColor=vec4(breathe(c,vWP),smoothstep(0.,.02,vU.y)*mix(.985,1.,go)); }` })
  const g = new THREE.PlaneGeometry(w, h); g.translate(0, h / 2, 0); return new THREE.Mesh(g, m)
}
/** Fire in an iron cage by the road. power runs from 0, dark, to 1. */
export interface Fire { at: THREE.Vector3; to: number; now: number; f: THREE.Mesh; pool: THREE.Mesh; k: number }
function cages(s: THREE.Scene, spots: [number, number, number, number, number][], tint: string): Fire[] {
  s.add(many(kit.cage, scanned('metal_plate_02', { tint, metal: 0.55, macro: 0.9 }), spots.map(([x, y, z, ry, k]) => at(x, y, z, ry, k))))
  return spots.map(([x, y, z, ry, k]) => { const f = flame(0.9 * k, 5), at = new V(x + Math.cos(ry) * 2.9 * k, y + 3.75 * k, z - Math.sin(ry) * 2.9 * k); f.position.copy(at); s.add(f); const pool = glowPool(9 * k, '#ff9a48'); pool.position.set(at.x, 0.62, at.z); s.add(pool); return { at, to: 1, now: 1, f, pool, k } })
}
/** Warm light lying on the ground. Added to what is there, so it costs next to nothing. */
export function glowPool(size: number, color: string) {
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, uniforms: { ...air, p: { value: 0 }, col: { value: new THREE.Color(color) } }, vertexShader: 'varying vec2 vU; varying vec3 vWP; void main(){ vU=uv; vec4 p=modelMatrix*vec4(position,1.); vWP=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }', fragmentShader: `varying vec2 vU; varying vec3 vWP; uniform float p; uniform vec3 col; ${FOG} void main(){ float r=length(vU-.5)*2.; float n=.55+.9*texture2D(tNoise,vWP.xz*.3).b; gl_FragColor=vec4(col*pow(max(1.-r,0.),1.9)*p*n*(.9+.1*sin(time*8.)),1.); }` })
  const g = new THREE.PlaneGeometry(size, size); g.rotateX(-Math.PI / 2); const o = new THREE.Mesh(g, m); o.renderOrder = 3; return o
}
/** Every fire goes to where it was told to go. */
export function burn(fires: Fire[], dt: number, time: number) { for (const q of fires) { q.now += (q.to - q.now) * (1 - Math.exp(-(q.to > q.now ? 7 : 5) * dt)); const over = q.to > 0 ? 1 + Math.max(0, q.to - q.now) * 2.2 : 1; (q.f.material as THREE.ShaderMaterial).uniforms.p.value = 5 * q.now * over; (q.pool.material as THREE.ShaderMaterial).uniforms.p.value = 0.5 * q.now * over * (0.93 + 0.07 * Math.sin(time * 13 + q.at.z)) } }

// ------------------------------------------------------------------ The Ash Shore
export const shoreY = (x: number, z: number) => { const f = Math.max(0, Math.min(1, (-z - 22) / 14)), w = 6.2 + f * 5 + Math.sin(z * 0.045) * 1.6 + Math.sin(z * 0.13 + 2) * 0.7; const d = Math.abs(x - Math.sin(z * 0.03) * 1.5 * (1 - f)) / w; return 0.62 * (1 - Math.pow(d, 2 + f * 2) * 0.9) - 0.1 }
const roadY = shoreY
/** How steep the road is here, as a turn. */
export const slope = (z: number) => Math.atan((roadY(0, z - 1.5) - roadY(0, z + 1.5)) / 3)
const SHORE = 'float f=clamp((-p.y-22.)/14.,0.,1.); float w=6.2+f*5.+sin(p.y*.045)*1.6+sin(p.y*.13+2.)*.7; float d=abs(p.x-sin(p.y*.03)*1.5*(1.-f))/w; return .62*(1.-pow(d,2.+f*2.)*.9)-.1;'
/** Where the stones of the morning road stand, which way they look, and how large they are. */
export const ROADSTONES = ROLL.road.map((q) => { const big = !!(q as { big?: boolean }).big, k = q.side === 'right' ? 1 : -1, x = k * (q.z < -80 ? 5.3 : big ? 6.7 : 6.1); return { x, z: q.z, ry: Math.atan2(-x, big ? 10 : 7.5), sx: big ? 1.62 : 1.18, sy: big ? 1.6 : 1.42, y: Math.min(roadY(x, q.z), roadY(x * 0.8, q.z)) - 0.3, floor: q.side === 'floor' } })
export async function buildShore(w: World, dawn = false) {
  const s = w.scene, r = seeded(11); await w.setMood(dawn ? MOODS.dawn : MOODS.shore)
  const g = ground(34, 210, 110, 700, (x, z) => shoreY(x, z) + Math.sin(x * 2.1 + z * 0.7) * Math.sin(z * 1.3 - x) * 0.018, 3.4)
  const sand = new THREE.Mesh(g, scanned('damp_beach_sand', { tint: '#77716b', normal: 1.5, wet: 0.85, macro: 0.8 })); sand.receiveShadow = true; s.add(sand)
  s.add(water(w.sky.u, dawn ? { deep: '#1d3f4c', shore: SHORE, calm: 0.45 } : { deep: '#0a1317', shore: SHORE }))
  const tower = new THREE.Mesh(kit.tower, scanned('stone_tile_wall', { tint: '#25282d', macro: 0.6, air: 0.62 })); tower.position.set(6, 10, -560); tower.rotation.y = 0.2; s.add(tower)
  const [a, am] = await rock('moon_rock_01', '#4b4e52', { wet: 0.7, macro: 0.8 }), [b, bm] = await rock('moon_rock_03', '#4b4e52', { wet: 0.7, macro: 0.8 }), A: M4[] = [], Bm: M4[] = []
  for (let i = 0; i < 120; i++) { const z = 10 - r() * 190, side = r() < 0.5 ? -1 : 1, x = side * ((z < -20 ? 9.5 : 5.2) + r() * 10), k = 0.3 + r() * r() * 5.5; (r() < 0.5 ? A : Bm).push(at(x + Math.sin(z * 0.03) * 1.5, shoreY(x, z) * 0.5 - k * 0.09, z, r() * 6.3, k)) }
  s.add(many(a, am, A), many(b, bm, Bm))
  const st = scanned('stone_tile_wall', { tint: '#8a8680', macro: 0.9, wet: 0.3, cover: 0.55, coverCol: '#6e7274' }), pier: M4[] = [], arch: M4[] = [], win: M4[] = []
  for (const [x, z, y, ry, ar] of [[-16, -30, -5, 1.05, 1], [17, -52, -7, -0.95, 1], [-22, -74, -5.5, 0.8, 1], [24, -84, -3.5, -1.1, 1]] as const) {
    const c = Math.cos(ry), q = Math.sin(ry), e = Math.max(0, 1); pier.push(at(x - 5 * c, y, z + 5 * q, ry, 1, 0.02, 0.03)); pier.push(at(x + 5 * c, y - 0.6 * e, z - 5 * q, ry, 1, -0.03, 0.02)); if (ar) arch.push(at(x, y + 15.2, z, ry, 1, 0.02, 0.01)); if (x < 0) win.push(at(x + 10.6 * c, y - 1, z - 10.6 * q, ry, 1, 0.03, -0.02))
  }
  s.add(many(kit.pier, st, pier), many(kit.arcade, broken(st, 8.6, 3.6), arch), many(kit.clere, broken(st, 13.2, 6), win))
  const S = await prop('gothic_statue', { tint: '#8c8a86', macro: 0.7, wet: 0.25 }); S.scale.setScalar(15); S.position.set(-46, -9, -104); S.rotation.set(0, 0.75, 0.07); s.add(S)
  const S2 = S.clone(); S2.position.set(50, -14, -120); S2.rotation.set(0.05, -0.6, -0.16); s.add(S2)
  // the road of flagstones, the kneeling, and the gate
  const fl: M4[] = []; for (let z = -26; z > -92; z -= 2.35) for (const q of [-1, 0, 1]) { const x = q * 1.72 + (r() - 0.5) * 0.25, zz = z + (r() - 0.5) * 0.4 + (q ? 0.9 : 0); fl.push(at(x, roadY(x, zz) - 0.045 - r() * 0.05, zz + 1.1, 0, [0.66, 0.66, 0.5], -Math.PI / 2 + (r() - 0.5) * 0.05, (r() - 0.5) * 0.06)) }
  s.add(many(kit.slab, scanned('worn_rock_natural_01', { tint: '#6f7073', macro: 0.9, wet: 0.45, normal: 1.4 }), fl))
  const sp: [number, number, number, number, number?][] = []; for (let i = 0; i < 15; i++) for (const q of [-1, 1]) { const z = -30 - i * 3.5 + (r() - 0.5) * 0.7, x = q * (3.35 + r() * 0.35); sp.push([x, roadY(x, z) - 0.03, z, -q * Math.PI / 2 + (r() - 0.5) * 0.3, 0.98 + r() * 0.12]) ; if (i % 2 === 0) { const x2 = q * (5.0 + r() * 0.4), z2 = z - 1.6; sp.push([x2, roadY(x2, z2) - 0.05, z2, -q * Math.PI / 2 + (r() - 0.5) * 0.4, 0.98 + r() * 0.1]) } }
  const kn = await Kneelers.make(sp, '#6a5f57', 0.35, '#7b7e80'); s.add(kn.group)
  const gs = scanned('stone_tile_wall', { tint: '#77746f', macro: 0.95, wet: 0.2, cover: 0.5, coverCol: '#6e7274' }), gate = new THREE.Mesh(kit.rose, gs); gate.position.set(0, 16.1, -96); gate.castShadow = gate.receiveShadow = true; s.add(gate)
  s.add(many(kit.pier, gs, [-11.8, 11.8, -17, 17].map((x) => at(x, -1.6, -96, 0, [1.15, 1.9, 1.15]))), many(kit.pinnacle, gs, [-11.8, 11.8, -17, 17].map((x) => at(x, Math.abs(x) > 12 ? 27.6 : 27.6, -96, 0, 1.7))), many(kit.clere, broken(gs, 13.2, 5), [-22.4, 22.4].map((x) => at(x, -1, -96, 0, [1.05, 1.5, 1]))))
  // standing stones behind the people, and a broad one in the road. They are blank. Whatever is cut into them can only be read in the morning
  const slate = scanned('dark_rock_02', { tint: '#8d9096', cover: 0.35, coverCol: '#6e7274', macro: 0.6, normal: 1.1 }), up = ROADSTONES.filter((q) => !q.floor && (dawn || q.z > -80)), flat = ROADSTONES.filter((q) => q.floor), stones = new THREE.Group(); s.add(stones)
  stones.add(many(kit.slab, slate, up.map((q) => at(q.x, q.y, q.z, q.ry, [q.sx, q.sy, 0.85], 0, (q.x > 0 ? 1 : -1) * 0.012))), many(kit.slab, scanned('worn_rock_natural_01', { tint: '#7c7d80', macro: 0.7, wet: 0.35, normal: 0.7 }), flat.map((q) => at(0, roadY(0, q.z) - 0.08, q.z + 1.7, 0, [1.95, 1.0, 0.62], -Math.PI / 2 + slope(q.z)))))
  const door = fogDoor(5.2, 8, '#ffc27a', 1.5); door.position.set(0, 0.3, -96.2); s.add(door); const dl = new THREE.PointLight('#ffb066', 260, 34, 1.6); dl.position.set(0, 4, -92.5); s.add(dl)
  const fires = cages(s, [[-7.6, -0.4, -36, 0, 1], [7.8, -0.4, -50, Math.PI, 1.05], [-7.8, -0.4, -66, 0, 1.1], [7.6, -0.4, -80, Math.PI, 1]], '#5b5754')
  const t = await prop('dead_tree_trunk_02', { tint: '#77716c', wet: 0.4, macro: 0.6 }); for (const [x, z, ry, k] of [[4.4, -9, 0.5, 1], [-5.2, -17, 2.2, 1.1]]) { const q = t.clone(); q.position.set(x, shoreY(x, z) + 0.18, z); q.rotation.y = ry; q.scale.setScalar(k); s.add(q) }
  s.add(mist(list(30, () => [(r() - 0.5) * 130, 1.5 + r() * 4, -18 - r() * 220, 40 + r() * 60, 6 + r() * 10]), '#8d989f', 0.42), new Drift(900, { color: '#cfd3d6', size: 0.028, box: [30, 14, 30], fall: 0.35, sway: 0.5, bright: 0.7 }).points, crows(26, [10, 40, -90], 46))
  return { kn, door, dl, fires, stones }
}

// ------------------------------------------------------------------ the nave, used by Sloth
function nave(s: THREE.Scene, st: THREE.Material, n: number, holes: number[], open: number[]) {
  const pier: M4[] = [], arc: M4[] = [], cl: M4[] = [], rib: M4[] = [], va: M4[] = [], ai: M4[] = [], X = 8.4
  for (let i = 0; i <= n; i++) { const z = 8 - i * 10
    for (const q of [-1, 1]) { pier.push(at(q * X, 0, z, 0)); if (i < n) { arc.push(at(q * X, 15.5, z - 5, Math.PI / 2)); if (!holes.includes(i * q)) cl.push(at(q * (X + 0.35), 24.1, z - 5, Math.PI / 2)); ai.push(at(q * 17.5, 0.5, z - 5, Math.PI / 2, [1, 1.35, 1])) } }
    if (!open.includes(i)) rib.push(at(0, 25.6, z, 0, [1.17, 1.17, 1.4])); if (i < n && !open.includes(i)) va.push(at(0, 25.6, z - 5, 0, [1.17, 1.17, 1])) }
  s.add(many(kit.pier, st, pier), many(kit.arcade, st, arc), many(kit.clere, st, cl), many(kit.rib, st, rib), many(kit.vault, st, va), many(kit.clere, st, ai))
}
export const snowY = (x: number, z: number) => { const a = Math.abs(x), k = Math.max(0, Math.min(1, (a - 4.4) / 4.2)); return 0.12 + 0.16 * Math.sin(x * 0.55 + z * 0.21) * Math.sin(z * 0.33 - x * 0.2) + k * k * (3 - 2 * k) * (0.95 + 0.4 * Math.sin(z * 0.11 + Math.sign(x))) + Math.max(0, a - 14.2) ** 1.6 * 0.55 + 0.05 * Math.sin(z * 1.1 + x * 1.7) }
export async function buildSloth(w: World) {
  const s = w.scene, r = seeded(5); await w.setMood(MOODS.sloth)
  const st = scanned('stone_tile_wall', { tint: '#9aa3ad', macro: 0.75, cover: 1, coverCol: '#e8eef6', low: 0.8 })
  nave(s, st, 13, [2, -4, 5, 6, -8, 9], [2, 3, 6, 9, 10])
  const g = ground(40, 156, 120, 470, snowY, 4); const snow = new THREE.Mesh(g, scanned('snow_02', { tint: '#e6edf6', normal: 1.6, macro: 0.28, cover: 0.62, coverCol: '#dbe4ef' })); snow.receiveShadow = snow.castShadow = true; s.add(snow)
  const rose = new THREE.Mesh(kit.rose, st); rose.position.set(0, 16, -128); rose.scale.setScalar(1.12); rose.castShadow = true; s.add(rose)
  const D = await prop('gothic_statue', { tint: '#aab2bb', macro: 0.5, cover: 1.25, coverCol: '#eaf0f7' }); D.scale.setScalar(11.5); D.position.set(0.6, -3.4, -116); D.rotation.set(0.1, 0, 0.05); s.add(D)
  const [a, am] = await rock('moon_rock_01', '#7d848c', { cover: 1.1, coverCol: '#e8eef6' }), [b, bm] = await rock('moon_rock_03', '#7d848c', { cover: 1.1, coverCol: '#e8eef6' }), A: M4[] = [], B: M4[] = []
  for (let i = 0; i < 70; i++) { const q = r() < 0.5 ? -1 : 1, x = q * (r() < 0.45 ? 5.6 + r() * 2.2 : 14.4 + r() * 3), z = 4 - r() * 120, k = 0.4 + r() * r() * 3.4; (r() < 0.5 ? A : B).push(at(x, snowY(x, z) - k * 0.08, z, r() * 6.3, k, r() * 0.4)) } s.add(many(a, am, A), many(b, bm, B))
  // fallen pieces of the roof
  const pin: M4[] = [], ar: M4[] = []; for (const [x, z, ry, rz] of [[-6.4, -21, 0.4, 1.35], [6.6, -47, 2.4, 1.4], [-6.2, -78, 1.2, 1.3], [15.8, -96, 0.2, 1.45]]) pin.push(at(x, 0.4, z, ry, 1.2, 0, rz)); ar.push(at(-10, -1, -60, 0.5, 0.9, 1.1), at(11, -1.5, -30, 2.2, 0.9, 1.2)); s.add(many(kit.pinnacle, st, pin), many(kit.arcade, st, ar))
  const dir = new V(0.62, -0.95, 0.3).normalize(); for (const [x, z, wd] of [[-9, -8, 5], [-9, -27, 6], [-8, -46, 5], [-9, -66, 6.5], [-8, -88, 6], [-5, -108, 7]]) s.add(shaft(new V(x, 34, z), dir, wd, 46, '#c9dcf5', 0.075))
  s.add(mist(list(26, () => [(r() - 0.5) * 26, 1 + r() * 2.5, -8 - r() * 118, 16 + r() * 22, 3 + r() * 5]), '#b9c9da', 0.34), new Drift(2600, { color: '#ffffff', size: 0.036, box: [26, 20, 30], fall: 0.75, sway: 0.4, bright: 0.95 }).points)
}

// ------------------------------------------------------------------ Greed: the counting house over the pit
export async function buildGreed(w: World) {
  const s = w.scene, r = seeded(9); await w.setMood(MOODS.greed)
  const st = scanned('stone_tile_wall', { tint: '#b3a288', macro: 0.85 }), gold = new THREE.MeshStandardMaterial({ color: '#ffb84a', metalness: 1, roughness: 0.28, normalMap: tex('metal_plate_02_n'), normalScale: new THREE.Vector2(0.4, 0.4) }); weather(gold, { macro: 0.4 })
  const pier: M4[] = [], arc: M4[] = [], cl: M4[] = [], rib: M4[] = [], X = 11.5
  for (let i = 0; i <= 14; i++) { const z = 8 - i * 10; for (const q of [-1, 1]) { pier.push(at(q * X, -29, z, 0, [1.25, 1.9, 1.25]), at(q * X, 0, z)); if (i < 14) { arc.push(at(q * X, 15.5, z - 5, Math.PI / 2)); cl.push(at(q * (X + 0.4), 24.1, z - 5, Math.PI / 2), at(q * 22, -4, z - 5, Math.PI / 2, [1, 2.1, 1])) } } if (i % 2 === 0) rib.push(at(0, 25.6, z, 0, [1.55, 1.3, 1.8])) }
  s.add(many(kit.pier, st, pier), many(kit.arcade, st, arc), many(kit.clere, st, cl), many(kit.rib, st, rib))
  const rose = new THREE.Mesh(kit.rose, st); rose.position.set(0, 16.5, -136); rose.scale.setScalar(1.15); s.add(rose)
  const K = await prop('gothic_statue', { tint: '#ffb648', metal: 1, rough: 0.42, macro: 0.5 }); K.scale.setScalar(13); K.position.set(0.4, -5, -124); s.add(K)
  // heaps of coin in the pit and along the walls
  const heap: M4[] = []; for (let i = 0; i < 2600; i++) { const z = 6 - r() * 134, q = r() < 0.5 ? -1 : 1, a = r(), x = q * (4.6 + a * 12); heap.push(at(x, -5.2 - Math.sin(a * 3.1) * 1.3 + r() * 1.7 + Math.sin(z * 0.4 + q) * 0.9, z, r() * 6, 1 + r() * 1.3, r() * 6, r() * 6)) }
  const coins = many(kit.coin, gold, heap, false); coins.userData.heap = heap.length; s.add(coins)
  const hg = ground(34, 156, 60, 240, (x, z) => -5.6 - Math.sin(Math.min(1, Math.max(0, (Math.abs(x) - 4.6) / 12)) * 3.1) * -1.1 + Math.sin(z * 0.4 + Math.sign(x)) * 0.9 - (Math.abs(x) < 4 ? 14 : 0) + r() * 0.35, 1.6); const hm = new THREE.MeshStandardMaterial({ color: '#c98a2e', metalness: 1, roughness: 0.38, normalMap: tex('burned_ground_01_n', false, 1), normalScale: new THREE.Vector2(2.4, 2.4) }); s.add(new THREE.Mesh(hg, weather(hm, { macro: 0.9 })))
  const ch = await prop('treasure_chest', { macro: 0.5 }), gb = await prop('brass_goblets', { macro: 0.2 })
  for (let i = 0; i < 9; i++) { const q = i % 2 ? 1 : -1, c = ch.clone(); c.scale.setScalar(2.6 + r() * 1.8); c.position.set(q * (6 + r() * 3), -4.2, -6 - i * 13); c.rotation.set((r() - 0.5) * 0.5, r() * 6, (r() - 0.5) * 0.6); s.add(c); if (i % 2) { const e = gb.clone(); e.scale.setScalar(5); e.position.set(q * 5.4, -4.5, -12 - i * 13); e.rotation.set(0.4, r() * 6, 0.5); s.add(e) } }
  for (const [x, z] of [[9, -10], [9, -40], [9, -70], [9, -100]]) s.add(shaft(new V(x, 34, z), new V(-0.55, -0.75, 0.35), 6, 46, '#ffb85a', 0.07))
  s.add(mist(list(24, () => [(r() - 0.5) * 30, -4 + r() * 3, -4 - r() * 124, 18 + r() * 18, 4 + r() * 5]), '#d9943a', 0.3), new Drift(900, { color: '#ffcf7a', size: 0.022, box: [24, 14, 26], fall: -0.12, sway: 0.3, bright: 1.6, glow: true }).points)
  return { stone: st, gold }
}

// ------------------------------------------------------------------ Wrath: the field where the war was won
export const fieldY = (x: number, z: number) => 0.22 * Math.sin(x * 0.4 + z * 0.17) * Math.sin(z * 0.23) + Math.max(0, Math.abs(x) - 6) ** 1.35 * 0.11 + 0.05 * Math.sin(z * 1.4 + x)
export async function buildWrath(w: World) {
  const s = w.scene, r = seeded(21); await w.setMood(MOODS.wrath)
  const g = ground(90, 170, 150, 300, fieldY, 3.6), f = new THREE.Mesh(g, scanned('burned_ground_01', { tint: '#8a7a72', normal: 1.8, macro: 0.8 })); f.receiveShadow = true; s.add(f)
  const iron = scanned('metal_plate_02', { tint: '#8f8a88', metal: 1, rough: 1.05, macro: 0.9 }), sw: M4[] = []
  for (const [x, z, k, a, b] of [[-9, -14, 1, 0.14, 0.22], [11, -24, 1.25, -0.1, -0.3], [-14, -38, 1.7, 0.05, 0.16], [8.4, -46, 0.8, 0.2, -0.2], [17, -62, 2.3, -0.06, -0.14], [-9, -66, 1, -0.2, 0.3], [-22, -82, 2.8, 0.08, 0.2], [10, -88, 1.2, 0.1, -0.25], [25, -112, 3.2, 0, -0.1], [-11, -104, 1.5, 0.12, 0.12], [-34, -58, 2.4, 0, 0.3], [34, -40, 2.2, 0, -0.35]]) sw.push(at(x, fieldY(x, z) - 1.6 * k, z, r() * 1.4 - 0.7, k, a, b))
  for (let i = 0; i < 70; i++) { const q = r() < 0.5 ? -1 : 1, x = q * (6 + r() * 26), z = 2 - r() * 125; sw.push(at(x, fieldY(x, z) - 0.25, z, r() * 6, 0.12 + r() * 0.2, (r() - 0.5) * 0.9, (r() - 0.5) * 0.9)) }
  s.add(many(kit.sword, iron, sw))
  const st = scanned('stone_tile_wall', { tint: '#6b5750', macro: 0.95 }), ar: M4[] = [], pr: M4[] = [], cl: M4[] = []
  for (const [x, z, ry] of [[-24, -30, 0.5], [26, -52, -0.6], [-28, -96, 0.35], [30, -92, -0.4]]) { const c = Math.cos(ry), q = Math.sin(ry); pr.push(at(x - 5 * c, -3, z + 5 * q, ry), at(x + 5 * c, -3, z - 5 * q, ry, 1, 0.04)); ar.push(at(x, 12.4, z, ry)); cl.push(at(x, 21, z, ry), at(x + 14 * c, -3, z - 14 * q, ry)) }
  s.add(many(kit.pier, st, pr), many(kit.arcade, broken(st, 8.6, 4), ar), many(kit.clere, broken(st, 13.2, 8), cl)); const rose = new THREE.Mesh(kit.rose, broken(st, 14, 6)); rose.position.set(0, 14, -138); rose.scale.setScalar(1.3); s.add(rose)
  const sh = await prop('kite_shield', { macro: 0.7 }); for (let i = 0; i < 16; i++) { const q = r() < 0.5 ? -1 : 1, x = q * (5 + r() * 9), z = -4 - r() * 112, c = sh.clone(); c.scale.setScalar(1.3); c.position.set(x, fieldY(x, z) + 0.45, z); c.rotation.set(-0.9 - r() * 0.5, r() * 6, r() * 0.5); s.add(c) }
  const L = await prop('lion_head', { tint: '#5a4b46', metal: 0.8, macro: 0.6 }); L.scale.setScalar(34); L.position.set(-20, -4.5, -122); L.rotation.set(0.15, 0.5, 0.18); s.add(L)
  const [a, am] = await rock('moon_rock_03', '#4b3b37', { macro: 0.8 }), A: M4[] = []; for (let i = 0; i < 80; i++) { const q = r() < 0.5 ? -1 : 1, x = q * (5.5 + r() * 28), z = 6 - r() * 130, k = 0.3 + r() * r() * 4; A.push(at(x, fieldY(x, z) - k * 0.1, z, r() * 6, k)) } s.add(many(a, am, A))
  const fires: THREE.PointLight[] = []; for (const [x, z, k] of [[-6.5, -12, 2.2], [7.2, -34, 2.8], [-8, -56, 3.4], [8.5, -78, 2.6], [-7, -100, 3], [12, -108, 5], [-16, -48, 5]]) { for (let i = 0; i < 3; i++) { const q = flame(k * (0.7 + r() * 0.6), 3.2, '#ff6a22'); q.position.set(x + (r() - 0.5) * k * 0.7, fieldY(x, z) + k * 0.35, z + (r() - 0.5) * k * 0.4); s.add(q) } if (fires.length < 4) { const l = new THREE.PointLight('#ff6a2a', 60, 22, 1.7); l.position.set(x, 1.6, z); s.add(l); fires.push(l) } }
  s.add(mist(list(34, () => [(r() - 0.5) * 80, 1 + r() * 5, -6 - r() * 140, 26 + r() * 40, 5 + r() * 12]), '#4a332b', 0.5), new Drift(1300, { color: '#ff7a2e', size: 0.026, box: [28, 14, 30], fall: -0.55, sway: 0.7, bright: 3.4, glow: true }).points, new Drift(700, { color: '#2a201d', size: 0.04, box: [28, 14, 30], fall: 0.3, sway: 0.8 }).points, crows(20, [0, 30, -80], 40))
  return { fires }
}

// ------------------------------------------------------------------ The Self: a floor of still water
export async function buildSelf(w: World) {
  const s = w.scene; await w.setMood(MOODS.self); w.sky.u.stars.value = 1.6
  const g = new THREE.PlaneGeometry(1600, 1600), hi = w.film.useAO
  const m = new Reflector(g, { textureWidth: hi ? 1280 : 640, textureHeight: hi ? 720 : 360, multisample: 0, clipBias: 0.002, shader: { name: 'still', uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, ...air, w: { value: tex('water') }, rip: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, -99, 0)) }, deep: { value: new THREE.Color('#03060c') }, still: { value: 1 } },
    vertexShader: 'uniform mat4 textureMatrix; varying vec4 vU; varying vec3 vWP; void main(){ vU=textureMatrix*vec4(position,1.); vWP=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform sampler2D tDiffuse,w; uniform vec4 rip[6]; uniform vec3 deep; uniform float still; varying vec4 vU; varying vec3 vWP; ${FOG}
      void main(){ vec3 v=vWP-cameraPosition; float L=length(v); v/=L; vec2 p=vWP.xz; vec2 n=((texture2D(w,p*.035+time*.004).xy-.5)*.13+(texture2D(w,p*.16-time*.006).xy-.5)*.07)*still; float h=0.;
       for(int i=0;i<6;i++){ float t=time-rip[i].z; vec2 d=p-rip[i].xy; float l=length(d)+1e-3; float k=sin(l*7.-t*9.)*exp(-abs(l-t*1.35)*2.1)*exp(-t*1.1)*rip[i].w; n+=d/l*k*.7; h+=k; }
       n=clamp(n,-.3,.3); vec4 u=vU; u.xy+=n*.55*u.w/(1.+L*.06); vec3 r=texture2DProj(tDiffuse,u).rgb; float F=.34+.66*pow(1.-max(-v.y,0.),2.5); vec3 c=mix(deep,r*vec3(.82,.88,1.),F); gl_FragColor=vec4(breathe(c,vWP),1.); }` } })
  Object.assign((m.material as THREE.ShaderMaterial).uniforms, air) // Reflector clones its uniforms; the air and the clock must stay shared
  m.rotation.x = -Math.PI / 2; s.add(m)
  const st = scanned('stone_tile_wall', { tint: '#4a5568', macro: 0.8 }), pr: M4[] = [], ar: M4[] = []; for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2 + 0.26, x = Math.cos(a) * 34, z = Math.sin(a) * 34 - 6; pr.push(at(x, -1.2 - (i % 3), z, -a, 1, 0.02 * (i % 3), 0.03)); if (i % 3 !== 1) { const b = a + Math.PI / 12; ar.push(at(Math.cos(b) * 33, 14.2, Math.sin(b) * 33 - 6, -b + Math.PI / 2, [1.75, 1.2, 1])) } } s.add(many(kit.pier, st, pr), many(kit.arcade, st, ar))
  const tower = new THREE.Mesh(kit.tower, scanned('stone_tile_wall', { tint: '#1b2230', macro: 0.5, air: 0.75 })); tower.position.set(-10, -6, -520); s.add(tower)
  const r = seeded(3); s.add(mist(list(22, () => { const a = r() * 6.3, d = 18 + r() * 50; return [Math.cos(a) * d, 0.8 + r() * 2, Math.sin(a) * d - 6, 26 + r() * 26, 3 + r() * 4] }), '#33496b', 0.36), new Drift(500, { color: '#a9c4ff', size: 0.02, box: [26, 10, 26], fall: -0.05, sway: 0.2, bright: 1.1, glow: true }).points)
  let k = 0; const rip = (m.material as THREE.ShaderMaterial).uniforms.rip.value as THREE.Vector4[]
  return { water: m, ripple: (x: number, z: number, p = 1) => rip[k++ % 6].set(x, z, w.time, p) }
}

// ------------------------------------------------------------------ The Crossing: eight hooks, seven lamps, three doors
export type Door = { id: 'sloth' | 'greed' | 'wrath'; x: number; z: number; ry: number; fog: THREE.Mesh; light: THREE.PointLight; col: string }
export async function buildCrossing(w: World, done: Set<string>) {
  const s = w.scene, r = seeded(12); await w.setMood(MOODS.crossing)
  const st = scanned('stone_tile_wall', { tint: '#8b8d8c', macro: 0.95, wet: 0.35, cover: 0.3, coverCol: '#5d6a5c' }), pier: M4[] = [], arc: M4[] = [], cl: M4[] = [], wall: M4[] = [], R = 19
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2 + Math.PI / 12, b = a + Math.PI / 12, k = R * Math.cos(Math.PI / 12), y = -b + Math.PI / 2; pier.push(at(Math.cos(a) * R, 0, Math.sin(a) * R, -a)); arc.push(at(Math.cos(b) * k, 15.5, Math.sin(b) * k, y)); if (i % 4 !== 1) cl.push(at(Math.cos(b) * k, 24.1, Math.sin(b) * k, y)); if (i % 3 !== 2 || i === 2) wall.push(at(Math.cos(b) * 25.5, 0, Math.sin(b) * 25.5, y, [1.35, 1.35, 1])) }
  s.add(many(kit.pier, st, pier), many(kit.arcade, st, arc), many(kit.clere, broken(st, 13.2, 7), cl), many(kit.clere, st, wall))
  const fg = new THREE.CircleGeometry(44, 48); fg.rotateX(-Math.PI / 2); const P = fg.attributes.position, uv = fg.attributes.uv; for (let i = 0; i < P.count; i++) uv.setXY(i, P.getX(i) / 5, P.getZ(i) / 5); const floor = new THREE.Mesh(fg, scanned('stone_tile_wall', { tint: '#62676a', macro: 0.75, wet: 0.7, normal: 1.6 })); floor.receiveShadow = true; s.add(floor)
  const doors: Door[] = []
  for (const [id, x, z, ry, col] of [['sloth', -25, 0, Math.PI / 2, '#a9c8ec'], ['greed', 0, -25, 0, '#ffb648'], ['wrath', 25, 0, -Math.PI / 2, '#ff5a30']] as const) {
    const g = new THREE.Mesh(kit.rose, st); g.position.set(x, 16.05, z); g.rotation.y = ry; g.castShadow = g.receiveShadow = true; s.add(g); const f = deepDoor(5.2, 8, col, done.has(id) ? 0.06 : 1.5); f.position.set(x * 1.004, 0.2, z * 1.004); f.rotation.y = ry; s.add(f)
    const l = new THREE.PointLight(col, done.has(id) ? 6 : 260, 34, 1.6); l.position.set(x * 0.86, 4, z * 0.86); s.add(l); doors.push({ id, x, z, ry, fog: f, light: l, col })
  }
  // eight hooks. One of them has never had a lamp.
  const M = scanned('metal_plate_02', { tint: '#5b5754', metal: 0.55, macro: 0.9 }), H: M4[] = [], hooks: THREE.Vector3[] = [], flames: THREE.Mesh[] = []; let empty!: M4
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + Math.PI / 8, x = Math.cos(a) * 14.5, z = Math.sin(a) * 14.5, m = at(x, 0, z, Math.PI - a, 0.92); if (i === 1) empty = m; else H.push(m); hooks.push(new V(2.9, 3.75, 0).applyMatrix4(m)) }
  s.add(many(kit.cage, M, H)); const bare = kit.cage.index ? kit.cage.toNonIndexed() : kit.cage.clone(), bp = bare.attributes.position, keep: number[] = []; for (let i = 0; i < bp.count; i += 3) { const cx = (bp.getX(i) + bp.getX(i + 1) + bp.getX(i + 2)) / 3, cy = (bp.getY(i) + bp.getY(i + 1) + bp.getY(i + 2)) / 3; if (!(cx > 1.9 && cy < 5.9)) keep.push(i, i + 1, i + 2) } bare.setIndex(keep); s.add(many(bare, M, [empty]))
  const lit = ['sloth', 'greed', 'wrath'].map((x) => done.has(x)); let li = 0; hooks.forEach((h, i) => { if (i === 1) return; const on = li < 3 ? lit[li] : done.has('all'); li++; const f = flame(0.95, on ? 6 : 0.0); f.position.copy(h); s.add(f); flames.push(f); if (on) { const l = new THREE.PointLight('#ffb066', 60, 16, 1.7); l.position.copy(h); s.add(l) } })
  // the bell, and the well beneath it
  const bell = new THREE.Mesh(new THREE.LatheGeometry([[0.05, 3.1], [0.5, 3.05], [0.85, 2.7], [0.98, 2.0], [1.12, 1.1], [1.42, 0.4], [1.75, 0], [1.62, 0.02], [1.3, 0.45], [1.0, 1.2], [0.85, 2.4], [0.2, 2.85]].map(([a, b]) => new THREE.Vector2(a, b)), 48), scanned('metal_plate_02', { tint: '#7d6a48', metal: 0.9, rough: 0.8, macro: 0.9, side: THREE.DoubleSide })); const hang = new THREE.Group(); bell.position.y = -3.4; hang.add(bell); const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 30, 6), M); rope.position.y = 14.6; hang.add(rope); hang.position.set(0, 9.6, 0); bell.castShadow = true; s.add(hang)
  const rim = new THREE.Mesh(new THREE.LatheGeometry([[1.75, 0], [1.75, 0.55], [1.85, 0.66], [2.25, 0.66], [2.35, 0.55], [2.35, 0]].map(([a, b]) => new THREE.Vector2(a, b)), 40), scanned('stone_tile_wall', { tint: '#8b8d8c', macro: 0.9, wet: 0.3, repeat: 2, side: THREE.DoubleSide })); rim.castShadow = rim.receiveShadow = true; s.add(rim)
  const well = fogDoor(3.5, 3.5, done.has('all') ? '#9fc3ff' : '#0a1016', done.has('all') ? 2.2 : 0.3); (well.geometry as THREE.BufferGeometry).translate(0, -1.75, 0); (well.material as THREE.ShaderMaterial).fragmentShader = (well.material as THREE.ShaderMaterial).fragmentShader.replace('if(e.y>0.&&length(e+vec2(R-sz.x*.5,0.))>R) discard;', 'if(length(vU-.5)>.5) discard;'); well.rotation.x = -Math.PI / 2; well.position.y = 0.5; s.add(well)
  const wl = new THREE.PointLight('#9fc3ff', done.has('all') ? 160 : 0, 26, 1.6); wl.position.y = 2; s.add(wl)
  const S = await prop('gothic_statue', { tint: '#8c8a86', macro: 0.8, wet: 0.3 }); for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + Math.PI / 4, q = S.clone(); q.scale.setScalar(6.2); q.position.set(Math.cos(a) * 21.8, -0.6, Math.sin(a) * 21.8); q.rotation.y = -a - Math.PI / 2; s.add(q) }
  const [ra, rm] = await rock('moon_rock_03', '#6c6f70', { macro: 0.8, wet: 0.3 }), RK: M4[] = []; for (let i = 0; i < 46; i++) { const a = r() * 6.3, d = 16.5 + r() * 7, k = 0.25 + r() * r() * 1.8; const X = Math.cos(a) * d, Z = Math.sin(a) * d, m = at(X, 0, Z, r() * 6, k); if (!(Math.min(Math.abs(X), Math.abs(Z)) < 2.4 + k && Z < 15)) RK.push(m) /* nothing lies in front of a door */ } s.add(many(ra, rm, RK))
  s.add(shaft(new V(-7, 38, 8), new V(0.2, -1, -0.24), 9, 44, '#c9d8e4', 0.1)); s.add(mist(list(26, () => { const a = r() * 6.3, d = 4 + r() * 20; return [Math.cos(a) * d, 0.6 + r() * 2, Math.sin(a) * d, 12 + r() * 14, 2 + r() * 3] }), '#75889a', 0.26), new Drift(700, { color: '#cfd8df', size: 0.018, box: [26, 12, 26], fall: 0.05, sway: 0.25, bright: 1.1 }).points, crows(9, [0, 44, 0], 30))
  return { doors, bell: hang, well, wl, hooks, flames }
}

// ------------------------------------------------------------------ the dark between two doors
export async function buildVoid(w: World, kind: 'sloth' | 'greed' | 'wrath' | 'self') {
  const s = w.scene; await w.setMood(MOODS.void)
  const fg = new THREE.CircleGeometry(90, 40); fg.rotateX(-Math.PI / 2); const P = fg.attributes.position, uv = fg.attributes.uv; for (let i = 0; i < P.count; i++) uv.setXY(i, P.getX(i) / 4, P.getZ(i) / 4); const f = new THREE.Mesh(fg, scanned('worn_rock_natural_01', { tint: '#3c3f44', macro: 1, wet: 1, normal: 1.5 })); f.receiveShadow = true; s.add(f)
  const C = { sloth: ['#a9c8ec', '#ffffff'], greed: ['#ffb648', '#ffcf7a'], wrath: ['#ff5a30', '#ff8a3a'], self: ['#9fc3ff', '#a9c4ff'] }[kind], big = new THREE.Group(); s.add(big)
  if (kind === 'self') { const m = await prop('marble_bust_01', { macro: 0.4 }); m.scale.setScalar(62); m.position.set(1.5, -13.5, -40); m.rotation.y = 0.27; big.add(m) }
  else if (kind === 'wrath') { const m = await prop('lion_head', { tint: '#6a5a55', metal: 0.8, macro: 0.6 }); m.scale.setScalar(70); m.position.set(1.5, 1.5, -42); big.add(m) }
  else { const m = await prop('gothic_statue', kind === 'greed' ? { tint: '#ffb648', metal: 1, rough: 0.42, macro: 0.5 } : { tint: '#aab2bb', macro: 0.5, cover: 1.2, coverCol: '#eaf0f7' }); m.scale.setScalar(21); m.position.set(1.5, -21, -34); big.add(m) }
  const key = new THREE.SpotLight(C[0], 0, 90, 0.55, 0.8, 1.1); key.position.set(-13, 22, -8); key.target.position.set(0, 9, -33); const under = new THREE.PointLight(C[0], 0, 60, 1.3); under.position.set(5, 0.5, -20); s.add(key, key.target, under)
  s.add(new Drift(1300, { color: C[1], size: kind === 'sloth' ? 0.036 : 0.024, box: [24, 14, 26], fall: kind === 'sloth' ? 0.8 : -0.35, sway: 0.4, bright: 1.6, glow: kind !== 'sloth' }).points)
  return { key, under, big, col: C[0] }
}
void FOG
