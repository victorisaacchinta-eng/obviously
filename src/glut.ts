import * as THREE from 'three'
import { air, clamp, damp, FOG, flame, model, seeded, smooth, tex } from './engine.js'
import { bend } from './neck.js'
import { own, plain, type Own } from './own.js'
import { shape } from './things.js'

// Gluttony. A warm cave that is a mouth, and a feast in its belly. The piece of the sun it swallowed shines through its skin.
const V = THREE.Vector3, A = new V(), B = new V()
/** Its belly, far away from the valley. a: towards the south, where you fall in. b: to the east. W, H, L: half as wide, as high, half as long. */
export const BELLY = { x: 1400, z: 1300, W: 10, H: 9.6, L: 17 }
export const gut = (a: number, b: number): [number, number] => [BELLY.x + b, BELLY.z + a]
/** Where the mouth lies in the snow, and which way it looks: east, to whoever comes. */
export const CAVE = { x: -178, z: -96, S: 23, yaw: Math.PI / 2 }
/** All of it shares these: how bright the sun in there is, its heart, how tight it has become, and the ring that swallows. */
export const U7 = { sunK: { value: 1 }, beat: { value: 0 }, tight: { value: 0 }, ring: { value: new THREE.Vector4(0, 0, 0, 0) }, lampP: { value: new THREE.Vector4(0, -90, 0, 0) } }
const f = (n: number) => n.toFixed(4)
/** The light in there, for every surface: the sun behind the skin, the bones in front of it, and what a wet thing mirrors. */
const GLOW = `uniform float sunK,beat,tight; uniform vec4 ring,lampP; const vec3 C7=vec3(${f(BELLY.x)},0.,${f(BELLY.z)}); const vec3 S7=vec3(-12.5,8.4,-15.5);
 float rib7(vec3 p){ float q=p.z*.335+.055*sin(p.x*.6)+.05*sin(p.y*.9+p.x*.2); float a=abs(fract(q)-.5)*2.; float r=smoothstep(.58,.90,a)*smoothstep(1.2,3.4,p.y); float s=smoothstep(1.5,.5,abs(p.x+.4*sin(p.z*.5)))*smoothstep(4.,7.,p.y); return max(r,s*(.75+.25*sin(p.z*2.1*3.14159*.335*2.))); }
 vec3 glow7(vec3 p,float thin,float vein){ vec3 d=p-S7; float q=dot(d,d); float k=(2.6*exp(-q/58.)+.62*exp(-q/210.)+.05*exp(-q/900.))*sunK*(1.+.14*beat); k*=mix(.10,1.,thin)*(1.-.70*vein); return mix(vec3(.50,.016,.010),vec3(1.,.36,.085),smoothstep(.08,1.5,k))*k; }
 vec3 look7(vec3 p,vec3 r){ vec3 e=vec3(${f(BELLY.W)}*(1.-.24*tight),${f(BELLY.H)},${f(BELLY.L)}), o=p/e, d=r/e; float a=dot(d,d), b=dot(o,d), c=min(dot(o,o)-1.,-.02); float t=(-b+sqrt(max(b*b-a*c,0.)))/a; vec3 h=p+r*t; return glow7(h,1.-.9*rib7(h),0.)+vec3(.026,.0055,.005)*(.35+.65*smoothstep(0.,7.,h.y)); }`
const tri = `vec4 tri7(sampler2D t,vec3 p,vec3 w){ return texture2D(t,p.zy)*w.x+texture2D(t,p.xz)*w.y+texture2D(t,p.xy)*w.z; } vec3 triN7(sampler2D t,vec3 p,vec3 w){ vec2 a=texture2D(t,p.zy).xy*2.-1.,b=texture2D(t,p.xz).xy*2.-1.,c=texture2D(t,p.xy).xy*2.-1.; return vec3(0.,a.y,a.x)*w.x+vec3(b.x,0.,b.y)*w.y+vec3(c.x,c.y,0.)*w.z; }`
/** Wet, living skin. head and body: GLSL that puts the points where they belong. It has to set vP7 (where the pattern sticks), vT7 (how thin the skin is there), vA7 (how open to the light) and vW7 (which way the pattern lies). */
function skin(u: Record<string, { value: unknown }>, head: string, body: string, key: string, fat = 1) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.4, side: THREE.DoubleSide })
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, air, U7, u, { flT: { value: tex('flesh') }, flN: { value: tex('flesh_n') } })
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP,vP7,vN7,vW7; varying float vT7,vA7,vS7; uniform float time; ${GLOW} ${head}`).replace('#include <beginnormal_vertex>', '').replace('#include <defaultnormal_vertex>', '').replace('#include <normal_vertex>', '').replace('#include <begin_vertex>', `#include <beginnormal_vertex>\n#include <begin_vertex>\n vS7=0.;\n${body}`).replace('#include <project_vertex>', '#include <defaultnormal_vertex>\n#include <normal_vertex>\n#include <project_vertex>').replace('#include <fog_vertex>', 'vWP=(modelMatrix*vec4(transformed,1.)).xyz; vN7=normalize(mat3(modelMatrix)*objectNormal);')
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP,vP7,vN7,vW7; varying float vT7,vA7,vS7; uniform vec3 inC; uniform sampler2D flT,flN; ${FOG} ${GLOW} ${tri} float ve7=0.,hh7=0.; vec3 wn7;`)
      .replace('#include <normal_fragment_maps>', `vec3 gn=normalize(vN7)*(gl_FrontFacing?1.:-1.); vec3 tw=pow(abs(vW7),vec3(4.)); tw/=tw.x+tw.y+tw.z; vec3 q1=vP7*.11, q2=vP7*.33+.37; vec3 T1=tri7(flT,q1,tw).rgb, T2=tri7(flT,q2,tw).rgb; hh7=T1.r*.75+T2.r*.25; ve7=clamp(max(T1.g*1.1,T2.g*.45),0.,1.);
 float nr=smoothstep(26.,4.,length(vWP-cameraPosition)); wn7=normalize(gn+triN7(flN,q1,tw)*.62+triN7(flN,q2,tw)*.30*nr);
 vec3 col=mix(vec3(.022,.0055,.0065),vec3(.205,.060,.050),hh7*hh7); col=mix(col,vec3(.30,.165,.110),(1.-vT7)*${f(0.6 * fat)}*hh7); col=mix(col,vec3(.060,.012,.030),ve7*.8); col*=.86+.28*T2.b; diffuseColor.rgb=col*mix(.25,1.,vA7); roughnessFactor=mix(.97,.74,hh7); normal=normalize((viewMatrix*vec4(wn7,0.)).xyz);`)
      .replace('#include <opaque_fragment>', `{ vec3 p7=vWP-C7, v7=normalize(vWP-cameraPosition), r7=reflect(v7,wn7); float fr=.022+.55*pow(1.-clamp(-dot(v7,wn7),0.,1.),4.); outgoingLight*=mix(.35,1.,vA7); outgoingLight+=inC*vS7*(.25+.75*hh7*hh7)*(1.+.25*beat); outgoingLight+=glow7(p7,vT7*(.30+.70*hh7),ve7)*mix(.1,1.,vA7); outgoingLight+=look7(p7,r7)*fr*(.45+.55*hh7)*vA7;
 vec3 l7=lampP.xyz-vWP; float d7=length(l7); outgoingLight+=vec3(1.,.55,.22)*lampP.w*pow(max(dot(r7,l7/d7),0.),20.)*.55/(1.+d7*d7*.10)*vA7; }\n#include <opaque_fragment>\n gl_FragColor.rgb=breathe(gl_FragColor.rgb,vWP);`)
  }
  m.customProgramCacheKey = () => 'gut' + key; return m
}

