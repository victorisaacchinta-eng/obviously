import * as THREE from 'three'
import { air, bake, flame, model, tex } from './engine.js'

// The wall with the eight hooks opens the game and closes it, and the same cut letters lie on the morning road.
// Letters are never drawn on top of the stone. They are cut into it, and you read them because light falls
// across the cut from the side: one flank of every stroke is bright, the other is dark.

const V = THREE.Vector3
export interface Cut { text: string; x: number; y: number; size: number; role?: boolean; align?: -1 | 0 | 1 }
const wobble = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return (s - Math.floor(s)) * 2 - 1 }
/** A picture of depth: black is the face of the stone, white is the bottom of the cut. Every letter is set by hand, so none of them stands perfectly straight. */
export function chisel(w: number, h: number, ppm: number, cuts: Cut[]) {
  const c = document.createElement('canvas'); c.width = Math.round(w * ppm); c.height = Math.round(h * ppm); const x = c.getContext('2d')!; x.lineJoin = 'round'; x.textBaseline = 'alphabetic'
  const letters: { ch: string; x: number; y: number; r: number; font: string; px: number }[] = []
  cuts.forEach((q, k) => {
    let px = q.size * ppm, font = '', gap = 0, full = 0; const fit = () => { font = q.role ? `italic 500 ${px}px Grenze, Georgia, serif` : `600 ${px}px 'Grenze Gotisch', Georgia, serif`; x.font = font; gap = px * (q.role ? 0.012 : 0.03); full = x.measureText(q.text).width + gap * (q.text.length - 1) }
    fit(); if (!q.align && full > c.width * 0.86) { px *= (c.width * 0.86) / full; fit() } // a long line gets smaller letters, it never runs off the stone
    const x0 = q.x * ppm - (full * ((q.align ?? 0) + 1)) / 2
    ;[...q.text].forEach((ch, i) => { const n = k * 57 + i; if (ch !== ' ') letters.push({ ch, x: x0 + x.measureText(q.text.slice(0, i)).width + gap * i + wobble(n) * px * 0.009, y: c.height - q.y * ppm + wobble(n + 0.5) * px * 0.012, r: wobble(n + 0.25) * 0.012, font, px }) })
  })
  const each = (f: (q: (typeof letters)[number]) => void) => { for (const q of letters) { x.save(); x.font = q.font; x.translate(q.x, q.y); x.rotate(q.r); f(q); x.restore() } }
  x.fillStyle = '#fff'; each((q) => x.fillText(q.ch, 0, 0)); x.globalCompositeOperation = 'source-atop'
  for (let i = 9; i >= 0; i--) { const v = Math.round((i / 10) * 255); x.strokeStyle = `rgb(${v},${v},${v})`; each((q) => { x.lineWidth = Math.max(1, (i / 10) * q.px * 0.15); x.strokeText(q.ch, 0, 0) }) }
  x.globalCompositeOperation = 'destination-over'; x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height)
  const t = new THREE.CanvasTexture(c); t.format = THREE.RedFormat; t.anisotropy = 8; t.needsUpdate = true; return t
}

