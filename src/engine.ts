import { FIRST, LATER, NEXT, SIZES } from './sizes.js'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import type { Sound } from './audio.js'
import type { UI } from './ui.js'

export const rand = (a: number, b: number) => a + Math.random() * (b - a)
export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v))
export const damp = (a: number, b: number, k: number, dt: number) => THREE.MathUtils.damp(a, b, k, dt)
export const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t) }
export function seeded(seed: number) { return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646 } }

// ---------------------------------------------------------------- air
// One shared set of uniforms. Every surface, the water and the sky read the same air.
export const air = {
  fCol: { value: new THREE.Color('#8b949c') }, fSun: { value: new THREE.Color('#cfd3d2') }, fDir: { value: new THREE.Vector3(0, 0.2, -1).normalize() },
  fP: { value: new THREE.Vector4(0.01, 0.05, 0, 6) },      // density, height falloff, base height, sun tightness
  time: { value: 0 }, tNoise: { value: null as THREE.Texture | null }, tCover: { value: null as THREE.Texture | null },
}
export const FOG = /* glsl */ `
uniform vec3 fCol,fSun,fDir; uniform vec4 fP; uniform float time; uniform sampler2D tNoise;
vec3 airCol(vec3 v){ float s=max(dot(v,fDir),0.); return mix(fCol,fSun,pow(s,fP.w)*.92); }
vec3 breathe(vec3 c,vec3 wp){
  vec3 d=wp-cameraPosition; float L=length(d); vec3 v=d/max(L,1e-3);
  float hy=clamp(v.y*L*fP.y,-20.,20.);
  float od=fP.x*exp(-max(cameraPosition.y-fP.z,0.)*fP.y)*L*(abs(hy)<1e-3?1.:(1.-exp(-hy))/hy);
  float n=texture2D(tNoise,wp.xz*.011+vec2(time*.006,time*.003)).r;
  od*=mix(1.,.55+n*.9,smoothstep(0.,30.,L)*smoothstep(160.,40.,L));
  return mix(c,airCol(v),1.-exp(-od));
}`
export interface Surf { cover?: number; coverCol?: string; wet?: number; macro?: number; low?: number; air?: number; body?: THREE.Vector3; ruin?: [top: number, depth: number]; rag?: boolean; skin?: boolean }
/** Teach a standard material about the air, snow or ash settling on it, damp and large scale staining. */
export function weather<T extends THREE.MeshStandardMaterial>(m: T, s: Surf = {}): T {
  const u = { ...air, sCover: { value: s.cover ?? 0 }, sCol: { value: new THREE.Color(s.coverCol ?? '#dfe6ee') }, sWet: { value: s.wet ?? 0 }, sMacro: { value: s.macro ?? 0.5 }, sLow: { value: s.low ?? 0 }, sAir: { value: s.air ?? 1 } }
  m.userData.u = u; m.userData.s = s; const ru = s.ruin ? { sRuin: { value: new THREE.Vector2(...s.ruin) } } : null; const bu = s.body ? { cBody: { value: s.body } } : null
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u, bu, ru)
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;')
      .replace('#include <fog_vertex>', `vec4 wp_=vec4(transformed,1.);
#ifdef USE_INSTANCING
 wp_=instanceMatrix*wp_;
#endif
 vWP=(modelMatrix*wp_).xyz;`)
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vWP; uniform float sCover,sWet,sMacro,sLow,sAir; uniform vec3 sCol; uniform sampler2D tCover;${FOG}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
 vec3 wn=inverseTransformDirection(normal,viewMatrix);
 float na=texture2D(tNoise,vWP.xz*.045+vWP.y*.031).r, nb=texture2D(tNoise,(vWP.xy+vWP.zz)*.13).g;
 diffuseColor.rgb*=mix(1.,.45+na*.75+nb*.35,sMacro);
 roughnessFactor=mix(roughnessFactor,mix(.16,.5,smoothstep(.35,.65,na)),sWet*smoothstep(.2,.8,wn.y+.4));
 diffuseColor.rgb*=1.-sWet*.45;
 float cv=sCover*smoothstep(.42,.72,wn.y+(nb-.5)*.7+(na-.5)*.3);
 cv=max(cv,sLow*smoothstep(1.6,.0,vWP.y-na*1.6)*sCover);
 vec3 ct=texture2D(tCover,vWP.xz*.22).rgb; diffuseColor.rgb=mix(diffuseColor.rgb,sCol*(.75+ct*.35),cv);
 roughnessFactor=mix(roughnessFactor,.85,cv); metalnessFactor*=1.-cv;`)
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\n gl_FragColor.rgb=mix(gl_FragColor.rgb,breathe(gl_FragColor.rgb,vWP),sAir);')
    // cloth is thin and lamps cast no shadow maps, so a body has to shade its own far side
    if (bu) sh.fragmentShader = sh.fragmentShader.replace('uniform vec3 sCol;', 'uniform vec3 sCol,cBody;').replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace(/getPointLightInfo\([^;]*;/, (q) => q + ' { vec3 uv_=(viewMatrix*vec4(0.,1.,0.,0.)).xyz, cv_=(viewMatrix*vec4(cBody,1.)).xyz, a_=geometryPosition-cv_, b_=pointLight.position-cv_; a_-=uv_*dot(a_,uv_); b_-=uv_*dot(b_,uv_); directLight.color*=smoothstep(-.12,.32,dot(normalize(a_),normalize(b_)))*.5; }'))
    // broken masonry: the top of a wall is eaten away brick by brick
    if (ru) {
      sh.vertexShader = sh.vertexShader.replace('varying vec3 vWP;', 'varying vec3 vWP; varying vec4 vLP;').replace('vWP=(modelMatrix*wp_).xyz;', `vWP=(modelMatrix*wp_).xyz;\n vLP=vec4(position,0.);\n#ifdef USE_INSTANCING\n vLP.w=instanceMatrix[3].x*.37+instanceMatrix[3].z*.21;\n#endif`)
      sh.fragmentShader = sh.fragmentShader.replace('uniform vec3 sCol;', 'uniform vec3 sCol; uniform vec2 sRuin; varying vec4 vLP;').replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
 float rw_=floor(vLP.y/.27), bx_=floor(vLP.x/.44+.5*mod(rw_,2.)); float rn_=smoothstep(.34,.66,texture2D(tNoise,vec2(bx_*.02+vLP.w,vLP.w*.7+floor(vLP.z/.5)*.013)).r)+.05*(fract(sin(bx_*12.9+vLP.w)*43758.5)-.5);
 if((rw_+1.)*.27>sRuin.x-sRuin.y*max(rn_,.03)) discard;`).replace('#include <map_fragment>', '#include <map_fragment>\n if(!gl_FrontFacing) diffuseColor.rgb*=.32;')
    }
    if (s.skin) {
      sh.vertexShader = sh.vertexShader.replace('varying vec3 vWP;', 'varying vec3 vWP; attribute float skin; varying float vSk;').replace('vWP=(modelMatrix*wp_).xyz;', 'vWP=(modelMatrix*wp_).xyz;\n vSk=skin;')
      sh.fragmentShader = sh.fragmentShader.replace('varying vec3 vWP;', 'varying vec3 vWP; varying float vSk;').replace('#include <lights_physical_fragment>', 'metalnessFactor*=1.-vSk; roughnessFactor=mix(roughnessFactor,.95,vSk); diffuseColor.rgb*=mix(1.,1.9,vSk); normal=normalize(mix(normal,normalize(vNormal),vSk));\n#include <lights_physical_fragment>')
        .replace('#include <opaque_fragment>', 'outgoingLight=mix(outgoingLight,outgoingLight*.8+diffuseColor.rgb*.045,vSk);\n#include <opaque_fragment>')
    }
    // travelled cloth: torn hem, moth holes, mud, and dust that catches the light at the edges
    if (s.rag) {
      sh.vertexShader = sh.vertexShader.replace('varying vec3 vWP;', 'varying vec3 vWP; varying vec2 vRU;').replace('vWP=(modelMatrix*wp_).xyz;', 'vWP=(modelMatrix*wp_).xyz;\n vRU=uv;')
      sh.fragmentShader = sh.fragmentShader.replace('varying vec3 vWP;', 'varying vec3 vWP; varying vec2 vRU;').replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
 float ht_=vRU.y/2.565, r1_=texture2D(tNoise,vec2(vRU.x*.21,.37)).r, r2_=texture2D(tNoise,vec2(vRU.x*1.9,vRU.y*.12)).g, r3_=texture2D(tNoise,vRU*.42+.2).r;
 float cut_=1.-(.015+.2*smoothstep(.42,.72,r1_)+.075*smoothstep(.4,.7,r2_)); if(ht_>cut_) discard; if(ht_>.5&&r3_>.735-ht_*.05) discard;`).replace('#include <map_fragment>', `#include <map_fragment>
 float mud_=smoothstep(.55,1.,ht_+(r3_-.5)*.7); diffuseColor.rgb=mix(diffuseColor.rgb*(.72+.6*r2_),vec3(.045,.034,.025)*(.7+r3_),mud_*.8); diffuseColor.rgb*=mix(1.,.45,smoothstep(.05,.0,cut_-ht_));`)
        .replace('#include <opaque_fragment>', 'outgoingLight+=(diffuseColor.rgb*.9+.02)*fCol*pow(1.-abs(dot(normal,normalize(vViewPosition))),3.)*.55;\n#include <opaque_fragment>')
    }
  }
  m.customProgramCacheKey = () => 'w' + m.type + (bu ? 'b' : '') + (ru ? 'r' : '') + (s.rag ? 'g' : '') + (s.skin ? 's' : '')
  return m
}