const noise7 = (x: number, y: number, z: number) => Math.sin(x * 0.61 + z * 0.37 + 1.1) * Math.sin(y * 0.53 - z * 0.29) * 0.5 + Math.sin(x * 1.37 - y * 0.9 + z * 0.83) * 0.28 + Math.sin(z * 1.9 + y * 1.3 + 2) * Math.sin(x * 1.7) * 0.22
/** How high the ground is in there: soft lumps, and up at the sides. */
export const bellyY = (a: number, b: number) => { const e = Math.hypot(a / BELLY.L, b / BELLY.W); return 0.10 * noise7(b * 1.5, 3, a * 1.4) + 0.05 * Math.sin(a * 2.3 + b) * Math.sin(b * 1.9 - a * 0.7) + 2.4 * smooth(0.72, 1.06, e) ** 2 }
/** The three throats: where, which way they look, how big. */
export const HOLES = [{ a: 6.5, b: -BELLY.W + 0.7, yaw: Math.PI / 2 }, { a: -5.5, b: BELLY.W - 0.8, yaw: -Math.PI / 2 }, { a: -BELLY.L + 1.0, b: 0.6, yaw: 0 }]
const HOLE = { y: 1.55, r: 2.35 }

/** The room itself: an egg of skin, bones under it, folds in it. */
export class Belly {
  g = new THREE.Group(); readonly mesh: THREE.Mesh
  constructor(hi = true) {
    const N = hi ? 150 : 90, R = hi ? 170 : 104, F = Math.round(R * 0.3), pos: number[] = [], thin: number[] = [], ao: number[] = [], idx: number[] = [], { W, H, L } = BELLY, frac = (q: number) => q - Math.floor(q)
    const rib = (x: number, y: number, z: number) => { const q = z * 0.335 + 0.055 * Math.sin(x * 0.6) + 0.05 * Math.sin(y * 0.9 + x * 0.2), a = Math.abs(frac(q) - 0.5) * 2; return Math.max(smooth(0.58, 0.9, a) * smooth(1.2, 3.4, y), smooth(1.5, 0.5, Math.abs(x + 0.4 * Math.sin(z * 0.5))) * smooth(4, 7, y) * (0.75 + 0.25 * Math.sin(z * 4.209))) }
    // round a throat the wall lies flat, so nothing of it hangs in front of the lips
    const near = (x: number, y: number, z: number) => { let m = 9; for (const h of HOLES) { if (h.yaw ? Math.sign(x) !== Math.sign(h.b) || Math.abs(x) < 4 : z > -10) continue; m = Math.min(m, h.yaw ? Math.hypot(z - h.a, y - HOLE.y) : Math.hypot(x - h.b, y - HOLE.y)) } return m }
    for (let i = 0; i <= N; i++) { const s = -Math.cos((i / N) * Math.PI), z = s * L, fr = Math.sqrt(Math.max(0, 1 - Math.abs(s) ** 2.6)) ** 0.86; for (let j = 0; j < R; j++) {
      let x: number, y: number, t = 1, o = 1; if (j < R - F) { const q = (j / (R - F)) * Math.PI, c = Math.cos(q), n = Math.sin(q); x = W * fr * Math.sign(c) * Math.abs(c) ** 0.72; y = H * fr * n ** 0.80; const lean = 0.5 * Math.sin(z * 0.21 + 0.6); x += lean * (y / H); const k = rib(x, y, z), n7 = near(x, y, z), d = (0.62 * k + 0.34 * noise7(x, y, z) + 0.13 * Math.sin(y * 3.1 + noise7(z, x, y) * 3) * smooth(5, 0.6, y)) * smooth(2.9, 4.3, n7) + 0.45 * Math.exp(-(((n7 - 4.3) / 0.8) ** 2)) - 0.35 * smooth(3.4, 2.6, n7), l = Math.hypot(x / W, (y - 1.5) / H) || 1; x -= (x / W / l) * d * fr; y -= ((y - 1.5) / H / l) * d * fr; y = Math.max(y, bellyY(z, x) * smooth(3, 0, y)); t = 1 - k; o = 0.45 + 0.55 * smooth(0, 2.2, y) }
      else { const q = (j - (R - F)) / F; x = W * fr * (-1 + 2 * q) * 0.995; y = bellyY(z, x); t = 0.35; o = 0.55 } pos.push(x, y, z); thin.push(t); ao.push(o); if (i < N) { const p = i * R + j, u = i * R + ((j + 1) % R), w = p + R, v = u + R; idx.push(p, w, u, u, w, v) } } }
    // where the throats are, there is no wall
    const out: number[] = []; for (let i = 0; i < idx.length; i += 3) { let cx = 0, cy = 0, cz = 0; for (let k = 0; k < 3; k++) { cx += pos[idx[i + k] * 3] / 3; cy += pos[idx[i + k] * 3 + 1] / 3; cz += pos[idx[i + k] * 3 + 2] / 3 } if (HOLES.some((h) => (h.yaw ? Math.sign(cx) === Math.sign(h.b) && Math.hypot(cz - h.a, cy - HOLE.y) < HOLE.r + 0.35 && Math.abs(cx) > 5 : cz < -12 && Math.hypot(cx - h.b, cy - HOLE.y) < HOLE.r + 0.35) && cy > 0.16)) continue; out.push(idx[i], idx[i + 1], idx[i + 2]) }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('thin', new THREE.Float32BufferAttribute(thin, 1)); g.setAttribute('ao', new THREE.Float32BufferAttribute(ao, 1)); g.setIndex(idx); g.computeVertexNormals(); g.setIndex(out)
    this.mesh = new THREE.Mesh(g, skin({}, 'attribute float thin,ao;', ` vP7=position; vW7=normal; vT7=thin; vA7=ao; { float w_=smoothstep(.4,3.,position.y); transformed.x*=1.-.24*tight*mix(.6,1.,w_); transformed.y*=1.-.17*tight*w_; float br=.09*sin(time*1.15+position.z*.33)+.10*beat; float rg=ring.w*exp(-pow(length(position.xz-ring.xy)-ring.z,2.)/5.); transformed+=normal*(br*w_+rg*(.35+.65*w_)*.55); }`, 'wall')); this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.mesh.userData.moves = true
    this.g.add(this.mesh); this.g.position.set(BELLY.x, 0, BELLY.z)
  }
}
/** Which way b has to move when the room gets tighter. */
export const squeeze = (b: number, y = 1.5) => b * (1 - 0.24 * U7.tight.value * (0.6 + 0.4 * smooth(0.4, 3, y)))