// ---------------------------------------------------------------- the wall
export const HOOK = { y: 1.78, z: 0.36 }
const N = 8, W = 17, H = 7.2, STEP = 1.28, X0 = -4.62
const LIGHT = /* glsl */ `
uniform vec4 L[${N}]; uniform vec3 sunD,sunC,amb,man; uniform float time,far,edge; uniform sampler2D tNoise; varying vec3 vP,vN;
const vec3 FL=vec3(1.,.53,.2);
float shade(vec3 p){ vec2 a=man.xy-p.xz, d=normalize(sunD.xz); float s=dot(a,d); float o=length(a-d*s); float y=p.y+s/length(sunD.xz)*sunD.y; return mix(1.,smoothstep(.12,.34,o+max(y-man.z,0.)*1.2),step(0.,s)*step(.1,man.z)); }
vec3 lit(vec3 n,vec3 v,float gl,float sp,out vec3 spec){ spec=vec3(0.); float sd=shade(vP); sd*=mix(1.,smoothstep(-.16,.16,vP.y-edge-vP.x*.13+(texture2D(tNoise,vP.xy*.12).r-.5)*.3),step(.01,edge)); vec3 c=amb*(.62+.38*n.y)+sunC*max(dot(n,sunD),0.)*sd; spec+=sunC*pow(max(dot(n,normalize(sunD+v)),0.),gl)*sp*sd;
 for(int i=0;i<${N};i++){ if(L[i].w<.002) continue; vec3 d=L[i].xyz-vP; float r2=dot(d,d); vec3 l=d*inversesqrt(r2); float k=max(dot(n,l),0.)*L[i].w*(1./(.09+r2)+far/(1.+r2*.3)); c+=FL*k; spec+=FL*k*pow(max(dot(n,normalize(l+v)),0.),gl)*sp; } return c; }`