/** Material.clone() serialises userData, textures and all. Ours holds uniforms, so set it aside. */
export function copyMat<T extends THREE.Material>(m: T): T { const u = m.userData; m.userData = {}; const k = m.clone() as T; m.userData = u; return k }

// ---------------------------------------------------------------- loading
const manager = new THREE.LoadingManager(), gl = new GLTFLoader(manager).setMeshoptDecoder(MeshoptDecoder), tl = new THREE.TextureLoader(manager), hl = new HDRLoader(manager)
/** How much of the first place has arrived, counted in bytes. */
/** Browsers keep files for an hour. A file that changed gets a new address, so nobody plays with half an old version. */
export const fresh = (u: string) => (SIZES[u] ? `${u}?v=${SIZES[u].toString(36)}` : u)
export function loading(f: (k: number) => void) { let got = 0; const seen = new Set<string>(); manager.onProgress = (url) => { const u = url.split('?')[0], n = SIZES[u]; if (!n || seen.has(u)) return; seen.add(u); arrived.add(u); got += n; f(Math.min(1, got / FIRST)) } }
const arrived = new Set<string>()
/** Everything behind the doors, one file after another, while the first place is being played. The full game never fetches what only the first look needs. */
export async function fetchRest() { for (const u of Object.keys(SIZES)) if (!arrived.has(u) && !NEXT.includes(u) && !LATER.includes(u)) try { await (await fetch(fresh(u), { priority: 'low' } as RequestInit)).arrayBuffer() } catch { return } }
/** Everything the first look needs, before it starts, so that nobody ever stands in front of a black screen. Counts real bytes. */
export async function fetchNext(f: (k: number) => void) {
  const list = [...NEXT.filter((u) => !u.includes('evening') && !SOON.includes(u)), '/sky/self.hdr', '/sky/self.webp', '/sky/dawn.hdr'].sort((a, b) => SIZES[b] - SIZES[a]), all = list.reduce((a, u) => a + SIZES[u], 0); let got = 0
  const one = async () => { for (let u = list.shift(); u; u = list.shift()) try { const r = (await fetch(fresh(u))).body!.getReader(); for (;;) { const { done, value } = await r.read(); if (done) break; got += value.length; f(Math.min(1, got / all)) } arrived.add(u) } catch { /* then it is loaded when it is needed */ } }
  await Promise.all([one(), one(), one(), one()])
  // the places further away come while you are still at home
  void (async () => { for (const u of SOON) try { await (await fetch(fresh(u), { priority: 'low' } as RequestInit)).arrayBuffer() } catch { return } })()
}
const SOON = ['/m/mimic.glb', '/m/brass_goblets.glb', '/m/skull.glb', '/m/kite_shield.glb', '/t/burned_ground_01_d.webp', '/t/burned_ground_01_n.webp', '/t/burned_ground_01_r.webp', '/t/ice_d.webp', '/m/marble.glb', '/t/marb_d.webp', '/t/marb_n.webp', '/t/crack.webp', '/t/cloud.webp', '/m/feast.glb', '/m/mouth.glb', '/t/flesh.webp', '/t/flesh_n.webp', '/m/house.glb', '/m/star.glb', '/t/velvet_n.webp', '/t/damask.webp', '/s/claps.m4a']
const models = new Map<string, Promise<{ scene: THREE.Group; animations: THREE.AnimationClip[] }>>(), texes = new Map<string, THREE.Texture>()
export const kit: Record<string, THREE.BufferGeometry> = {}
/** The new version only: no picture is bigger than this. On High nothing is made smaller. */
export const most = { on: false, size: 4096, at(step: number) { if (this.on) this.size = step < 2 ? 4096 : step < 5 ? 1024 : 512 } }
/** On a lighter step the pictures on the models are made smaller before they go to the graphics card. */
async function smaller(g: THREE.Object3D, size: number) {
  const all = new Set<THREE.Texture>(); g.traverse((o) => { for (const m of [(o as THREE.Mesh).material ?? []].flat()) for (const v of Object.values(m)) if ((v as THREE.Texture | null)?.isTexture) all.add(v as THREE.Texture) })
  await Promise.all([...all].map(async (t) => { const b = t.image as ImageBitmap; if (!(b instanceof ImageBitmap) || Math.max(b.width, b.height) <= size) return; const k = size / Math.max(b.width, b.height); t.image = await createImageBitmap(b, { resizeWidth: Math.round(b.width * k), resizeHeight: Math.round(b.height * k), resizeQuality: 'high', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); b.close(); t.needsUpdate = true }))
}
export function model(name: string) { let p = models.get(name); if (!p) models.set(name, (p = gl.loadAsync(fresh(`/m/${name}.glb`)).then(async (g) => { const size = name === 'you' || name === 'neri' ? most.size * 2 : most.size; if (size < 2048) await smaller(g.scene, size); return g }) as never)); return p! }
export async function loadKit() { const g = await model('kit'); g.scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) kit[o.name] = bake(o as THREE.Mesh) }) }
/** Undo meshopt quantisation so geometry can be instanced and merged safely. */
export function bake(o: THREE.Mesh) {
  o.updateWorldMatrix(true, false); const g = o.geometry.clone()
  for (const k of ['position', 'normal', 'uv']) { const a = g.attributes[k]; if (!a) continue; const f = new Float32Array(a.count * a.itemSize); for (let i = 0; i < a.count; i++) for (let c = 0; c < a.itemSize; c++) f[i * a.itemSize + c] = a.getComponent(i, c); g.setAttribute(k, new THREE.BufferAttribute(f, a.itemSize)) }
  g.applyMatrix4(o.matrixWorld); return g
}
let aniso = 8
/** The new version unpacks its pictures beside the game, not in it. A picture that has to be unpacked at the moment it is needed stops everything for a moment. */
async function unpack(url: string, size: number) {
  const o = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' } as const, b = await createImageBitmap(await (await fetch(url)).blob(), { ...o, imageOrientation: 'flipY' }); if (b.width <= size) return b
  const s = await createImageBitmap(b, { ...o, resizeWidth: size, resizeHeight: Math.round((b.height * size) / b.width), resizeQuality: 'high' }); b.close(); return s
}
function bitmap(url: string, size: number) {
  const t = new THREE.Texture(); t.flipY = false; manager.itemStart(url)
  void unpack(url, size).then((b) => { t.image = b; t.needsUpdate = true }, () => tl.loadAsync(url).then((q) => { t.image = q.image; t.flipY = true; t.needsUpdate = true })).catch(() => {}).then(() => manager.itemEnd(url)); return t
}
export function tex(file: string, srgb = false, repeat = 1) {
  const key = file + srgb + repeat; let t = texes.get(key)
  if (!t) { const size = most.size; t = most.on ? bitmap(fresh(`/t/${file}.webp`), size) : tl.load(fresh(`/t/${file}.webp`)); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); t.anisotropy = aniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace; texes.set(key, t) }
  return t
}
/** A scanned material: colour, normal, and packed occlusion / roughness / metal. */
export function scanned(name: string, o: { repeat?: number; tint?: string; normal?: number; rough?: number; metal?: number; side?: THREE.Side } & Surf = {}) {
  const r = o.repeat ?? 1, arm = tex(name + '_r', false, r)
  return weather(new THREE.MeshStandardMaterial({ map: tex(name + '_d', true, r), normalMap: tex(name + '_n', false, r), normalScale: new THREE.Vector2(1, 1).multiplyScalar(o.normal ?? 1), roughnessMap: arm, aoMap: arm, metalnessMap: arm, roughness: o.rough ?? 1, metalness: o.metal ?? 0, color: o.tint ?? '#ffffff', side: o.side ?? THREE.FrontSide }), o)
}
/** Where the hero stands, seen from the eye. w is 0 when nothing should be opened. */
export const hole = { value: new THREE.Vector4(0, 0, -5, 0) }
/** Very big things step aside: whatever is between the eye and the hero, or in front of the lens, turns into a fine grid and is gone. */
export function see(g: THREE.Object3D) {
  const done = new Set<THREE.Material>(); g.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial; if (!m || !m.isMeshStandardMaterial || done.has(m)) return; done.add(m)
    const was = m.onBeforeCompile, key = m.customProgramCacheKey.call(m); m.customProgramCacheKey = () => `${key}|see`
    m.onBeforeCompile = (sh, r) => { was.call(m, sh, r); sh.uniforms.uHole = hole; sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 uHole;').replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
 if(uHole.w>.0){ vec3 qh=-vViewPosition; float Lh=length(uHole.xyz), th=dot(qh,uHole.xyz)/Lh, oh=length(qh-uHole.xyz/Lh*th); float ah=th<Lh-.7?smoothstep(1.35,.75,oh/mix(.8,1.7,clamp(th/Lh,0.,1.))):0.; ah=max(ah,smoothstep(3.6,1.6,length(qh))); if(fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))<ah*uHole.w) discard; }`) } })
}
/** Fetch a scanned prop as one group, relit by our air. */
export async function prop(name: string, s: Surf & { tint?: string; metal?: number; rough?: number } = {}) {
  const g = (await model(name)).scene.clone(true)
  g.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; const k = (m.material as THREE.MeshStandardMaterial).clone(); if (s.tint) k.color.set(s.tint); if (s.metal !== undefined) k.metalness = s.metal; if (s.rough !== undefined) k.roughness = s.rough; for (const t of [k.map, k.normalMap]) if (t) t.anisotropy = aniso; m.material = weather(k, s); m.castShadow = m.receiveShadow = true })
  return g
}
export function many(geo: THREE.BufferGeometry, mat: THREE.Material, list: THREE.Matrix4[], shadow = true) {
  const m = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((q, i) => m.setMatrixAt(i, q)); m.castShadow = shadow; m.receiveShadow = true; m.computeBoundingSphere(); return m
}
const _e = new THREE.Euler(), _q = new THREE.Quaternion()
export const at = (x: number, y: number, z: number, ry = 0, s: number | [number, number, number] = 1, rx = 0, rz = 0) =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)).clone(), Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s))

// ---------------------------------------------------------------- mood
export interface Mood {
  sky: string; turn: number; skyTint: string; skyGain: number; sat: number; horizon: number
  fog: string; fogSun: string; density: number; fall: number; base: number; tight: number
  sun: string; sunPower: number; sunDir: [number, number, number]; env: number; envTint?: string
  exposure: number; lift: string; gain: string; bloom: number; rays: number; contrast: number; final: number; shadow?: number
}
export class Sky {
  mesh: THREE.Mesh; private mat: THREE.ShaderMaterial
  constructor() {
    this.mat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: true, uniforms: { ...air, map: { value: null }, turn: { value: 0 }, tint: { value: new THREE.Color() }, k: { value: new THREE.Vector3(1, 1, 8) }, stars: { value: 0 } },
      vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
      fragmentShader: `varying vec3 vD; uniform sampler2D map; uniform float turn,stars; uniform vec3 tint,k; ${FOG}
      float h31(vec3 p){ p=fract(p*.3183+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
      void main(){ vec3 d=normalize(vD); vec3 e=normalize(vec3(d.x,abs(d.y)+.004,d.z)); float az=atan(e.z,e.x)/6.2831853+.5+turn+time*.00025;
       vec3 c=texture2D(map,vec2(az,asin(e.y)/3.14159265+.5)).rgb; float l=dot(c,vec3(.2126,.7152,.0722));
       c=mix(vec3(l),c,k.y)*tint*k.x; c+=pow(l,6.)*k.x*tint*1.5;
       if(stars>0.){ vec3 q=d*220.; vec3 i=floor(q); float r=h31(i); vec3 f=fract(q)-.5; float st=smoothstep(.32,.0,length(f))*step(.994,r)*(.4+.6*sin(time*2.+r*900.)); c+=st*stars*vec3(.8,.9,1.); }
       float a=exp(-max(d.y,0.)*k.z); if(d.y<0.) a=1.; gl_FragColor=vec4(mix(c,airCol(d),a),1.); }` })
    this.mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(900, 4), this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = -1
  }
  set(m: Mood, t: THREE.Texture) { const u = this.mat.uniforms; u.map.value = t; u.turn.value = m.turn; u.tint.value.set(m.skyTint); u.k.value.set(m.skyGain, m.sat, m.horizon) }
  get u() { return this.mat.uniforms }
}

// ---------------------------------------------------------------- film
const QUAD = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }'
const pass = (f: string, u: Record<string, THREE.IUniform>) => new THREE.ShaderMaterial({ vertexShader: QUAD, fragmentShader: f, uniforms: u, depthTest: false, depthWrite: false })
export class Film {
  private quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); private sc = new THREE.Scene()
  private main!: THREE.WebGLRenderTarget; private ao!: THREE.WebGLRenderTarget; private ao2!: THREE.WebGLRenderTarget; private ray!: THREE.WebGLRenderTarget; private ray2!: THREE.WebGLRenderTarget; private down: THREE.WebGLRenderTarget[] = []; private up: THREE.WebGLRenderTarget[] = []; private soft: THREE.WebGLRenderTarget[] = []
  useAO = true; msaa = 4; useDof = true; useRays = true; levels = 6
  mDown = pass('varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float first; vec3 s(vec2 o){ vec3 c=texture2D(t,vUv+o*px).rgb; if(first>.5){ c=min(c,vec3(24.)); float l=max(c.r,max(c.g,c.b)); c*=1./(1.+l*.04);} return c; } void main(){ vec3 c=s(vec2(0.))*.25+(s(vec2(1.,1.))+s(vec2(-1.,1.))+s(vec2(1.,-1.))+s(vec2(-1.,-1.)))*.125+(s(vec2(2.,0.))+s(vec2(-2.,0.))+s(vec2(0.,2.))+s(vec2(0.,-2.)))*.0625; gl_FragColor=vec4(c,1.); }', { t: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 } })
  mUp = pass('varying vec2 vUv; uniform sampler2D t,b; uniform vec2 px; void main(){ vec3 c=texture2D(t,vUv).rgb*4.; c+=(texture2D(t,vUv+px*vec2(1.,0.)).rgb+texture2D(t,vUv-px*vec2(1.,0.)).rgb+texture2D(t,vUv+px*vec2(0.,1.)).rgb+texture2D(t,vUv-px*vec2(0.,1.)).rgb)*2.; c+=texture2D(t,vUv+px).rgb+texture2D(t,vUv-px).rgb+texture2D(t,vUv+px*vec2(1.,-1.)).rgb+texture2D(t,vUv+px*vec2(-1.,1.)).rgb; gl_FragColor=vec4(c/16.*.62+texture2D(b,vUv).rgb*.38,1.); }', { t: { value: null }, b: { value: null }, px: { value: new THREE.Vector2() } })
  mRay = pass('varying vec2 vUv; uniform sampler2D t,d; uniform vec2 sun; uniform float len,mask; void main(){ vec2 s=(sun-vUv)*len; vec3 c=vec3(0.); float w=0.; float j=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584)))); for(int i=0;i<14;i++){ float f=(float(i)+j)/14.; vec2 p=vUv+s*f; vec3 q=min(texture2D(t,p).rgb,vec3(6.)); if(mask>.5) q*=step(.99995,texture2D(d,p).r); float k=1.-f*.75; c+=q*k; w+=k; } gl_FragColor=vec4(c/w,1.); }', { t: { value: null }, d: { value: null }, sun: { value: new THREE.Vector2() }, len: { value: 0.5 }, mask: { value: 1 } })
  mAO = pass(`varying vec2 vUv; uniform sampler2D d; uniform mat4 ip,pr; uniform vec2 px; vec3 P(vec2 u){ vec4 q=ip*vec4(vec3(u,texture2D(d,u).r)*2.-1.,1.); return q.xyz/q.w; }
   void main(){ float z=texture2D(d,vUv).r; if(z>.9999){ gl_FragColor=vec4(1.); return; } vec3 p=P(vUv); vec3 a=P(vUv+vec2(px.x,0.))-p,b=p-P(vUv-vec2(px.x,0.)),c=P(vUv+vec2(0.,px.y))-p,e=p-P(vUv-vec2(0.,px.y));
   vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(e.z)?c:e)); float R=.9, o=0.; float j=6.283*fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584)))); float rs=R*pr[1][1]*.5/max(-p.z,.5); rs=min(rs,.18);
   for(int i=0;i<12;i++){ float f=(float(i)+.5)/12.; float t=j+f*15.; vec2 u=vUv+vec2(cos(t)*px.x/px.y,sin(t))*rs*f; vec3 v=P(u)-p; float l=length(v)+1e-4; o+=max(dot(n,v/l)-.08,0.)*smoothstep(R*1.6,R*.2,l); }
   float k=1.-o/12.*2.1; gl_FragColor=vec4(vec3(mix(clamp(k,0.,1.),1.,smoothstep(25.,70.,-p.z))),1.); }`, { d: { value: null }, ip: { value: new THREE.Matrix4() }, pr: { value: new THREE.Matrix4() }, px: { value: new THREE.Vector2() } })
  mDisc = pass('varying vec2 vUv; uniform sampler2D t; uniform vec2 px; void main(){ vec3 c=vec3(0.); float w=0.; for(int i=0;i<28;i++){ float f=sqrt((float(i)+.5)/28.),a=float(i)*2.39996; vec3 q=min(texture2D(t,vUv+vec2(cos(a),sin(a))*f*px).rgb,vec3(9.)); float k=1.+dot(q,vec3(.3))*.6; c+=q*k; w+=k; } gl_FragColor=vec4(c/w,1.); }', { t: { value: null }, px: { value: new THREE.Vector2() } })
  mBlur = pass('varying vec2 vUv; uniform sampler2D t; uniform vec2 px; void main(){ float s=0.; for(int x=-2;x<2;x++)for(int y=-2;y<2;y++) s+=texture2D(t,vUv+(vec2(float(x),float(y))+.5)*px).r; gl_FragColor=vec4(vec3(s/16.),1.); }', { t: { value: null }, px: { value: new THREE.Vector2() } })
  mOut = pass(`varying vec2 vUv; uniform sampler2D t,b,r,ao,d,s1,s2; uniform vec2 nf; uniform float foc,dof; uniform vec3 lift,gain; uniform vec2 px; uniform float ex,bl,ra,con,sat,time,vig,aoOn,warp;
   vec3 aces(vec3 x){ const mat3 a=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777),b_=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); x=a*x; x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.432951)+.238081); return b_*x; }
   float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233))+time)*43758.5453); }
   void main(){ vec2 c=vUv-.5; float q=dot(c,c); vec2 u=vUv; if(warp>0.) u+=vec2(sin(vUv.y*24.+time*5.),cos(vUv.x*20.+time*4.))*.004*warp; vec2 o=c*q*.006;
    vec3 k=vec3(texture2D(t,u+o).r,texture2D(t,u).g,texture2D(t,u-o).b); if(aoOn>.5) k*=mix(1.,texture2D(ao,u).r,.85);
    if(dof>0.){ float z=texture2D(d,u).r; z=nf.x*nf.y/(nf.y-z*(nf.y-nf.x)); float cc=clamp(abs(1./z-1./foc)*foc*dof,0.,1.); if(z<foc) cc=clamp(cc*.7,0.,1.); vec3 b1=texture2D(s1,u).rgb,b2=texture2D(s2,u).rgb; k=mix(k,mix(b1,b2,smoothstep(.45,1.,cc)),smoothstep(.12,.5,cc)); }
    k=mix(k,texture2D(b,u).rgb*1.6,bl)+texture2D(r,u).rgb*ra; k*=ex; k=aces(k*1.35); k=clamp(k,0.,1.);
    k=pow(k,vec3(1./2.2)); float l=dot(k,vec3(.2126,.7152,.0722)); k=mix(vec3(l),k,sat); k=(k-.5)*con+.5; k=k*gain+lift*(1.-k); k*=1.-q*vig;
    k+=(h(gl_FragCoord.xy)-.5)*(.035*(1.-l)+.012); gl_FragColor=vec4(k,1.); }`, { t: { value: null }, b: { value: null }, r: { value: null }, ao: { value: null }, d: { value: null }, s1: { value: null }, s2: { value: null }, nf: { value: new THREE.Vector2(0.1, 2600) }, foc: { value: 5 }, dof: { value: 0 }, lift: { value: new THREE.Color(0, 0, 0) }, gain: { value: new THREE.Color(1, 1, 1) }, px: { value: new THREE.Vector2() }, ex: { value: 1 }, bl: { value: 0.12 }, ra: { value: 0.4 }, con: { value: 1.05 }, sat: { value: 1 }, time: { value: 0 }, vig: { value: 0.75 }, aoOn: { value: 1 }, warp: { value: 0 } })
  constructor(private r: THREE.WebGLRenderer) { this.quad.frustumCulled = false; this.sc.add(this.quad) }
  resize(w: number, h: number) {
    for (const x of [this.main, this.ao, this.ao2, this.ray, this.ray2, ...this.down, ...this.up, ...this.soft]) x?.dispose()
    const T = (a: number, b: number, o: THREE.RenderTargetOptions = {}) => new THREE.WebGLRenderTarget(Math.max(2, a | 0), Math.max(2, b | 0), { type: THREE.HalfFloatType, depthBuffer: false, ...o })
    this.main = T(w, h, { samples: this.msaa, depthBuffer: true }); this.main.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType)
    this.ao = T(w / 2, h / 2, { type: THREE.UnsignedByteType }); this.ao2 = T(w / 2, h / 2, { type: THREE.UnsignedByteType }); this.ray = T(w / 4, h / 4); this.ray2 = T(w / 4, h / 4)
    this.soft = [T(w / 2, h / 2), T(w / 3, h / 3)]; this.down = []; this.up = []; for (let i = 1; i <= this.levels; i++) { this.down.push(T(w >> i, h >> i)); this.up.push(T(w >> i, h >> i)) }
  }
  private go(m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) { this.quad.material = m; this.r.setRenderTarget(to); this.r.render(this.sc, this.cam) }
  private s3 = new THREE.Vector3()
  render(scene: THREE.Scene, cam: THREE.PerspectiveCamera, sunDir: THREE.Vector3) {
    const r = this.r; r.setRenderTarget(this.main); r.render(scene, cam)
    const M = this.main.texture, D = this.main.depthTexture
    if (this.useAO) { const u = this.mAO.uniforms; u.d.value = D; u.ip.value.copy(cam.projectionMatrixInverse); u.pr.value.copy(cam.projectionMatrix); u.px.value.set(1 / this.main.width, 1 / this.main.height); this.go(this.mAO, this.ao); this.mBlur.uniforms.t.value = this.ao.texture; this.mBlur.uniforms.px.value.set(1 / this.ao.width, 1 / this.ao.height); this.go(this.mBlur, this.ao2) }
    let src = M, w = this.main.width, h = this.main.height
    this.down.forEach((d, i) => { const u = this.mDown.uniforms; u.t.value = src; u.px.value.set(1 / w, 1 / h); u.first.value = i ? 0 : 1; this.go(this.mDown, d); src = d.texture; w = d.width; h = d.height })
    for (let i = this.down.length - 2; i >= 0; i--) { const u = this.mUp.uniforms, a = i === this.down.length - 2 ? this.down[i + 1] : this.up[i + 1]; u.t.value = a.texture; u.b.value = this.down[i].texture; u.px.value.set(1 / a.width, 1 / a.height); this.go(this.mUp, this.up[i]) }
    const blur = this.mOut.uniforms.dof.value; if (!this.useDof) this.mOut.uniforms.dof.value = 0; if (this.mOut.uniforms.dof.value > 0) { const a = this.main.width / this.main.height, u = this.mDisc.uniforms; u.t.value = this.down[0].texture; u.px.value.set(0.0035, 0.0035 * a); this.go(this.mDisc, this.soft[0]); u.px.value.set(0.0085, 0.0085 * a); this.go(this.mDisc, this.soft[1]) }
    const o = this.mOut.uniforms, s = this.s3.copy(cam.position).addScaledVector(sunDir, 500).project(cam), front = sunDir.dot(cam.getWorldDirection(new THREE.Vector3())) > 0
    let ra = 0
    if (this.useRays && front && o.ra.value > 0) { const u = this.mRay.uniforms; u.sun.value.set(s.x * 0.5 + 0.5, s.y * 0.5 + 0.5); u.t.value = M; u.d.value = D; u.mask.value = 1; u.len.value = 0.9; this.go(this.mRay, this.ray); u.t.value = this.ray.texture; u.mask.value = 0; u.len.value = 0.14; this.go(this.mRay, this.ray2); ra = clamp(1.5 - Math.max(Math.abs(s.x), Math.abs(s.y)) * 0.6) }
    const keep = o.ra.value; o.ra.value = keep * ra
    o.t.value = M; o.b.value = this.up[0].texture; o.r.value = this.ray2.texture; o.ao.value = this.ao2.texture; o.d.value = D; o.s1.value = this.soft[0].texture; o.s2.value = this.soft[1].texture; o.aoOn.value = this.useAO ? 1 : 0
    this.go(this.mOut, null); o.ra.value = keep; o.dof.value = blur
  }
}

// ---------------------------------------------------------------- water
export function water(skyU: Record<string, THREE.IUniform>, o: { deep: string; shore: string; size?: number; calm?: number; gain?: number }) {
  const m = new THREE.ShaderMaterial({ transparent: true, uniforms: { ...air, map: skyU.map, turn: skyU.turn, tint: skyU.tint, k: skyU.k, w: { value: tex('water') }, deep: { value: new THREE.Color(o.deep) }, calm: { value: o.calm ?? 1 }, lamp: { value: new THREE.Vector4(0, 0, 0, 0) }, sunC: { value: new THREE.Color('#ffffff') } },
    vertexShader: 'varying vec3 vWP; void main(){ vec4 p=modelMatrix*vec4(position,1.); vWP=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }',
    fragmentShader: `varying vec3 vWP; uniform sampler2D map,w; uniform float turn,calm; uniform vec3 tint,k,deep,sunC; uniform vec4 lamp; ${FOG}
    float ground(vec2 p){ ${o.shore} }
    vec3 sky(vec3 e,float lod){ e.y=max(e.y,.01); e=normalize(e); float az=atan(e.z,e.x)/6.2831853+.5+turn; vec3 c=textureLod(map,vec2(az,asin(e.y)/3.14159265+.5),lod).rgb; float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,k.y)*tint*k.x; return mix(c,airCol(e),exp(-e.y*k.z)); }
    void main(){ vec3 v=vWP-cameraPosition; float L=length(v); v/=L; vec2 p=vWP.xz;
     vec4 a=texture2D(w,p*.018+time*vec2(.006,.009)),b=texture2D(w,p*.071+time*vec2(-.013,.017)),c=texture2D(w,p*.29+time*vec2(.03,-.02));
     vec2 n2=((a.xy-.5)*1.1+(b.xy-.5)*.8+(c.xy-.5)*.55*smoothstep(60.,5.,L))*calm; vec3 n=normalize(vec3(n2.x*.42,1.,n2.y*.42));
     n=normalize(mix(n,vec3(0.,1.,0.),smoothstep(80.,900.,L)*.75));
     vec3 r=reflect(v,n); float F=.02+.98*pow(1.-max(dot(-v,n),0.),5.); vec3 col=mix(deep,sky(r,2.),F);
     float hh=(a.w-.5)*2.+(b.w-.5); col+=deep*max(hh,0.)*.7;
     col+=sunC*pow(max(dot(r,fDir),0.),240.)*3.*calm+sunC*pow(max(dot(r,fDir),0.),24.)*.12;
     vec3 ld=lamp.xyz-vWP; float dl=length(ld); vec3 hl=normalize(ld/dl-v); col+=vec3(1.,.55,.2)*lamp.w*(pow(max(dot(n,hl),0.),90.)*2.2)/(1.+dl*dl*.12);
     float g=ground(p)+(texture2D(tNoise,p*.09).r-.5)*.16; float sw=sin(time*.55+p.y*.05+texture2D(tNoise,p*.02).g*5.)*.05; float dp=sw-g; 
     float fo=texture2D(w,p*.33+time*.02).w, fn=texture2D(tNoise,p*.6-time*.02).b;
     float foam=smoothstep(.13,.0,dp)*smoothstep(.42,.62,fo*.6+fn*.55)+smoothstep(.035,.0,dp)*.55; foam+=smoothstep(.72,.95,a.w*.6+b.w*.5)*.35*smoothstep(3.,25.,dp*60.)*smoothstep(.35,.7,fn);
     float lum=dot(airCol(vec3(0.,.3,-1.)),vec3(.33)); col=mix(col,vec3(lum)*1.15,clamp(foam,0.,.9));
     float al=smoothstep(-.012,.02,dp)*mix(.35,1.,smoothstep(0.,.45,dp)); al=max(al*mix(mix(.75,1.,F),1.,smoothstep(.15,.7,dp)),clamp(foam,0.,1.)*step(-.01,dp));
     gl_FragColor=vec4(breathe(col,vWP),al); }` })
  const g = new THREE.PlaneGeometry(o.size ?? 3000, o.size ?? 3000); g.rotateX(-Math.PI / 2); const q = new THREE.Mesh(g, m); q.renderOrder = 2; return q
}

// ---------------------------------------------------------------- loose air: snow, ash, embers, mist, light
export class Drift {
  points: THREE.Points; private m: THREE.ShaderMaterial
  constructor(n: number, o: { color: string; size: number; box: [number, number, number]; fall: number; sway: number; bright?: number; glow?: boolean }) {
    const g = new THREE.BufferGeometry(), p = new Float32Array(n * 3), s = new Float32Array(n); for (let i = 0; i < n * 3; i++) p[i] = Math.random(); for (let i = 0; i < n; i++) s[i] = Math.random()
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('s', new THREE.BufferAttribute(s, 1))
    this.m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: o.glow ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { ...air, bx: { value: new THREE.Vector3(...o.box) }, col: { value: new THREE.Color(o.color).multiplyScalar(o.bright ?? 1) }, q: { value: new THREE.Vector4(o.size, o.fall, o.sway, 1) }, H: { value: 900 } },
      vertexShader: `attribute float s; uniform vec3 bx; uniform vec4 q; uniform float time,H; varying float a,tw; void main(){ vec3 p=position*bx; p.y-=time*q.y*(.6+s*.8); p.x+=sin(time*(.4+s)+s*40.)*q.z+time*q.z*.6; p.z+=cos(time*(.3+s*.7)+s*70.)*q.z;
        vec3 c=cameraPosition; p=mod(p-c+bx*.5,bx)-bx*.5+c; vec4 v=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*v; float d=-v.z; gl_PointSize=min(q.x*(.4+s*s*1.4)*H/max(d,.3),60.); vec3 e=abs(p-c)/(bx*.5); a=smoothstep(.4,1.6,d)*(1.-smoothstep(.7,1.,max(e.x,max(e.y,e.z)))); tw=.55+.45*sin(time*3.+s*90.); }`,
      fragmentShader: 'uniform vec3 col; varying float a,tw; void main(){ float r=length(gl_PointCoord-.5); float k=smoothstep(.5,.05,r); gl_FragColor=vec4(col*tw,k*a*.85); }' })
    this.points = new THREE.Points(g, this.m); this.points.userData.drift = n; this.points.frustumCulled = false; this.points.renderOrder = 6
  }
}
/** Slow sheets of mist that always face the camera. */
export function mist(list: [number, number, number, number, number][], color: string, alpha: number) {
  const g = new THREE.PlaneGeometry(1, 1), c = new Float32Array(list.length * 4), sz = new Float32Array(list.length * 2)
  list.forEach((l, i) => { c.set([l[0], l[1], l[2], i * 0.37], i * 4); sz.set([l[3], l[4]], i * 2) })
  const ig = new THREE.InstancedBufferGeometry(); ig.index = g.index; ig.setAttribute('position', g.attributes.position); ig.setAttribute('uv', g.attributes.uv); ig.setAttribute('c', new THREE.InstancedBufferAttribute(c, 4)); ig.setAttribute('sz', new THREE.InstancedBufferAttribute(sz, 2)); ig.instanceCount = list.length
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...air, col: { value: new THREE.Color(color) }, al: { value: alpha } },
    vertexShader: 'attribute vec4 c; attribute vec2 sz; varying vec2 vU; varying float vS,vD; varying vec3 vWP; void main(){ vec3 f=c.xyz-cameraPosition; f.y=0.; f=normalize(f); vec3 r=vec3(-f.z,0.,f.x); vec3 p=c.xyz+r*position.x*sz.x+vec3(0.,1.,0.)*position.y*sz.y; vU=uv; vS=c.w; vWP=p; vD=length(c.xyz-cameraPosition); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }',
    fragmentShader: `varying vec2 vU; varying float vS,vD; varying vec3 vWP; uniform vec3 col; uniform float al; ${FOG} void main(){ vec2 q=vU-.5; float e=smoothstep(.5,.1,length(q*vec2(1.,1.15))); float n=texture2D(tNoise,vU*vec2(.55,.3)+vec2(time*.008+vS,vS*1.7)).r*texture2D(tNoise,vU*vec2(1.1,.7)-vec2(time*.013,vS)).r*2.2; vec3 v=normalize(vWP-cameraPosition); gl_FragColor=vec4(mix(col,airCol(v),.6),e*smoothstep(.25,.95,n)*al*smoothstep(3.,14.,vD)); }` })
  const o = new THREE.Mesh(ig, m); o.frustumCulled = false; o.renderOrder = 5; return o
}
/** A shaft of light falling through a window. */
export function shaft(from: THREE.Vector3, dir: THREE.Vector3, w: number, len: number, color: string, power: number) {
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { ...air, col: { value: new THREE.Color(color).multiplyScalar(power) } },
    vertexShader: 'varying vec2 vU; varying vec3 vWP; varying float vD; void main(){ vU=uv; vec4 p=modelMatrix*vec4(position,1.); vWP=p.xyz; vec4 v=viewMatrix*p; vD=-v.z; gl_Position=projectionMatrix*v; }',
    fragmentShader: `varying vec2 vU; varying vec3 vWP; varying float vD; uniform vec3 col; ${FOG} void main(){ float e=smoothstep(0.,.35,vU.x)*smoothstep(1.,.65,vU.x)*smoothstep(0.,.55,vU.y)*smoothstep(1.,.9,vU.y); float n=texture2D(tNoise,vec2(vU.x*.7+vWP.z*.01,vU.y*.12+time*.006)).g; gl_FragColor=vec4(col*e*(.45+n*1.1)*smoothstep(1.,9.,vD),1.); }` })
  const g = new THREE.Group()
  for (const k of [0, Math.PI / 2]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, len), m); p.geometry.translate(0, -len / 2, 0); p.geometry.rotateY(k); p.renderOrder = 4; g.add(p) }
  g.position.copy(from); g.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir.clone().normalize()); return g
}
/** Prints pressed into snow or sand, reused in a ring. */
export class Prints {
  mesh: THREE.InstancedMesh; private a: THREE.InstancedBufferAttribute; private i = 0; private n = 90; col = new THREE.Color('#20242a')
  constructor() { const g = new THREE.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2); this.a = new THREE.InstancedBufferAttribute(new Float32Array(this.n), 1); g.setAttribute('a', this.a)
    this.mesh = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, uniforms: { ...air, col: { value: this.col } }, vertexShader: 'attribute float a; varying vec2 vU; varying float vA; void main(){ vU=uv; vA=a; gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 vU; varying float vA; uniform vec3 col; void main(){ vec2 q=(vU-.5)*2.; float heel=length((q-vec2(0.,-.55))*vec2(1.7,2.1)),sole=length((q-vec2(0.,.22))*vec2(1.35,1.25)); float d=min(heel,sole); float k=smoothstep(.95,.55,d); float rim=smoothstep(.8,.95,d)*smoothstep(1.2,1.,d); gl_FragColor=vec4(mix(col,vec3(1.),rim*.5),(k*.55+rim*.16)*vA); }' }), this.n); this.mesh.frustumCulled = false; this.mesh.renderOrder = 1; this.clear() }
  clear() { for (let i = 0; i < this.n; i++) { this.mesh.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0)); this.a.setX(i, 0) } this.mesh.instanceMatrix.needsUpdate = this.a.needsUpdate = true }
  add(x: number, y: number, z: number, yaw: number, slope = 0) { this.mesh.setMatrixAt(this.i, at(x, y + 0.012, z, yaw + Math.PI, [0.19, 1, 0.36], slope)); this.a.setX(this.i, 1); for (let k = 1; k < 24; k++) { const j = (this.i + k) % this.n; this.a.setX(j, Math.min(this.a.getX(j), k / 24)) } this.i = (this.i + 1) % this.n; this.mesh.instanceMatrix.needsUpdate = this.a.needsUpdate = true }
}
export function flame(size: number, power = 6, color = '#ff9a3d') {
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...air, s: { value: size }, p: { value: power }, col: { value: new THREE.Color(color) }, seed: { value: Math.random() * 10 } },
    vertexShader: 'varying vec2 vU; uniform float s; void main(){ vU=uv; vec4 v=modelViewMatrix*vec4(0.,0.,0.,1.); v.xy+=position.xy*s*vec2(1.,1.6); gl_Position=projectionMatrix*v; }',
    fragmentShader: `varying vec2 vU; uniform float p,seed; uniform vec3 col; ${FOG} void main(){ vec2 q=(vU-vec2(.5,.36))*vec2(2.6,2.); float n=texture2D(tNoise,vec2(vU.x*.35+seed,vU.y*.22-time*.55+seed)).g-.5; q.x+=n*.9*vU.y; float r=length(q*vec2(1.15+max(q.y,0.)*1.9,q.y>0.?.62:1.35)); float k=smoothstep(.62,.0,r); float core=smoothstep(.3,.0,r); float g=smoothstep(1.,.0,length((vU-.5)*2.)); gl_FragColor=vec4(col*(k*k*p+g*g*.18*p*.5)+vec3(1.,.85,.6)*core*p,1.); }` })
  const o = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m); o.renderOrder = 7; return o
}

/** Crows, turning far above. */
export function crows(n: number, c: [number, number, number], r: number) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.35, 0, 0, -0.45, -1.1, 0, -0.1, 0, 0, 0.35, 1.1, 0, -0.1, 0, 0, -0.45], 3)); const s = new Float32Array(n); for (let i = 0; i < n; i++) s[i] = Math.random()
  const ig = new THREE.InstancedBufferGeometry(); ig.setAttribute('position', g.attributes.position); ig.setAttribute('s', new THREE.InstancedBufferAttribute(s, 1)); ig.instanceCount = n
  const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...air, c: { value: new THREE.Vector3(...c) }, r: { value: r } }, vertexShader: 'attribute float s; uniform vec3 c; uniform float r,time; varying vec3 vWP; void main(){ float t=time*(.12+s*.09)+s*40.; vec3 p=position*(.7+s*.6); p.y+=abs(p.x)*sin(time*(5.+s*4.)+s*30.)*.75*step(.0,sin(time*.4+s*20.)+.4); float R=r*(.4+s*.9); float a=-t; p=vec3(cos(a)*p.x+sin(a)*p.z,p.y,-sin(a)*p.x+cos(a)*p.z); p+=c+vec3(cos(t)*R,sin(t*1.7+s*9.)*4.+s*14.,sin(t)*R); vWP=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }', fragmentShader: `varying vec3 vWP; ${FOG} void main(){ gl_FragColor=vec4(breathe(vec3(.006),vWP),1.); }` })
  const o = new THREE.Mesh(ig, m); o.frustumCulled = false; return o
}

// ---------------------------------------------------------------- input
export type Act = 'left' | 'right' | 'up' | 'down' | 'jump' | 'strike' | 'hold' | 'later' | 'run'
const KEYS: Record<string, Act> = { KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', Space: 'jump', KeyJ: 'strike', KeyX: 'strike', KeyE: 'hold', ShiftLeft: 'run', ShiftRight: 'run', KeyL: 'later', KeyQ: 'later' }
export class Input {
  held = new Set<Act>(); private taps = new Set<Act>(); look = { x: 0, y: 0 }; fresh = false; stick = { x: 0, y: 0 }; enabled = true; turn = { x: 0, y: 0 }; get locked() { return document.pointerLockElement !== null }
  /** Whether this browser can hide the mouse and let it turn the view without edges. If not, the edges of the screen turn it. */
  can = matchMedia('(pointer: fine)').matches && 'requestPointerLock' in Element.prototype; private want = false; private tries = 0
  /** Called when the player takes the mouse back. In a browser that is what Esc does. */
  onleave: () => void = () => {}
  /** Take the mouse. A browser refuses for about a second after Esc, so it asks again for a while. */
  grab() { this.want = true; this.tries = 8; this.reach() }
  private reach() { if (!this.can || this.locked || !this.want || this.tries-- <= 0) return; const more = () => setTimeout(() => this.reach(), 260); try { const p = document.getElementById('stage')!.requestPointerLock() as unknown as Promise<void> | undefined; if (p?.catch) p.catch(more); else more() } catch { more() } }
  free() { this.want = false; if (this.locked) document.exitPointerLock() }
  constructor() {
    document.addEventListener('pointerlockchange', () => { document.body.classList.toggle('held', this.locked); if (this.locked) { if (!this.want) document.exitPointerLock() } else if (this.want) { this.want = false; this.onleave() } }); document.body.classList.toggle('nolock', !this.can)
    addEventListener('keydown', (e) => { if (!this.enabled || (e.target as HTMLElement)?.tagName === 'TEXTAREA') return; const a = KEYS[e.code]; if (!a) return; e.preventDefault(); if (!e.repeat) this.press(a) })
    addEventListener('keyup', (e) => { const a = KEYS[e.code]; if (a) this.held.delete(a) })
    addEventListener('blur', () => this.flush())
    addEventListener('pointermove', (e) => { if (this.locked) { this.turn.x += e.movementX; this.turn.y += e.movementY; this.look.x = this.look.y = 0 } else if (e.pointerType === 'mouse') { this.fresh = true; this.look.x = (e.clientX / innerWidth) * 2 - 1; this.look.y = (e.clientY / innerHeight) * 2 - 1 } })
    document.getElementById('stage')!.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') { const id = e.pointerId; let x = e.clientX, y = e.clientY; const st = e.currentTarget as HTMLElement, mv = (q: PointerEvent) => { if (q.pointerId !== id) return; this.turn.x += (q.clientX - x) * 1.6; this.turn.y += (q.clientY - y) * 1.2; x = q.clientX; y = q.clientY }, up = (q: PointerEvent) => { if (q.pointerId !== id) return; st.removeEventListener('pointermove', mv); st.removeEventListener('pointerup', up); st.removeEventListener('pointercancel', up) }; st.addEventListener('pointermove', mv); st.addEventListener('pointerup', up); st.addEventListener('pointercancel', up) } })
    // left hits. Right holds up the lamp, which is how you block. A first click on a loose mouse only takes the mouse.
    document.getElementById('stage')!.addEventListener('mousedown', (e) => { if (!this.enabled) return; const had = this.locked || !this.can; if (!this.locked) this.grab(); if (e.button === 0 && had) this.press('strike', true); else if (e.button === 2) this.held.add('hold') }); addEventListener('mouseup', (e) => { if (e.button === 2) this.held.delete('hold') }); addEventListener('contextmenu', (e) => e.preventDefault())
    document.querySelectorAll<HTMLElement>('[data-act]').forEach((b) => { const a = b.dataset.act as Act; b.addEventListener('pointerdown', (e) => { e.preventDefault(); this.press(a) }); for (const k of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(k, () => this.held.delete(a)) })
    const pad = document.getElementById('pad'); if (pad) { let id = -1; const mv = (e: PointerEvent) => { const r = pad.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width) * 2 - 1, y = ((e.clientY - r.top) / r.height) * 2 - 1, l = Math.max(1, Math.hypot(x, y)); this.stick.x = x / l; this.stick.y = y / l; (pad.firstElementChild as HTMLElement).style.transform = `translate(${this.stick.x * 34}px,${this.stick.y * 34}px)` }
      pad.addEventListener('pointerdown', (e) => { id = e.pointerId; pad.setPointerCapture(id); mv(e) }); pad.addEventListener('pointermove', (e) => { if (e.pointerId === id) mv(e) }); const up = () => { id = -1; this.stick.x = this.stick.y = 0; (pad.firstElementChild as HTMLElement).style.transform = '' }; pad.addEventListener('pointerup', up); pad.addEventListener('pointercancel', up) }
  }
  press(a: Act, tapOnly = false) { this.taps.add(a); if (!tapOnly) this.held.add(a) }
  tapped(a: Act) { return this.taps.delete(a) }
  flush() { this.held.clear(); this.taps.clear() }
  endFrame() { this.taps.clear() }
  axis() { return { x: clamp((this.held.has('right') ? 1 : 0) - (this.held.has('left') ? 1 : 0) + this.stick.x, -1, 1), y: clamp((this.held.has('down') ? 1 : 0) - (this.held.has('up') ? 1 : 0) + this.stick.y, -1, 1) } }
}

// ---------------------------------------------------------------- how rich the picture is
/** From the richest picture to the lightest. The mood, the lights and the fog are the same on every step. mp: millions of pixels. every: shadows are drawn again after this many frames. fine: how many of the drifting specks are drawn. near: how close the kneeling people have to be to be drawn with every fold. */
export const STEPS = [
  { mp: 2.2, ao: true, msaa: 4, dof: true, rays: true, shadow: 2048, every: 1, fine: 1, near: 14 },
  { mp: 1.9, ao: true, msaa: 2, dof: true, rays: true, shadow: 2048, every: 1, fine: 1, near: 12 },
  { mp: 1.5, ao: true, msaa: 2, dof: true, rays: true, shadow: 1024, every: 1, fine: 0.8, near: 10 },
  { mp: 1.1, ao: false, msaa: 2, dof: true, rays: true, shadow: 1024, every: 2, fine: 0.6, near: 9 },
  { mp: 0.8, ao: false, msaa: 0, dof: false, rays: false, shadow: 1024, every: 2, fine: 0.5, near: 8 },
  { mp: 0.55, ao: false, msaa: 0, dof: false, rays: false, shadow: 512, every: 3, fine: 0.35, near: 7 },
  { mp: 0.36, ao: false, msaa: 0, dof: false, rays: false, shadow: 512, every: 4, fine: 0.25, near: 6 }]
/** Where the camera is, and how near something has to be to be drawn in full. */
export const view = { eye: new THREE.Vector3(), near: 14, /** how often a second a cloak is worked out, and how carefully */ cloth: [90, 7] as [number, number] }
export type Quality = 'auto' | 'high' | 'medium' | 'low'
const PLACE = { high: 0, medium: 2, low: 5 }

// ---------------------------------------------------------------- the running game
export class World {
  renderer: THREE.WebGLRenderer; film: Film; scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(46, 1, 0.1, 2600); sky = new Sky(); input = new Input()
  sun = new THREE.DirectionalLight('#fff', 3); sunDir = new THREE.Vector3(0, 0.3, -1); private pmrem: THREE.PMREMGenerator; private envs = new Map<string, THREE.Texture>()
  time = 0; shake = 0; reduced = matchMedia('(prefers-reduced-motion: reduce)').matches; mood!: Mood; light = 1; shadowSpan = 34
  constructor(canvas: HTMLCanvasElement, public sound: Sound, public ui: UI) {
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false }))
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.info.autoReset = true
    aniso = Math.min(8, r.capabilities.getMaxAnisotropy()); this.film = new Film(r); this.pmrem = new THREE.PMREMGenerator(r)
    air.tNoise.value = tex('noise'); air.tCover.value = tex('snow_02_d', true)
    const d = r.getContext().getExtension('WEBGL_debug_renderer_info'); this.card = d ? String(r.getContext().getParameter(d.UNMASKED_RENDERER_WEBGL)) : 'not told by the browser'; this.soft = /swiftshader|llvmpipe|software|basic render/i.test(this.card); r.shadowMap.autoUpdate = false
    const s = this.sun; s.castShadow = true; s.shadow.mapSize.setScalar(2048); s.shadow.bias = -0.0004; s.shadow.normalBias = 0.05; s.shadow.radius = 3
    addEventListener('resize', () => this.resize()); this.resize()
  }
  /** Never sharper than the screen, and never more pixels than this step allows. The words on the screen are not part of this, so they stay sharp. */
  resize() { const w = innerWidth, h = innerHeight, q = Math.min(devicePixelRatio || 1, 1.5, Math.sqrt((STEPS[this.level].mp * 1e6) / (w * h))); this.size = [Math.round(w * q), Math.round(h * q)]; this.renderer.setPixelRatio(q); this.renderer.setSize(w, h, false); this.cam.aspect = w / h; this.cam.fov = w / h < 1 ? 60 : 46; this.cam.updateProjectionMatrix(); this.film.resize(Math.round(w * q), Math.round(h * q)) }
  async setMood(m: Mood) {
    this.mood = m
    const [bg, env] = await Promise.all([this.skyTex(m.sky), this.env(m.sky)])
    this.sky.set(m, bg); this.scene.environment = env; this.scene.environmentIntensity = m.env; this.scene.environmentRotation.y = m.turn * Math.PI * 2
    air.fCol.value.set(m.fog); air.fSun.value.set(m.fogSun); this.sunDir.set(...m.sunDir).normalize(); air.fDir.value.copy(this.sunDir); air.fP.value.set(m.density, m.fall, m.base, m.tight)
    this.sun.color.set(m.sun); this.sun.intensity = m.sunPower; this.shadowSpan = m.shadow ?? 34
    const o = this.film.mOut.uniforms; o.ex.value = m.exposure; o.lift.value.set(m.lift).convertLinearToSRGB(); o.gain.value.set(m.gain).convertLinearToSRGB(); o.bl.value = m.bloom; o.ra.value = m.rays; o.con.value = m.contrast; o.sat.value = m.final
  }
  private skies = new Map<string, Promise<THREE.Texture>>()
  skyTex(n: string) { let p = this.skies.get(n); if (!p) { p = (most.on ? unpack(`/sky/${n}.webp`, most.size * 4).then((b) => { const t = new THREE.Texture(b); t.flipY = false; t.needsUpdate = true; return t }, () => tl.loadAsync(`/sky/${n}.webp`)) : tl.loadAsync(`/sky/${n}.webp`)).then((t) => { t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4; return t }); this.skies.set(n, p) } return p }
  async env(n: string) { let e = this.envs.get(n); if (!e) { const h = await hl.loadAsync(`/sky/${n}.hdr`); const d = h.image.data as unknown as Uint16Array; const cap = THREE.DataUtils.toHalfFloat(12); for (let i = 0; i < d.length; i++) if (d[i] > cap) d[i] = cap; h.mapping = THREE.EquirectangularReflectionMapping; e = this.pmrem.fromEquirectangular(h).texture; h.dispose(); this.envs.set(n, e) } return e }
  /** What a place without a sky mirrors: a small scene of its own. */
  own(s: THREE.Scene) { return this.pmrem.fromScene(s, 0.03, 0.1, 100).texture }
  clear() { this.scene.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && !(m as unknown as THREE.SkinnedMesh).isSkinnedMesh && m.userData.own) m.geometry.dispose() }); this.scene.clear(); this.sun.target = new THREE.Object3D(); this.scene.add(this.sky.mesh, this.sun, this.sun.target) }
  follow(p: THREE.Vector3) {
    this.eye.copy(p)
    const s = this.shadowSpan, c = this.sun.shadow.camera, t = this.sun.target.position, k = (s * 2) / this.sun.shadow.mapSize.x * 4
    t.set(Math.round(p.x / k) * k, 0, Math.round((p.z - s * 0.55) / k) * k); this.sun.position.copy(t).addScaledVector(this.sunDir, 90); if (c.right !== s) { c.left = c.bottom = -s; c.right = c.top = s; c.near = 5; c.far = 200; c.updateProjectionMatrix() }
  }
  /** A second, much smaller world. While it is set, the camera looks at that one, and the big one waits. */
  stage: THREE.Scene | null = null
  // ---- lamps
  private pool: { l: THREE.PointLight; of: THREE.PointLight | null; k: number }[] = Array.from({ length: 5 }, () => { const l = new THREE.PointLight('#fff', 0); l.userData.pool = true; return { l, of: null, k: 0 } }); private eye = new THREE.Vector3(); private lp = new THREE.Vector3()
  /** A lamp costs something on every pixel it could reach, so only the five that matter most right now really shine. Always five, on every step: another number would mean building every material again. The others wait and take over when you come closer. */
  lamps(dt: number) {
    const all: { l: THREE.PointLight; w: number }[] = []
    this.scene.traverseVisible((o) => { for (const c of o.children) { const l = c as THREE.PointLight; if (!l.isPointLight || l.userData.pool) continue; l.visible = false; if (l.intensity < 0.4) continue; l.updateWorldMatrix(true, false); const d = this.lp.setFromMatrixPosition(l.matrixWorld).distanceToSquared(this.eye); all.push({ l, w: (l.intensity / (2 + d)) * (this.pool.some((q) => q.of === l) ? 1.4 : 1) }) } })
    const best = all.sort((a, b) => b.w - a.w).slice(0, this.pool.length).map((q) => q.l)
    this.pool.forEach((q) => {
      if (q.l.parent !== this.scene) { this.scene.add(q.l); q.of = null; q.k = 0 }
      if (q.of && !best.includes(q.of)) { q.k -= dt * 6; if (q.k <= 0 || !q.of.parent) { q.of = null; q.k = 0 } } else if (q.of) q.k = Math.min(1, q.k + dt * 6)
      if (!q.of) { const next = best.find((l) => !this.pool.some((z) => z.of === l)); if (next) { q.of = next; q.k = dt > 0 ? 0.15 : 1 } }
      if (!q.of) { q.l.intensity = 0; return } q.l.color.copy(q.of.color); q.l.distance = q.of.distance; q.l.decay = q.of.decay; q.l.intensity = q.of.intensity * Math.max(0, q.k); q.l.position.setFromMatrixPosition(q.of.matrixWorld) })
  }
  // ---- how rich the picture is, and who decides
  card = ''; soft = false; told: string[] = []; level = 0; size = [0, 0]; quality: Quality = 'auto'; fps = 60; slowest = 0; private f = 0
  private acc = 0; private n = 0; private worst = 0; private settle = 2; private low = 0; private good = 0; private roof = 0; private trial = 0; private hold = 0; private tried: { from: number; fps: number } | null = null
  private to(n: number) {
    n = Math.max(0, Math.min(STEPS.length - 1, n)); const q = STEPS[n], F = this.film, sh = this.sun.shadow; this.level = n; most.at(n); F.useAO = q.ao; F.msaa = q.msaa; F.useDof = q.dof; F.useRays = q.rays; view.near = q.near; view.cloth = n <= 1 ? [90, 7] : n <= 3 ? [60, 6] : [45, 5]
    if (sh.mapSize.x !== q.shadow) { sh.mapSize.setScalar(q.shadow); sh.map?.dispose(); (sh as { map: unknown }).map = null } this.f = 0; this.resize(); this.thin(); this.settle = 2; this.low = this.good = 0
  }
  /** Fewer specks in the air and fewer coins in the pit on the lighter steps. Called again whenever a new place has been built. */
  thin() { const k = STEPS[this.level].fine; this.scene.traverse((o) => { const p = o as THREE.Points; if (p.isPoints && p.userData.drift) p.geometry.setDrawRange(0, Math.round(p.userData.drift * k)); if (o.userData.heap) (o as THREE.InstancedMesh).count = Math.round(o.userData.heap * k) }) }
  choose(q: Quality) { this.quality = q; this.roof = 0; if (q !== 'auto') this.to(PLACE[q]) }
  /** How long one whole picture takes. A few are drawn in a row, because a graphics card that is nearly asleep looks slower than it is. */
  private cost(k: number) { const g = this.renderer.getContext(), px = new Uint8Array(4), t = performance.now(); for (let i = 0; i < k; i++) this.render(0); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); return (performance.now() - t) / k }
  /** While the title is on the screen: draw a few pictures, and start on the richest step this machine can hold. */
  probe() {
    if (this.quality !== 'auto') return; if (this.soft) { this.to(STEPS.length - 1); return } this.to(2); this.cost(2); const time = (n: number) => { this.to(n); this.cost(2); const first = this.cost(3), t = first > 60 ? first : this.cost(8); this.told.push(`${n}: ${t.toFixed(1)}`); return t }
    const mid = time(2); if (mid < 9) { if (time(0) > 12 && time(1) > 12) this.to(2) } else if (mid > 12.5) for (let n = 3; n < STEPS.length && time(n) > (n === 5 ? 27 : 14); n++);
  }
  /** Once a second: a step down when it is not smooth, and slowly a step up when there is room. A step that turned out too heavy is not tried again. When a poorer picture did not make it faster, something else holds it down, like a laptop that saves battery, so the better picture comes back. */
  adapt(dt: number) {
    if (document.hidden || dt > 0.6) { this.acc = this.n = this.worst = 0; return } this.acc += dt; this.n++; this.worst = Math.max(this.worst, dt); if (this.acc < 1) return
    this.fps = this.n / this.acc; /* One single long picture is something being loaded, not a slow computer. */ const fps = this.n > 12 && this.worst > 0.12 ? (this.n - 1) / (this.acc - this.worst) : this.fps; this.slowest = this.worst * 1000; this.acc = this.n = this.worst = 0; if (this.quality !== 'auto') return; if (this.trial > 0) this.trial--; if (this.settle > 0) { this.settle--; return }
    if (this.hold > 0) this.hold--; const bad = fps < (this.level === STEPS.length - 2 ? 33 : 46), q = this.tried; this.tried = null
    if (q && bad && fps < q.fps * 1.08 + 1) { this.to(q.from); this.hold = 45; return }
    if (bad) { this.good = 0; if (this.hold || ++this.low < (fps < 27 ? 1 : 2) || this.level === STEPS.length - 1) return; if (this.trial) this.roof = this.level + 1; this.tried = { from: this.level, fps }; this.to(this.level + (fps < 22 ? 2 : 1)); return }
    this.low = 0; if (fps < 57 || this.level <= this.roof) { this.good = 0; return }
    if (++this.good >= 15) { this.good = 0; if (this.cost(3) < 7) { this.to(this.level - 1); this.trial = 12 } }
  }
  // ---- the new version: a place is made ready in the background, so that the picture does not stop when you see it for the first time
  private known = new WeakSet<THREE.Object3D>(); private toSend: THREE.Texture[] = []; private nextLook = 0; private nextSweep = 1; private busy = false; private kept: { o: THREE.Mesh; t: THREE.Texture[] }[] = []; private idle = new Map<THREE.Texture, number>()
  /** Far away, but you will be there soon. */ soon: { x: number; z: number } | null = null
  /** Called once for every picture. It looks for things that were added since the last time, and prepares how they are drawn without waiting for it. Their pictures go to the graphics card one at a time, shortly before you are there, and leave it again when the place is behind you. */
  warm(dt: number) {
    const r = this.renderer, has = r.properties as { get(o: unknown): { __version?: number; __webglTexture?: unknown; uniforms?: Record<string, { value: unknown }> } }, t = this.toSend.pop(); if (t) { if (t.version > 0) r.initTexture(t); return }
    if (this.stage) return; if ((this.nextSweep -= dt) <= 0) { this.nextSweep = 1; this.sweep(has); return }
    if (this.busy || (this.nextLook -= dt) > 0) return; this.nextLook = 0.25; const fresh: THREE.Mesh[] = []
    this.scene.traverse((o) => { const m = o as THREE.Mesh; if (m.material && fresh.length < 40 && !this.known.has(o)) { this.known.add(o); fresh.push(m) } }); if (!fresh.length) return
    this.busy = true; this.lamps(0); const box = { traverse: (f: (o: THREE.Object3D) => void) => fresh.forEach(f), traverseVisible() {} } as unknown as THREE.Object3D
    void r.compileAsync(box, this.cam, this.scene).catch(() => {}).then(() => {
      for (const o of fresh) { const t = new Set<THREE.Texture>(); for (const m of [o.material].flat()) for (const v of [...Object.values(m), ...Object.values(has.get(m).uniforms ?? {}).map((u) => u?.value)]) { const x = v as THREE.Texture; if (x && x.isTexture && !x.isRenderTargetTexture) t.add(x) } if (t.size) this.kept.push({ o, t: [...t] }) }
      this.busy = false
    })
  }
  /** Things that were made while nobody sees them. They come into the picture when everything about them is prepared. */
  async unveil(veil: THREE.Group) { this.lamps(0); try { await this.renderer.compileAsync(veil, this.cam, this.scene) } catch { /* then the first picture does it */ } for (const c of [...veil.children]) this.scene.add(c); veil.removeFromParent() }
  private at = new THREE.Vector3()
  private near(o: THREE.Mesh) {
    let p: THREE.Object3D | null = o, on = true, place: { x: number; z: number } | null = null; while (p) { if (!p.visible) on = false; place = p.userData.place ?? place; if (!p.parent && p !== this.scene) return false; p = p.parent } if (on) return true
    if (place) return Math.hypot(place.x - view.eye.x, place.z - view.eye.z) < 105 || (!!this.soon && Math.hypot(place.x - this.soon.x, place.z - this.soon.z) < 105); if (o.userData.moves || (o as unknown as THREE.SkinnedMesh).isSkinnedMesh) return true
    const g = o as unknown as THREE.InstancedMesh; if (g.isInstancedMesh ? !g.boundingSphere : !o.geometry.boundingSphere) { if (g.isInstancedMesh) g.computeBoundingSphere(); else o.geometry.computeBoundingSphere() }
    const s = (g.isInstancedMesh ? g.boundingSphere : o.geometry.boundingSphere)!, c = this.at.copy(s.center).applyMatrix4(o.matrixWorld), R = 120 + s.radius; return Math.hypot(c.x - view.eye.x, c.z - view.eye.z) < R || (!!this.soon && Math.hypot(c.x - this.soon.x, c.z - this.soon.z) < R)
  }
  private sweep(has: { get(o: unknown): { __version?: number; __webglTexture?: unknown } }) {
    const all = new Set<THREE.Texture>(), want = new Set<THREE.Texture>(); for (const { o, t } of this.kept) { const n = this.near(o); for (const x of t) { all.add(x); if (n) want.add(x) } }
    for (const x of all) { const up = has.get(x).__webglTexture !== undefined; if (want.has(x)) { this.idle.delete(x); if (!up && x.image && x.version > 0) this.toSend.push(x) } else if (up) { const n = (this.idle.get(x) ?? 0) + 1; if (n > 12) { x.dispose(); this.idle.delete(x) } else this.idle.set(x, n) } }
  }
  render(dt: number) { this.time += dt; view.eye.copy(this.cam.position); air.time.value = this.time; this.film.mOut.uniforms.time.value = this.time % 97; if (this.stage) { this.film.render(this.stage, this.cam, this.sunDir); return } this.lamps(dt); this.renderer.shadowMap.needsUpdate = this.f++ % STEPS[this.level].every === 0; this.film.render(this.scene, this.cam, this.sunDir) }
}