const KR = [4.1, 3.05, 2.42, 2.06, 1.74, 1.66, 1.75, 0.02], KD = [-0.95, 0.5, 1.05, 0.98, 0.3, -1.0, -2.9, -4.9]
const TEETH = 11; let fang: THREE.Material | null = null, gum: THREE.Material | null = null
/** A throat: a wide mouth without a face. Thick lips, teeth like bent ribs, and a red way down. */
export class Throat {
  mesh: THREE.Mesh; /** 0 shut, 1 wide open */ open = 0; to = 0; speed = 3; readonly at = new V(); readonly out = new V(); private u = { op: { value: 0 }, gulp: { value: 0 }, stuck: { value: 0 }, dim: { value: 1 }, inC: { value: new THREE.Color(0.30, 0.030, 0.012) } }; private teeth: THREE.InstancedMesh | null = null; private gums: THREE.InstancedMesh | null = null; private o = new THREE.Object3D(); gulp = 0; stuck = 0
  constructor(readonly i: number, teeth = true) {
    const N = 46, R = 78, g = new THREE.BufferGeometry(), p: number[] = [], n: number[] = [], idx: number[] = []; for (let a = 0; a <= N; a++) for (let b = 0; b <= R; b++) { p.push(a / N, (b / R) * Math.PI * 2, 0); n.push(0, 0, 1); if (a < N && b < R) { const q = a * (R + 1) + b, w = q + R + 1; idx.push(q, w, q + 1, q + 1, w, w + 1) } } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setIndex(idx)
    const m = skin(this.u, `uniform float op,gulp,stuck,dim; const float KR[8]=float[8](${KR.map(f).join(',')}); const float KD[8]=float[8](${KD.map(f).join(',')});
     vec2 key7(float s){ float t=clamp(s,0.,.9999)*7.; int i=int(t); float q=fract(t); int a=max(i-1,0), b=i, c=i+1, d=min(i+2,7); vec4 h=vec4(-.5*q*q*q+q*q-.5*q, 1.5*q*q*q-2.5*q*q+1., -1.5*q*q*q+2.*q*q+.5*q, .5*q*q*q-.5*q*q); return vec2(dot(h,vec4(KR[a],KR[b],KR[c],KR[d])),dot(h,vec4(KD[a],KD[b],KD[c],KD[d]))); }
     vec3 at7(float s,float q){ vec2 k=key7(s); float o=mix(op,.36,stuck), cl=1.-o, lip=smoothstep(.0,.30,s), in_=smoothstep(.24,.44,s), c=cos(q), y=sin(q); float l=1.+.045*sin(q*2.+${f(i * 2)})+.035*sin(q*5.+${f(i + 1)})+.02*sin(q*9.); float rx=k.x*l*(1.+.06*cl*lip), ry=k.x*l*mix(1.,mix(.52,1.,o),lip)*mix(1.,mix(.09,1.,o),in_); vec3 p=vec3(c*rx,y*ry,k.y); p.y+=cl*lip*(.17*sin(c*2.6+${f(i * 1.7)})-.16*c*c); p.z+=cl*.24*exp(-pow((s-.27)/.13,2.))*(.6+.4*abs(y)); p.xy*=1.+.05*sin(s*46.-gulp*7.)*smoothstep(.45,.6,s); p.z-=gulp*.75*exp(-pow((s-.30)/.2,2.)); return p; }`,
      ` { float s=position.x,q=position.y; vec3 a_=at7(s,q), b_=at7(s+.006,q), c_=at7(s,q+.02); transformed=a_; objectNormal=normalize(cross(c_-a_,b_-a_)); vP7=vec3(a_.x,a_.y+max(0.,s-.30)*7.+max(0.,s-.46)*20.,0.); vW7=vec3(0.,0.,1.); vT7=.86*(1.-smoothstep(.25,.45,s)); vA7=(1.-.74*smoothstep(.42,.80,s))*(1.-(1.-op)*.85*smoothstep(.33,.45,s))*.66*(1.-smoothstep(.80,.90,s))*dim; vS7=smoothstep(.44,.64,s)*(1.-smoothstep(.70,.87,s))*(.15+.85*op); }`, 'throat' + this.i, 0)
    this.mesh = new THREE.Mesh(g, m); this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.mesh.userData.moves = true; const h = HOLES[i]; this.mesh.rotation.y = h.yaw; this.out.set(Math.sin(h.yaw), 0, Math.cos(h.yaw)); if (teeth) { fang ??= own(new THREE.MeshStandardMaterial({ map: tex('worn_rock_natural_01_d', true), normalMap: tex('worn_rock_natural_01_n') }), { tint: '#dcc79c', sat: 0.4, val: 2.4, dirt: 0.6, dirtCol: '#4a140a', wear: 0.5, wearCol: '#f0e2c0', frost: 0, snow: 0, normal: 1.1, roughMul: 0.55, glowCol: '#c8a070', glow: 0.085 }); (fang as THREE.MeshStandardMaterial).emissive.set('#ffffff'); const t = (this.teeth = new THREE.InstancedMesh(shape('rib2'), fang, TEETH)); t.castShadow = t.receiveShadow = true; t.frustumCulled = false; t.userData.moves = true; this.mesh.add(t); gum ??= new THREE.MeshStandardMaterial({ map: tex('flesh', true), color: '#c8564a', roughness: 0.34 }); const g7 = (this.gums = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), gum, TEETH)); g7.receiveShadow = true; g7.frustumCulled = false; g7.userData.moves = true; this.mesh.add(g7) } this.tick(0)
  }
  /** Wide open, wherever it stands. */
  wide(c: THREE.Color) { this.u.op.value = 1; this.u.gulp.value = 0; this.u.inC.value = c; this.u.dim.value = 0.4 }
  tick(dt: number) { const h = HOLES[this.i], [x, z] = gut(h.a, h.yaw ? squeeze(h.b) : h.b); this.open = damp(this.open, this.to, this.speed, dt); this.at.set(x, HOLE.y, z); this.mesh.position.copy(this.at); this.u.op.value = this.open; this.u.gulp.value = this.gulp; this.u.stuck.value = this.stuck; if (this.teeth) this.bare() }
  /** The teeth sit on the rim, and lie over each other when it is shut. */
  private bare() {
    const o = this.o, op = this.open + (0.36 - this.open) * this.stuck, cl = 1 - op, r = 2.02, i = this.i, UP = 6, h7 = (n: number, s: number) => { const v = Math.sin((n + 1) * 12.9898 + s * 78.233 + i * 37.7) * 43758.5453; return v - Math.floor(v) }
    for (let n = 0; n < TEETH; n++) {
      const up = n < UP, k = up ? (n + 0.5 + 0.55 * (h7(n, 1) - 0.5)) / UP : (n - UP + 0.5 + 0.55 * (h7(n, 1) - 0.5)) / (TEETH - UP), q = up ? 0.35 + 2.44 * k : Math.PI + 0.42 + 2.3 * k, c = Math.cos(q), y = Math.sin(q), l = 1 + 0.045 * Math.sin(q * 2 + i * 2) + 0.035 * Math.sin(q * 5 + i + 1)
      const px = c * r * l * (1 + 0.06 * cl), py = y * r * l * (0.52 + 0.48 * op) * (0.22 + 0.78 * op) + cl * (0.17 * Math.sin(c * 2.6 + i * 1.7) - 0.16 * c * c), big = 0.62 + 0.75 * h7(n, 2) ** 1.4 + (n === 1 || n === UP - 2 || n === UP ? 0.35 : 0), s = 0.27 * big * (1 - 0.22 * Math.abs(c)), lean = -c * (0.55 * op + 0.12) + 0.34 * (h7(n, 3) - 0.5), fwd = 0.30 * cl - 0.35 * this.gulp + 0.25 * (h7(n, 4) - 0.5), z = 1.04 - this.gulp * 0.66 - 0.04 * cl
      o.position.set(px, py + (up ? 0.17 : -0.17), z); o.rotation.set(up ? Math.PI - fwd : fwd, 0, up ? -lean : lean, 'ZXY'); o.scale.set(s * 1.3, s, s * 1.3); o.updateMatrix(); this.teeth!.setMatrixAt(n, o.matrix)
      o.position.set(px, py + (up ? 0.23 : -0.23), z - 0.05); o.rotation.set(0, 0, q - Math.PI / 2); o.scale.set(0.17 + 0.13 * big, 0.19 + 0.06 * big, 0.20 + 0.07 * big); o.updateMatrix(); this.gums!.setMatrixAt(n, o.matrix) }
    this.teeth!.instanceMatrix.needsUpdate = this.gums!.instanceMatrix.needsUpdate = true }
}

