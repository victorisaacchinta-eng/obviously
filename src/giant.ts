import * as THREE from 'three'
import { air, FOG, model } from './engine.js'
import { own } from './own.js'
import G from './giant.json'

// What lies under the hill: a head of 150 metres, asleep, with a wooden church on it. Only the snout looks out of the snow.
let giant: THREE.Mesh | null = null, house: Record<string, THREE.Mesh> | null = null
export async function loadGiant() {
  if (giant) return; const [a, b] = await Promise.all([model('giant'), model('church')]), o: Record<string, THREE.Mesh> = {}; for (const g of [a, b]) g.scene.traverse((m) => { if ((m as THREE.Mesh).isMesh) o[m.name] = m as THREE.Mesh }); giant = o.near; house = o
}
const V = THREE.Vector3
/** How high the giant stands here above the foot of the hill, or 0 where only snow is. */
export function over(x: number, z: number) { const a = (x - G.x0) / G.step, b = (z - G.z0) / G.step, i = Math.floor(a), j = Math.floor(b); if (i < 0 || j < 0 || i >= G.nx - 1 || j >= G.nz - 1) return 0; const q = [G.h[j * G.nx + i], G.h[j * G.nx + i + 1], G.h[(j + 1) * G.nx + i], G.h[(j + 1) * G.nx + i + 1]]; return Math.max(...q) / 10 }
export const NOSE = G.nose.map(([x, y, z]) => new V(x, y, z))
/** What looks out of the snow, with its scales. */
export function sleeper() {
  const m = own(giant!.material as THREE.MeshStandardMaterial, { sat: 0.5, val: 2.1, tint: '#a4adb0', dirt: 0.95, wear: 0.3, wearCol: '#8d98a4', frost: 0.06, snow: 0.95, slip: 0.3, thin: 0.55, normal: 1.7, detail: 'worn_rock_natural_01', dScale: 0.09, dN: 0.55, dC: 0.35, rim: 1.5 }), g = new THREE.Mesh(giant!.geometry, m); g.receiveShadow = g.userData.moves = true; return { g, m }
}
/** The church, 19 metres high. The top of the tower is its own piece. */
export function church() {
  const src = house!.church.material as THREE.MeshStandardMaterial, m = own(src, { sat: 0.55, val: 0.95, tint: '#bdb6ad', dirt: 0.8, wear: 0.28, wearCol: '#8b8f94', frost: 0.45, snow: 1, normal: 1.5, side: THREE.DoubleSide }), light = new THREE.ShaderMaterial({ uniforms: { ...air }, vertexShader: 'varying vec2 vU; varying float vS; void main(){ vU=uv; vS=position.x*3.+position.z; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 vU; varying float vS; uniform float time; uniform sampler2D tNoise; void main(){ vec2 q=vU*vec2(2.,3.); vec2 f=abs(fract(q)-.5); float bar=smoothstep(.47,.42,max(f.x,f.y)); float n=texture2D(tNoise,vU*.35+vS).r, fl=.9+.1*sin(time*7.+vS)+.06*sin(time*17.); float d=length((vU-vec2(.5,.28))*vec2(1.,.8)); gl_FragColor=vec4(vec3(3.4,1.45,.42)*(.35+.9*exp(-d*d*7.))*(.6+n*.7)*bar*fl,1.); }' })
  const mk = (n: string) => { const q = new THREE.Mesh(house![n].geometry, n === 'panes' ? light : m); q.castShadow = !n.includes('far') && n !== 'panes'; q.receiveShadow = true; q.userData.moves = true; return q }, body = [mk('church'), mk('church_far')], top = [mk('spire'), mk('spire_far')], base = new THREE.Group(), spire = new THREE.Group(); base.add(...body, mk('panes')); spire.add(...top)
  return { base, spire, pivot: house!.spire.position.clone(), m, tick(fine: boolean) { for (const q of [body, top]) { q[0].visible = fine; q[1].visible = !fine } } }
}
/** Breath: soft clouds that leave the nose while it breathes out, rise, and thin out in the moonlight. */
export class Steam {
  g: THREE.InstancedMesh; readonly u = { ...air, t: { value: 0 }, power: { value: 1 } }; static readonly LIFE = 7.5
  constructor(from: THREE.Vector3[], dir: THREE.Vector3, n = 26, size = 1) {
    const q = new THREE.PlaneGeometry(2, 2), s = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const p = from[i % from.length]; s.set([p.x, p.y, p.z, (i + 0.5) / n], i * 4) } q.setAttribute('s', new THREE.InstancedBufferAttribute(s, 4))
    this.g = new THREE.InstancedMesh(q, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...this.u, dir: { value: dir }, sz: { value: size } }, vertexShader: `attribute vec4 s; varying vec2 vU; varying float vA,vS; varying vec3 vWP; uniform float t,power,sz; uniform vec3 dir;
 void main(){ float k=fract(t/${Steam.LIFE.toFixed(1)}+s.w), born=t-k*${Steam.LIFE.toFixed(1)}; float out_=smoothstep(-.1,.75,-cos(born*.85)); // it only comes while the hill goes down
  float r=fract(sin(s.w*91.7)*43758.5), e=1.-pow(1.-k,2.2); vec3 p=s.xyz+dir*e*(15.+r*7.)*sz+vec3((r-.5)*7.*k,k*k*13.+k*3.,(fract(r*7.)-.5)*6.*k)*sz; vA=out_*sin(3.1416*min(1.,k*1.02))*(1.-k*.55)*power; vS=r*6.28+k*1.1; vU=position.xy; vec4 w=modelMatrix*vec4(p,1.); vWP=w.xyz; vec4 v=viewMatrix*w; v.xy+=position.xy*vec2(1.45,.9)*mix(1.6,10.5,pow(k,.7))*sz*(.7+r*.8); gl_Position=projectionMatrix*v; }`, fragmentShader: `varying vec2 vU; varying float vA,vS; varying vec3 vWP; ${FOG}
 void main(){ float r=length(vU); vec2 q=mat2(cos(vS),-sin(vS),sin(vS),cos(vS))*vU; float n=texture2D(tNoise,q*.16+vS).r*.6+texture2D(tNoise,q*.45+vS*1.7).g*.4; float a=smoothstep(.98,.25,r*.72+(1.-n)*.75-.12)*(1.-smoothstep(.7,1.,r))*vA*.34; vec3 v=normalize(vWP-cameraPosition); vec3 c=fCol*(1.1+n*1.1)+fSun*(.25+1.1*pow(max(dot(v,fDir),0.),3.)); gl_FragColor=vec4(breathe(c,vWP),a); }` }), n); this.g.frustumCulled = false; this.g.renderOrder = 3; this.g.userData.moves = true
    const o = new THREE.Matrix4(); for (let i = 0; i < n; i++) this.g.setMatrixAt(i, o)
  }
}
/** The giant is solid. How high it stands on every square metre, or -99 where there is only snow. */
export function solid(g: THREE.BufferGeometry, x0 = -170, z0 = -60, n = 240) {
  const h = new Float32Array(n * n).fill(-99), p = g.attributes.position, ix = g.index!, a = new V(), b = new V(), c = new V(); for (let i = 0; i < ix.count; i += 3) { a.fromBufferAttribute(p, ix.getX(i)); b.fromBufferAttribute(p, ix.getX(i + 1)); c.fromBufferAttribute(p, ix.getX(i + 2)); const y = Math.max(a.y, b.y, c.y), i0 = Math.floor(Math.min(a.x, b.x, c.x) - x0), i1 = Math.floor(Math.max(a.x, b.x, c.x) - x0), j0 = Math.floor(Math.min(a.z, b.z, c.z) - z0), j1 = Math.floor(Math.max(a.z, b.z, c.z) - z0); for (let j = Math.max(0, j0); j <= Math.min(n - 1, j1); j++) for (let k = Math.max(0, i0); k <= Math.min(n - 1, i1); k++) h[j * n + k] = Math.max(h[j * n + k], y) }
  return (x: number, z: number) => { const i = Math.floor(x - x0), j = Math.floor(z - z0); return i < 0 || j < 0 || i >= n || j >= n ? -99 : h[j * n + i] }
}