type Shared = Record<string, THREE.IUniform>
const size = (t?: THREE.Texture) => { const c = t?.image as HTMLCanvasElement | undefined; return new THREE.Vector2(1 / (c?.width ?? 1), 1 / (c?.height ?? 1)) }
function stone(u: Shared, o: { map: string; rep: number; tint: string; nor?: number; gloss?: number; shine?: number; cut?: THREE.Texture; flat?: boolean; plain?: THREE.Texture | null; inner?: number }) {
  const cut = !!o.cut, d = !o.plain && o.plain !== null
  return new THREE.ShaderMaterial({ uniforms: { ...u, map: { value: o.plain ?? (d ? tex(o.map + '_d', true) : null) }, nor: { value: d ? tex(o.map + '_n') : null }, hgt: { value: o.cut ?? null }, px: { value: size(o.cut) }, rep: { value: o.rep }, tint: { value: new THREE.Color(o.tint) }, nk: { value: o.nor ?? 1 }, gl: { value: o.gloss ?? 24 }, sh: { value: o.shine ?? 0.05 }, tNoise: air.tNoise, inner: { value: o.inner ?? 0 } }, side: o.inner ? THREE.DoubleSide : THREE.FrontSide,
    defines: { ...(cut ? { CUT: 1 } : {}), ...(d ? { SCAN: 1 } : {}), ...(o.plain ? { PLAIN: 1 } : {}), ...(o.flat ? { FLAT: 1 } : {}) },
    vertexShader: 'varying vec3 vP,vN; varying vec2 vU; void main(){ vU=uv; vec4 p=modelMatrix*vec4(position,1.); vP=p.xyz; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*p; }',
    fragmentShader: `${LIGHT} varying vec2 vU; uniform sampler2D map,nor,hgt; uniform vec2 px; uniform float rep,nk,gl,sh,inner; uniform vec3 tint;
    void main(){ vec3 v=normalize(cameraPosition-vP), n=normalize(vN), a=tint; if(!gl_FrontFacing) n=-n; float dk=1., g=sh;
    #ifdef SCAN
     #ifdef FLAT
      bool up=n.y>.5; vec2 q=(up?vec2(vP.x,-vP.z):vP.xy)*rep; a*=texture2D(map,q).rgb; vec3 m=texture2D(nor,q).xyz*2.-1.; n=normalize(n+(up?vec3(m.x,0.,-m.y):vec3(m.xy,0.))*nk);
     #else
      vec2 q=vP.xy*rep; a*=texture2D(map,q).rgb; vec3 m=texture2D(nor,q).xyz*2.-1.; n=normalize(n+vec3(m.xy,0.)*nk);
     #endif
     float s1=texture2D(tNoise,vP.xy*.07+vP.z*.05).r, s2=texture2D(tNoise,vP.xy*vec2(.5,.09)).g; a*=.5+s1*.7; float wet=smoothstep(.95,.0,vP.y+(s2-.5)*1.1); a*=1.-wet*.55; g+=wet*.5;
    #endif
    #ifdef PLAIN
     a*=texture2D(map,vU).rgb;
    #endif
    #ifdef CUT
     float h=texture2D(hgt,vU).r; vec2 e=px*1.4; float gx=texture2D(hgt,vU+vec2(e.x,0.)).r-texture2D(hgt,vU-vec2(e.x,0.)).r, gy=texture2D(hgt,vU+vec2(0.,e.y)).r-texture2D(hgt,vU-vec2(0.,e.y)).r;
     n=normalize(n+vec3(gx,gy,0.)*3.4); dk=1.-.62*h; a=mix(a,a*.8+.02,step(.02,h));
    #endif
     vec3 sp; vec3 c=lit(n,v,gl,g,sp); if(inner>0.){ vec3 s2_; c=mix(c,lit(-n,v,gl,g,s2_),.45); }
     gl_FragColor=vec4(a*c*dk+sp*dk,1.); }` })
}
/** Black water in front of the wall. It shows nothing but the flames, and later the morning. */
function black(u: Shared) {
  return new THREE.ShaderMaterial({ uniforms: { ...u, w: { value: tex('water') } }, vertexShader: 'varying vec3 vP,vN; void main(){ vec4 p=modelMatrix*vec4(position,1.); vP=p.xyz; vN=vec3(0.,1.,0.); gl_Position=projectionMatrix*viewMatrix*p; }',
    fragmentShader: `uniform vec4 L[${N}]; uniform vec3 sunC,amb; uniform float time; varying vec3 vP; uniform sampler2D w; void main(){ vec3 v=normalize(vP-cameraPosition); vec2 p=vP.xz; vec4 a=texture2D(w,p*.05+time*vec2(.006,.012)),b=texture2D(w,p*.19+time*vec2(-.017,.021)); vec2 m=(a.xy-.5)*.5+(b.xy-.5)*.32; vec3 n=normalize(vec3(m.x*.34,1.,m.y*.34)), r=reflect(v,n); float F=.03+.97*pow(1.-max(dot(-v,n),0.),5.);
     vec3 c=vec3(.0012,.0017,.0024)+(amb*.55+sunC*.05)*F; { float g=max(n.x*.9+n.z*1.2-.02,0.); c+=vec3(.34,.44,.56)*(1.-min(sunC.r,1.))*g*g*smoothstep(26.,3.,length(vP-cameraPosition))*3.; } for(int i=0;i<${N};i++){ if(L[i].w<.002) continue; vec3 d=normalize(L[i].xyz-vP); float s=max(dot(r,d),0.); c+=vec3(1.,.5,.18)*L[i].w*(pow(s,420.)*5.+pow(s,60.)*.22)*(F*.8+.2); } gl_FragColor=vec4(c,1.); }` })
}
interface Lamp { g: THREE.Group; fire: THREE.Mesh; x: number; y: number; on: number; to: number; seed: number }
export class HookWall {
  group = new THREE.Group(); lamps: Lamp[] = []; hooks: THREE.Vector3[] = []
  private L = Array.from({ length: N }, () => new THREE.Vector4()); private u: Shared
  private constructor() { this.u = { L: { value: this.L }, sunD: { value: new V(-0.86, 0.3, 0.42).normalize() }, sunC: { value: new THREE.Color(0, 0, 0) }, amb: { value: new THREE.Color(0.006, 0.009, 0.013) }, man: { value: new V() }, far: { value: 0 }, edge: { value: 0 }, time: air.time, tNoise: air.tNoise } }
  static async make(ppm = 230) {
    const w = new HookWall(), u = w.u, G = w.group, cuts: Cut[] = [{ text: 'The Sevenfold', x: W / 2, y: 3.42, size: 1.5 }, { text: 'A game by', x: W / 2 - 2.62, y: 0.58, size: 0.38, role: true }, { text: 'Victor Isaac', x: W / 2 + 0.62, y: 0.56, size: 0.74 }]
    const face = new THREE.Mesh(new THREE.PlaneGeometry(W, H).translate(0, H / 2, 0), stone(u, { map: 'stone_tile_wall', rep: 0.42, tint: '#b9b2a8', nor: 0.85, gloss: 18, shine: 0.05, cut: chisel(W, H, ppm, cuts) })); G.add(face)
    const step = new THREE.Mesh(new THREE.BoxGeometry(W, 0.6, 1.9).translate(0, -0.3, 0.95), stone(u, { map: 'worn_rock_natural_01', rep: 0.5, tint: '#6f7278', nor: 0.6, gloss: 30, shine: 0.07, flat: true })); G.add(step)
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(60, 30).rotateX(-Math.PI / 2).translate(0, -0.42, 15), black(u)); G.add(sea)
    // the hooks, hammered by hand, so no two hang quite the same
    const iron = stone(u, { map: '', rep: 1, tint: '#6a625b', gloss: 26, shine: 0.6, plain: null }), worn = stone(u, { map: '', rep: 1, tint: '#c2b5a4', gloss: 60, shine: 2.4, plain: null })
    const plate = new THREE.BoxGeometry(0.13, 0.36, 0.03), knob = new THREE.SphereGeometry(0.022, 8, 6), path = (a: number, b: number) => { const c = new THREE.CatmullRomCurve3([new V(0, 0.16, 0.0), new V(0, 0.17, 0.16), new V(0, 0.1, 0.29), new V(0, 0, 0.35), new V(0, 0.02, 0.42), new V(0, 0.1, 0.44)]), p = Array.from({ length: 12 }, (_, i) => c.getPoint(a + ((b - a) * i) / 11)); return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 16, 0.017, 7) }
    const long = path(0, 1), rub = path(0.5, 0.86); rub.scale(1.25, 1, 1)
    const src = (await model('brass_diya_lantern')).scene, parts: [THREE.BufferGeometry, THREE.Texture | null][] = []; src.updateMatrixWorld(true); src.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && !(m.material as THREE.Material).name.includes('glass')) parts.push([bake(m), (m.material as THREE.MeshStandardMaterial).map]) })
    const brass = parts.map(([g, t]) => [g, stone(u, { map: '', rep: 1, tint: '#ffffff', gloss: 46, shine: 0.5, plain: t, inner: 1 })] as const)
    for (let i = 0; i < N; i++) {
      const x = X0 + i * STEP + wobble(i + 9) * 0.05, y = HOOK.y + wobble(i + 3) * 0.035, h = new THREE.Group(); h.position.set(x, y, 0); h.rotation.z = wobble(i + 5) * 0.035
      const p = new THREE.Mesh(plate, iron); p.position.set(0, 0.17, 0.016); h.add(p, new THREE.Mesh(long, iron)); for (const q of [0.3, 0.04]) { const k = new THREE.Mesh(knob, iron); k.position.set(0, q, 0.035); h.add(k) } if (i === N - 1) h.add(new THREE.Mesh(rub, worn)); G.add(h); w.hooks.push(new V(x, y, HOOK.z))
      const g = new THREE.Group(); g.position.set(x, y + 0.012, HOOK.z); for (const [geo, m] of brass) { const q = new THREE.Mesh(geo, m); q.scale.setScalar(1.75); q.position.y = -0.375 * 1.75; g.add(q) } const f = flame(0.36, 0); f.position.y = -0.52; g.add(f); g.visible = i < N - 1; G.add(g); w.lamps.push({ g, fire: f, x, y, on: 0, to: 0, seed: i * 1.7 })
    }
    return w
  }
  /** Night is only what the lamps give. Morning comes from the left, almost along the wall. */
  morning(k: number) { (this.u.sunC.value as THREE.Color).setRGB(5.4 * k, 3.7 * k, 2.2 * k); (this.u.amb.value as THREE.Color).setRGB(0.006 + 0.075 * k, 0.009 + 0.12 * k, 0.013 + 0.24 * k) }
  /** The sun has only reached the upper part of the wall. Below this height the night is still there. */
  shadow(y: number) { this.u.edge.value = y }
  /** How far the flames reach. When they flare up, they light the letters above them from below. */
  flare(k: number) { this.u.far.value = k }
  /** Someone stands here and keeps the low sun off a piece of the wall. */
  stand(x: number, z: number, h: number) { (this.u.man.value as THREE.Vector3).set(x, z, h) }
  tick(dt: number, time: number, still = false) {
    this.lamps.forEach((q, i) => {
      q.on += (q.to - q.on) * (1 - Math.exp(-(q.to > q.on ? 5 : 9) * dt)); const s = still ? 0 : Math.sin(time * 1.3 + q.seed) * 0.018 + Math.sin(time * 2.1 + q.seed * 2) * 0.008; q.g.rotation.set(Math.sin(time * 0.9 + q.seed) * (still ? 0 : 0.012), q.seed, s)
      const fl = 0.88 + 0.08 * Math.sin(time * 11 + q.seed * 5) + 0.05 * Math.sin(time * 23.7 + q.seed * 3); (q.fire.material as THREE.ShaderMaterial).uniforms.p.value = 6.5 * q.on; q.fire.visible = q.on > 0.01
      this.L[i].set(q.x + s * -0.5, q.y - 0.5, HOOK.z, q.g.visible ? q.on * fl * 0.85 : 0) })
  }
}