/** What stands at your feet in there. It smells like soup, because it is soup. */
export class Soup {
  mesh: THREE.Mesh; y = 0; readonly u = { ...air, ...U7, rip: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, -99, 0)) }, swell: { value: 0 }, pull: { value: new THREE.Vector4(0, 0, 0, 0) }, /** the table in the throat: where, which way, on */ raft: { value: new THREE.Vector4(0, -999, 0, 0) }, tW: { value: tex('water') }, cand: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] } }; private n = 0
  constructor(g?: THREE.BufferGeometry, private long = false) {
    if (!g) { g = new THREE.PlaneGeometry(BELLY.W * 2.1, BELLY.L * 2.05, 70, 110); g.rotateX(-Math.PI / 2) }
    const m = new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, uniforms: this.u, vertexShader: `varying vec3 vWP; varying vec2 vF; uniform float time,swell; void main(){ vec4 p=modelMatrix*vec4(position,1.); vF=uv; p.y+=swell*(.30*sin(p.x*.55+time*2.1)*sin(p.z*.42-time*1.7)+.16*sin(p.z*1.1+time*3.3+p.x*.4)); vWP=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }`,
      fragmentShader: `varying vec3 vWP; varying vec2 vF; uniform vec4 rip[6],pull,cand[3]${long ? ',raft' : ''}; uniform float swell; uniform sampler2D tW; ${FOG} ${GLOW}
       vec2 h22(vec2 p){ vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); a+=dot(a,a.yzx+33.33); return fract((a.xx+a.yz)*a.zy); }
       vec2 eyes(vec2 p,float dens){ vec2 c=floor(p), q=fract(p); float best=0., rim=0.; for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 g=vec2(float(i),float(j)), h=h22(c+g); vec2 o=g+.5+.34*sin(time*.23*(1.+h)+6.283*h)-q; float r=.10+.34*h.x*h.x, d=length(o); if(h.y<dens){ best=max(best,smoothstep(r,r-.035,d)); rim=max(rim,smoothstep(.03,0.,abs(d-r))*.4); } } return vec2(best,rim); }
       void main(){ vec3 v=vWP-cameraPosition; float L=length(v); v/=L; vec2 p=vWP.xz${long ? `*vec2(1.,1.)-vec2(0.,time*7.)` : ''}; vec2 toP=pull.xy-vWP.xz; p+=normalize(toP+1e-3)*pull.w*time*0.;
        vec4 a=texture2D(tW,p*.016+time*vec2(.0040,.0062),${long ? '1.2' : '3.2'}), b=texture2D(tW,p*.043+time*vec2(-.0085,.0110),${long ? '.8' : '2.6'}); vec2 n2=((a.xy-.5)*1.3+(b.xy-.5)*.8)*(${long ? '.85' : '.17'}+swell*.9+pull.z*.5);
        for(int i=0;i<6;i++){ float t=time-rip[i].z; if(t<2.6){ vec2 d=vWP.xz-rip[i].xy; float l=length(d)+1e-3, w=l-t*1.35; n2+=d/l*cos(w*13.)*exp(-w*w*9.)*exp(-t*1.5)*rip[i].w; } }
        vec2 e1=eyes(p*1.7+n2*.12,.30), e2=eyes(p*4.6+7.+n2*.2,.42); float oil=max(e1.x,e2.x*.8), rim=max(e1.y,e2.y*.6); n2*=1.-.55*oil; vec3 n=normalize(vec3(n2.x*.62,1.,n2.y*.62)); if(!gl_FrontFacing) n=-n; vec3 r=reflect(v,n); r.y=abs(r.y); float F=.05+.95*pow(1.-max(dot(-v,n),0.),4.);
        vec3 p7=vWP-C7; vec3 deep=vec3(.020,.0058,.0022)+glow7(p7*vec3(1.,1.,1.)+vec3(0.,2.5,0.),1.,0.)*vec3(.20,.13,.05); vec3 mir=${long ? 'vec3(.10,.018,.010)+vec3(.9,.42,.2)*pow(max(r.z,0.),14.)*sunK' : 'look7(p7,r)'}; vec3 c=mix(deep,mir,F); c*=1.-.14*oil; c+=(rim*.35+oil*.10)*mir;
        vec3 ld=lampP.xyz-vWP; float dl=length(ld); vec3 lh=normalize(ld/dl-v); c+=vec3(1.,.56,.22)*lampP.w*(pow(max(dot(n,lh),0.),90.)*1.05+(.045+.10*oil)*max(ld.y/dl,0.))/(1.+dl*dl*.16);
        for(int i=0;i<3;i++){ vec3 lc=cand[i].xyz-vWP; float dc=length(lc); c+=vec3(1.,.62,.26)*cand[i].w*(pow(max(dot(r,lc/dc),0.),90.)*.9+pow(max(dot(r,lc/dc),0.),900.)*5.+.02*max(lc.y/dc,0.))/(1.+dc*dc*.05); }
${long ? `        { // froth: along the walls, in long threads where it runs fast, round the table and behind it
         float e8=abs(vF.x*2.-1.); vec4 f1=texture2D(tW,vec2(p.x*.16,p.y*.030)), f2=texture2D(tW,vec2(p.x*.45+.3,p.y*.110)); float n8=f1.x*.6+f2.y*.4-.5, th=smoothstep(.10,.02,abs(f1.y-.5+.25*(f2.x-.5)))*smoothstep(.42,.58,f2.x);
         float w8=smoothstep(.76,.93,e8+n8*.6), foam=max(w8,th*.36); vec2 d8=vWP.xz-raft.xy; float s8=sin(raft.z), k8=cos(raft.z); d8=vec2(d8.x*k8-d8.y*s8,d8.x*s8+d8.y*k8); float back=-d8.y;
         vec2 b8=abs(d8)-vec2(.62,1.25); float box=length(max(b8,0.)); foam=max(foam,raft.w*smoothstep(.55,.12,box+n8*.5)); if(back>0.){ float w=.75+.22*back; foam=max(foam,raft.w*1.25*exp(-back*.13)*max(smoothstep(.42,.05,abs(abs(d8.x)-w)+n8*.9),.5*smoothstep(w,.0,abs(d8.x))*smoothstep(.06,.24,n8))); }
         float f3=texture2D(tW,vec2(p.x*.85,p.y*.34)).x, f4=texture2D(tW,vec2(p.x*2.1,p.y*1.1)+.4).y; foam*=smoothstep(.36,.62,f3*.62+f4*.38+.30*(foam-.5)); c=mix(c,(f4*1.3+.35)*vec3(.60,.25,.10)*(.15+.58*sunK*(.35+.65*smoothstep(0.,60.,p7.z)))+vec3(1.,.56,.24)*lampP.w*.55/(1.+dl*dl*.22),clamp(foam,0.,1.)*.92); }
` : ''}        gl_FragColor=vec4(breathe(c,vWP),clamp(.86+.14*F+.1*oil,0.,1.)); }` })
    this.mesh = new THREE.Mesh(g, m); this.mesh.renderOrder = 2; this.mesh.frustumCulled = false; this.mesh.userData.moves = true; if (!long) this.mesh.position.set(BELLY.x, 0, BELLY.z)
  }
  /** A ring runs over it from here. */
  ripple(x: number, z: number, k = 1) { this.u.rip.value[this.n].set(x, z, air.time.value, k); this.n = (this.n + 1) % 6 }
  tick() { if (!this.long) { this.mesh.position.y = this.y; this.mesh.scale.x = 1 - 0.16 * U7.tight.value } }
}

let src: Record<string, THREE.Mesh> | null = null, lips: THREE.Mesh | null = null
export async function loadFeast() { if (src) return; const o: Record<string, THREE.Mesh> = {}; const [a, b] = await Promise.all([model('feast'), model('mouth')]); a.scene.traverse((q) => { const m = q as THREE.Mesh; if (m.isMesh) o[m.name] = m }); b.scene.traverse((q) => { if ((q as THREE.Mesh).isMesh) lips = q as THREE.Mesh }); src = o; for (const t of ['flesh', 'flesh_n', 'water']) tex(t) }
const part = (n: string) => src![`${n}_props`] ?? src![`${n}_wood`]
const M: Record<string, THREE.Material> = {}
const sheet = (n: string, o: Own) => (M[n] ??= own(part('table').material as THREE.MeshStandardMaterial, { frost: 0, snow: 0, rim: 1.1, dirtCol: '#1a0705', ...o }))
/** Food looks better than anything else in there. That is the trap. */
const food = () => sheet('food', { sat: 1.12, val: 1.15, dirt: 0.35, wear: 0, normal: 1.1, roughMul: 0.62 }), oak = () => sheet('oak', { sat: 0.75, val: 0.62, dirt: 0.8, wear: 0.4, wearCol: '#b08a62', normal: 1.4, roughMul: 0.7 }), brass = () => sheet('brass', { sat: 1.0, val: 0.95, dirt: 0.5, wear: 0.3, wearCol: '#ffd890', metal: 0.85, rough: 0.3 })
const MAT: Record<string, () => THREE.Material> = { pot: brass, goblet: brass, candle: oak, plate: oak, bowl: oak }
/** The same plates and bread, but out in the snow. */
export const dish = { geometry: (n: string) => part(n).geometry, cold: (k: 'wood' | 'food') => sheet('cold' + k, k === 'wood' ? { sat: 0.55, val: 0.62, dirt: 0.8, wear: 0.4, wearCol: '#a59a8c', frost: 0.55, snow: 1, normal: 1.4 } : { sat: 0.6, val: 0.85, dirt: 0.4, wear: 0, frost: 0.5, snow: 1 }) }
/** How long, how high and how wide a table is. */
export const BOARD = { l: 4.1, h: 0.86, w: 1.22 }
interface Bit { k: string; i: number; t: number; m: THREE.Matrix4; at: THREE.Vector3; eaten: boolean }
/** Three long tables full of food. Each can be lifted at one end and pushed. */
export class Feast {
  g = new THREE.Group(); readonly tops: THREE.Mesh[] = []; readonly at: { x: number; z: number; yaw: number; tilt: number; y: number }[] = []; private bits: Bit[] = []; private im: Record<string, THREE.InstancedMesh> = {}; private lights: { f: THREE.Mesh; t: number; at: THREE.Vector3 }[] = []; private m = new THREE.Matrix4(); private o = new THREE.Object3D(); /** apples and lemons that swim */ private swim: { x: number; z: number; vx: number; vz: number; s: number; k: string; i: number; q: number }[] = []
  constructor(spots: { x: number; z: number; yaw: number }[]) {
    const K = [BOARD.l / 1.8, BOARD.h / 0.55, BOARD.w / 0.66], r = seeded(12), count: Record<string, number> = {}, put = (t: number, k: string, x: number, z: number, y = 0, s = 1.35, ry = r() * 6.283, rx = 0, rz = 0) => { const i = (count[k] = (count[k] ?? 0) + 1) - 1, m = new THREE.Matrix4().compose(new V(x, BOARD.h + y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new V(s, s, s)); this.bits.push({ k, i, t, m, at: new V(x, BOARD.h + y, z), eaten: false }) }
    spots.forEach((s, t) => { const m = new THREE.Mesh(part('table').geometry, oak()); m.scale.set(K[0], K[1], K[2]); m.castShadow = m.receiveShadow = true; m.userData.moves = true; m.frustumCulled = false; this.tops.push(m); this.g.add(m); this.at.push({ ...s, tilt: 0, y: 0 })
      // the middle is high, the edges are low, and nothing stands in a row
      const big = [['cake', 1.9], ['berry', 1.9], ['pot', 1.75]] as const, c0 = [-1.18, 0.12, 1.16]; big.forEach(([k, sc], i) => put(t, big[(i + t) % 3][0], c0[i] + (r() - 0.5) * 0.12, (r() - 0.5) * 0.16, big[(i + t) % 3][0] === 'pot' ? 0 : 0.055, big[(i + t) % 3][1])); void c0
      big.forEach((_, i) => { if (big[(i + t) % 3][0] !== 'pot') put(t, 'plate', c0[i], 0, 0, 2.1); else for (let q = 0; q < 6; q++) { const a = q * 1.05 + t, d = q ? 0.17 : 0; put(t, q % 3 === 1 ? 'pome' : 'apple', c0[i] + Math.cos(a) * d, Math.sin(a) * d * 0.8, 0.10 + (q ? 0 : 0.07), 1.45) } })
      for (const s2 of [-1, 1]) for (let i = 0; i < 4; i++) { const x = -1.62 + i * 1.08 + (r() - 0.5) * 0.18, z = s2 * (0.43 + r() * 0.05), n = Math.floor(r() * 4); if (n === 0) { put(t, 'plate', x, z, 0, 1.15); put(t, 'croissant', x, z, 0.03, 1.45); put(t, 'croissant', x + 0.06, z - s2 * 0.05, 0.075, 1.3) } else if (n === 1) { put(t, 'pear', x, z, 0, 1.55) } else if (n === 2) { put(t, 'plate', x, z, 0, 1.15); for (let q = 0; q < 3; q++) put(t, 'bun', x + Math.cos(q * 2.1) * 0.065, z + Math.sin(q * 2.1) * 0.065, 0.03, 1.35) } else { put(t, 'apple', x - 0.05, z, 0, 1.4); put(t, 'lemon', x + 0.09, z + 0.03, 0.035, 1.35, r() * 6, 1.5) } if (i % 2 === (s2 > 0 ? 0 : 1)) put(t, 'goblet', x + 0.42, s2 * 0.36, 0, 0.95) }
      put(t, 'bowl', -0.55, 0.05, 0, 1.7); put(t, 'bun', -0.56, 0.05, 0.05, 1.3); for (const x of [-0.62, 0.72]) { put(t, 'candle', x + (t - 1) * 0.1, -0.12, 0, 1.25); const fl = flame(0.30, 5, '#ffb050'); fl.userData.moves = true; this.lights.push({ f: fl, t, at: new V(x + (t - 1) * 0.1, BOARD.h + 0.33, -0.12) }); this.g.add(fl) } const pl = new THREE.PointLight('#ffc98c', 11, 8, 1.7); pl.userData.moves = true; this.g.add(pl); this.lights.push({ f: pl as unknown as THREE.Mesh, t, at: new V(0.05, BOARD.h + 0.75, -0.05) }) })
    for (let i = 0; i < 16; i++) { const k = ['apple', 'lemon', 'apple', 'pome', 'bun'][i % 5], n = (count[k] = (count[k] ?? 0) + 1) - 1, a = r() * 6.283, d = 0.25 + 0.6 * Math.sqrt(r()); const [x, z] = gut(Math.sin(a) * d * BELLY.L, Math.cos(a) * d * BELLY.W); this.swim.push({ x, z, vx: 0, vz: 0, s: 1.3 + r() * 0.3, k, i: n, q: r() * 6 }) }
    for (const k in count) { const m = new THREE.InstancedMesh(part(k).geometry, (MAT[k] ?? food)(), count[k]); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.userData.moves = true; this.im[k] = m; this.g.add(m) } for (let t = 0; t < spots.length; t++) this.place(t)
  }
  /** Puts a table where `at` says, with everything on it. */
  place(t: number) { const q = this.at[t], o = this.o; o.position.set(q.x, q.y, q.z); o.rotation.set(0, q.yaw, q.tilt, 'YXZ'); o.scale.setScalar(1); o.updateMatrix(); this.tops[t].position.copy(o.position); this.tops[t].rotation.copy(o.rotation); for (const b of this.bits) if (b.t === t) { const im = this.im[b.k]; if (b.eaten) im.setMatrixAt(b.i, this.m.makeScale(0, 0, 0)); else im.setMatrixAt(b.i, this.m.multiplyMatrices(o.matrix, b.m)); im.instanceMatrix.needsUpdate = true } for (const l of this.lights) if (l.t === t) l.f.position.copy(l.at).applyMatrix4(o.matrix) }
  /** The nearest thing to eat, and where it is. */
  near(x: number, z: number, max: number) { let best: Bit | null = null, d = max; const p = new V(); for (const b of this.bits) { if (b.eaten || !this.tops[b.t].visible || ['plate', 'candle', 'goblet', 'pot', 'bowl'].includes(b.k)) continue; p.copy(b.at).applyMatrix4(this.tops7(b.t)); const e = Math.hypot(p.x - x, p.z - z); if (e < d) { d = e; best = b } } return best ? { bit: best, at: p.copy(best.at).applyMatrix4(this.tops7(best.t)).clone(), d } : null }
  private tops7(t: number) { const q = this.at[t], o = this.o; o.position.set(q.x, q.y, q.z); o.rotation.set(0, q.yaw, q.tilt, 'YXZ'); o.scale.setScalar(1); o.updateMatrix(); return o.matrix }
  /** Where the candles burn, for the mirror under them. */
  shine(u: { value: THREE.Vector4[] }) { let i = 0; for (const l of this.lights) if ((l.f as unknown as THREE.PointLight).isPointLight && i < 3) { u.value[i++].set(l.f.position.x, l.f.position.y - 0.45, l.f.position.z, l.f.visible ? 1 : 0) } }
  eat(b: Bit) { b.eaten = true; this.place(b.t) }
  /** The candles go out and the food slides off. */
  gone(t: number) { for (const l of this.lights) if (l.t === t) l.f.visible = false; for (const b of this.bits) if (b.t === t) b.eaten = true; this.place(t) }
  /** What swims, swims to whoever swallows. */
  tick(dt: number, y: number, pull: THREE.Vector3 | null, k: number) { const o = this.o; for (const s of this.swim) { if (pull) { const dx = pull.x - s.x, dz = pull.z - s.z, d = Math.hypot(dx, dz) || 1, a = k * 26 / (3 + d); s.vx += (dx / d) * a * dt; s.vz += (dz / d) * a * dt; if (d < 1.7) { const w = s.q * 7; s.x = BELLY.x + Math.cos(w) * 5; s.z = BELLY.z + 6 + Math.sin(w) * 5; s.vx = s.vz = 0; s.q += 1 } } s.vx *= Math.exp(-0.7 * dt); s.vz *= Math.exp(-0.7 * dt); s.x += s.vx * dt; s.z += s.vz * dt; const a = s.z - BELLY.z, b = s.x - BELLY.x, e = Math.hypot(a / (BELLY.L * 0.86), b / (BELLY.W * 0.84 * (1 - 0.2 * U7.tight.value))); if (e > 1) { s.x = BELLY.x + b / e; s.z = BELLY.z + a / e; s.vx *= -0.3; s.vz *= -0.3 } const t = air.time.value; o.position.set(s.x, Math.max(bellyY(a, b) - 0.01, y - 0.05 + 0.018 * Math.sin(t * 1.9 + s.q)), s.z); o.rotation.set(0.4 + 0.15 * Math.sin(t * 1.1 + s.q), s.q * 3 + t * 0.05, 0.3 * Math.sin(t * 0.8 + s.q * 2)); o.scale.setScalar(s.s); o.updateMatrix(); this.im[s.k].setMatrixAt(s.i, o.matrix); this.im[s.k].instanceMatrix.needsUpdate = true } }
}
/** Chairs with high backs. Whoever sat there is not there any more. */
export function chairs(list: [number, number, number, number, number, number][]) { const m = new THREE.InstancedMesh(part('chair').geometry, oak(), list.length), o = new THREE.Object3D(); o.rotation.order = 'YXZ'; list.forEach(([a, b, yaw, tx, tz, dy], i) => { const [x, z] = gut(a, b); o.position.set(x, bellyY(a, b) + dy, z); o.rotation.set(tx, yaw, tz); o.scale.setScalar(0.86); o.updateMatrix(); m.setMatrixAt(i, o.matrix) }); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m }
/** Your own table. The house door had teeth, and this is where it went. */
export function homeTable() { const g = new THREE.Group(), t = new THREE.Mesh(src!.home_wood.geometry, (M.home ??= own(new THREE.MeshStandardMaterial({ map: tex('brown_planks_09_d', true), normalMap: tex('brown_planks_09_n') }), { tint: '#8f7a68', sat: 0.6, val: 0.75, dirt: 0.7, wear: 0.5, wearCol: '#b89a7c', frost: 0, snow: 0, normal: 1.6 }))), b = new THREE.Mesh(part('bowl').geometry, oak()), c = new THREE.Mesh(part('candle').geometry, oak()); t.scale.set(1.28, 1, 1.25); b.scale.setScalar(1.7); b.position.set(0.5, 0.745, 0.12); c.scale.setScalar(1.2); c.position.set(0.72, 0.745, -0.2); g.add(t, b, c); g.traverse((o) => { o.castShadow = o.receiveShadow = true; o.userData.moves = true; o.frustumCulled = false }); return g }

/** The way in and the way out: a long wet pipe that swallows. It runs towards +z. */
export const PIPE = { r: 2.7, len: 132, at: (s: number, p: THREE.Vector3) => p.set(8.4 * Math.sin(s * 9.6) * s * (1.4 - s), 4.2 * Math.sin(s * 7.4) * s + 3.5 * s, s * 132) }
export function pipe() {
  const N = 400, R = 54, g = new THREE.BufferGeometry(), p: number[] = [], n: number[] = [], idx: number[] = []; for (let a = 0; a <= N; a++) for (let b = 0; b <= R; b++) { p.push(a / N, (b / R) * Math.PI * 2, 0); n.push(0, 0, 1); if (a < N && b < R) { const q = a * (R + 1) + b, w = q + R + 1; idx.push(q, w, q + 1, q + 1, w, w + 1) } } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setIndex(idx)
  const u = { run: { value: 0 } }, m = skin(u, `uniform float run; vec3 c7(float s){ return vec3(8.4*sin(s*9.6)*s*(1.4-s),4.2*sin(s*7.4)*s+3.5*s,s*${f(PIPE.len)}); } vec3 at7(float s,float q){ float z=s*${f(PIPE.len)}; float f1=abs(fract(z*.42+.12*sin(q*2.+z*.3))-.5)*2.; float r=${f(PIPE.r)}+.42*(1.-pow(f1,1.7))-.22+.10*sin(q*7.+z*.8)+.07*sin(q*11.-z*1.7); r*=1.+.16*sin(z*.30-run*5.)*(.5+.5*sin(z*.11)); vec3 d=normalize(c7(s+.004)-c7(s)), x=normalize(cross(vec3(0.,1.,0.),d)), y=cross(d,x); return c7(s)+(x*cos(q)+y*sin(q))*r; }`,
    ` { float s=position.x,q=position.y; vec3 a_=at7(s,q), b_=at7(s+.0007,q), c_=at7(s,q+.03); transformed=a_; objectNormal=normalize(cross(b_-a_,c_-a_)); vP7=vec3(q/6.2831853*2./.11,s*${f(PIPE.len * 0.8)},0.); vW7=vec3(0.,0.,1.); vT7=0.; vA7=.75; }`, 'pipe')
  const was = m.onBeforeCompile; m.onBeforeCompile = (sh, w) => { was.call(m, sh, w); sh.fragmentShader = sh.fragmentShader.replace('outgoingLight+=look7(p7,r7)*fr', `outgoingLight+=(vec3(.10,.018,.010)+vec3(.95,.50,.26)*sunK*pow(max(r7.z,0.),7.))*fr*2.2+diffuseColor.rgb*vec3(1.,.42,.2)*sunK*smoothstep(${f(PIPE.len - 48)},${f(PIPE.len)},p7.z-17.)*1.5; if(false) outgoingLight+=look7(p7,r7)*fr`) }
  const q = new THREE.Mesh(g, m); q.frustumCulled = false; q.userData.moves = true
  // the soup that shoots through it
  const w = new THREE.PlaneGeometry(1, 1, 8, 340), wp = w.attributes.position, c = new V(), d = new V(); for (let i = 0; i < wp.count; i++) { const s = clamp(wp.getY(i) + 0.5), x = wp.getX(i) * 2; PIPE.at(s, c); PIPE.at(Math.min(1, s + 0.004), d); d.sub(c).normalize(); const sx = new V(0, 1, 0).cross(d).normalize(); wp.setXYZ(i, c.x + sx.x * x * 2.6, c.y - 1.15 + Math.abs(x) ** 3 * 0.25, c.z + sx.z * x * 2.6) } w.computeVertexNormals(); const soup = new Soup(w, true)
  // and the morning at the end of it
  const day = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { k: U7.sunK }, vertexShader: 'varying vec2 vU; uniform float k; void main(){ vU=uv*2.-1.; vec4 v=modelViewMatrix*vec4(0.,0.,0.,1.); v.xy+=position.xy*(5.+9.*k); gl_Position=projectionMatrix*v; }', fragmentShader: 'varying vec2 vU; uniform float k; void main(){ float r=length(vU)*(5.+9.*k); gl_FragColor=vec4(vec3(1.,.80,.72)*(smoothstep(2.9,2.3,r)*2.2+exp(-r*r*.045)*.55*k)*smoothstep(1.,.7,length(vU)),1.); }' })); PIPE.at(1, day.position); day.renderOrder = 6; day.frustumCulled = false; day.userData.moves = true
  const G = new THREE.Group(); G.add(q, soup.mesh, day); return { g: G, u, soup }
}