// ---------------------------------------------------------------- letters on the morning road
/** Cut letters on a stone that already stands in the world. Only what the cut changes is drawn: the flank that catches the sun, the flank that does not, and the light creeping up. */
export class Carving {
  mesh: THREE.Mesh; private u: Shared; lit = 0
  constructor(w: number, h: number, cuts: Cut[], sun: [number, number, number], ppm = 210) {
    const t = chisel(w, h, ppm, cuts); this.u = { ...air, hgt: { value: t }, px: { value: size(t) }, k: { value: 0 }, dark: { value: 1 }, dir: { value: new V(...sun).normalize() }, size: { value: new THREE.Vector2(w, h) } }
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5, uniforms: this.u,
      vertexShader: 'varying vec2 vU; varying float vD; void main(){ vU=uv; vec4 v=modelViewMatrix*vec4(position,1.); vD=-v.z; gl_Position=projectionMatrix*v; }',
      fragmentShader: `varying vec2 vU; varying float vD; uniform sampler2D hgt,tNoise; uniform vec2 px,size; uniform float k,dark; uniform vec3 dir; void main(){ float h=texture2D(hgt,vU).r; vec2 e=px*1.4; float gx=texture2D(hgt,vU+vec2(e.x,0.)).r-texture2D(hgt,vU-vec2(e.x,0.)).r, gy=texture2D(hgt,vU+vec2(0.,e.y)).r-texture2D(hgt,vU-vec2(0.,e.y)).r;
       vec3 n=normalize(vec3(gx*3.6,gy*3.6,1.)); float d=dot(n,dir)-dir.z; float n1=texture2D(tNoise,vU*size*.35).r, up=smoothstep(.16,-.16,vU.y-k*1.35+.17+(n1-.5)*.22), far=smoothstep(26.,13.,vD);
       float cut=smoothstep(.02,.2,h), b=max(d,0.)*cut, s=max(-d,0.)*cut; vec2 q=abs(vU-.5)*2.; float rim=smoothstep(1.,.62,q.x)*smoothstep(1.,.62,q.y);
       vec3 add=vec3(1.,.68,.38)*(b*2.1*up+rim*up*(.045+.05*n1)); float a=(cut*(.42+.4*h)*mix(.12,.9,up)+s*.4*up)*dark; gl_FragColor=vec4(add*far,clamp(a,0.,.94)*far); }` })
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); this.mesh.renderOrder = 3; this.mesh.userData.own = true
  }
  /** Deeper shade inside the letters, for a stone that lies in full sun. */
  ink(k: number) { this.u.dark.value = k }
  /** How far up the light has come, 0 to 1. */
  rise(k: number) { this.lit = k; this.u.k.value = k }
}