/** The cave in the snow. Stone lips, a tongue for a floor, and teeth that look like rocks. */
export class Cave {
  g = new THREE.Group(); /** 0 open, 1 shut */ readonly jaw = { value: 0 }; readonly mesh: THREE.Mesh; readonly warm = new THREE.PointLight('#ff9440', 60, 34, 1.5); private way: Throat; private glow: THREE.Mesh; readonly fire = { value: 1 }
  constructor() {
    const S = CAVE.S, m = own(lips!.material as THREE.MeshStandardMaterial, { tint: '#8d8f98', sat: 0, val: 0.40, slip: -0.10, detail: 'dark_rock_02', dScale: 0.22, dN: 1.15, dC: 1.1, dirt: 0.95, dirtCol: '#1b1513', wear: 0.35, wearCol: '#a9adb8', frost: 0.16, snow: 1.0, normal: 1.5, rough: 0.7, rim: 1.4, side: THREE.DoubleSide, regs: [['#ffffff', 1, 0], ['#ffe9c4', 0.55, 0], ['#8a2c26', 0.42, 0]] }), H = [0.02, 0.0]; this.mesh = new THREE.Mesh(lips!.geometry, m)
    bend(this.mesh, m, { jaw: this.jaw }, 'uniform float jaw;', ` { float q_=_cav.a*jaw*.56, c_=cos(q_), s_=sin(q_); vec2 h_=vec2(${f(H[0])},${f(H[1])}), d_=transformed.yz-h_; transformed.yz=h_+vec2(d_.x*c_+d_.y*s_,d_.y*c_-d_.x*s_); objectNormal.yz=vec2(objectNormal.y*c_+objectNormal.z*s_,objectNormal.z*c_-objectNormal.y*s_); }`, '|cave')
    { const was = m.onBeforeCompile, fire = this.fire; m.onBeforeCompile = (sh, q) => { was.call(m, sh, q); sh.uniforms.fire = fire; sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float fire;').replace('#include <lights_physical_fragment>', ` if(ri==0){ float in_=smoothstep(.66,.42,vC.r)*step(vWP.x,${f(CAVE.x + 0.47 * S)}); diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.016,.006,.005),vec3(.085,.026,.020),n3),in_); roughnessFactor=mix(roughnessFactor,.45,in_); } if(ri==1){ float t_=.42+.58*smoothstep(.05,.75,vC.r); diffuseColor.rgb=mix(vec3(.10,.062,.036),vec3(.34,.27,.18),t_)*(.75+.5*n3); roughnessFactor=.42; normal=normalize((viewMatrix*vec4(gn,0.)).xyz); } if(ri==2){ diffuseColor.rgb=mix(vec3(.10,.018,.014),vec3(.30,.07,.055),smoothstep(.3,.9,vC.r))*(.7+.6*n3); roughnessFactor=.34; }\n#include <lights_physical_fragment>`).replace('#include <opaque_fragment>', ` { vec3 c_=vec3(${f(CAVE.x + 0.10 * S)},${f(1.6)},${f(CAVE.z)}), l_=c_-vWP; float d_=length(l_); if(ri>0||vC.r<.55) outgoingLight+=(diffuseColor.rgb+.015)*vec3(1.,.40,.13)*fire*(.35+.65*max(dot(wn,l_/d_),0.))*26./(6.+d_*d_)*(ri>0?1.:smoothstep(.6,.25,vC.r)); if(ri==2){ vec3 r_=reflect(normalize(vWP-cameraPosition),wn); outgoingLight+=vec3(1.,.42,.16)*fire*pow(max(dot(r_,l_/d_),0.),12.)*.6; } }\n#include <opaque_fragment>`) } }
    this.mesh.scale.setScalar(S); this.mesh.castShadow = this.mesh.receiveShadow = true; this.g.add(this.mesh)
    // the way down, and the light that burns in it
    const t = new Throat(0, false); t.mesh.removeFromParent(); t.mesh.rotation.y = 0; t.mesh.position.set(0, -0.026 * S, 0.046 * S); t.mesh.scale.set(1.12, 0.74, 1.1); this.way = t; t.wide(new THREE.Color(0.50, 0.12, 0.03)); this.g.add(t.mesh); this.glow = flame(5.5, 3, '#ff7a2a'); this.glow.position.set(0, -0.05 * S, -0.13 * S); this.g.add(this.glow)
    this.warm.position.set(0, 0.03 * S, 0.13 * S); this.g.add(this.warm); this.g.rotation.y = CAVE.yaw; this.g.traverse((o) => { o.userData.moves = true; o.frustumCulled = false })
  }
  tick(time: number, k: number) { const q = k * (0.86 + 0.14 * Math.sin(time * 7.1) * Math.sin(time * 4.3)); this.warm.intensity = 95 * q; this.fire.value = k; (this.glow.material as THREE.ShaderMaterial).uniforms.p.value = 3.4 * q; void this.way }
}
void A; void B; void damp; void plain
