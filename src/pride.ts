import * as THREE from 'three'
import { air, clamp, damp, FOG, many, model, see, seeded, smooth, tex } from './engine.js'
import { mergeGeometries, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { bend, Neck } from './neck.js'
import { own, plain, type Own } from './own.js'
import type { Figure } from './figure.js'

// Pride. A round court on top of a tower, above the clouds. Its head stands on a neck of marble, and three gold ropes hold it up.
const V = THREE.Vector3, A = new V(), B = new V(), C = new V()
/** Far away from the valley, so the two never see each other. a: towards the south, away from its face. b: to the east. */
export const TOWER = { x: 1400, z: -1300, R: 15.2, K: 1.25 }
export const high = (a: number, b: number): [number, number] => [TOWER.x + b, TOWER.z + a]
/** The steps: how wide, how high, how deep, and where the first one lies. */
export const STEP7 = { w: 1.47, h: 0.2, d: 0.42, a: -14.4, n: 50, /** the last one your feet can reach. After that the steps go down as fast as you go up */ lim: 30 }

let src: Record<string, THREE.Mesh> | null = null
export async function loadMarble() { if (src) return; const o: Record<string, THREE.Mesh> = {}; (await model('marble')).scene.traverse((q) => { const m = q as THREE.Mesh; if (m.isMesh) o[m.name] = m }); src = o; for (const t of ['marb_d', 'marb_n', 'crack', 'cloud']) tex(t, t.endsWith('_d')) }
/** How much the gold in the cracks burns. All marble shares it. */
export const burn7 = { value: 0 }
const MARBLE: Own = { sat: 0, tint: '#e6e2ee', val: 0.52, detail: 'marb', dScale: 0.42, dN: 0.5, dC: 0.55, rough: 0.46, dirt: 0.62, dirtCol: '#3b3448', wear: 0.35, wearCol: '#f4f1fa', frost: 0, snow: 0, rim: 1.5, regs: [['#ffffff', 1, 0], ['#ffffff', 1, 0], ['#ffffff', 1, 0], ['#cfc8da', 1.7, 0]] }
const mats: Record<string, THREE.MeshStandardMaterial> = {}, aside = (m: THREE.MeshStandardMaterial, on: boolean) => { if (on) see(new THREE.Mesh(undefined, m)); return m }
/** plain: floor and steps. gold: with cracks. stuck: the pattern moves with the thing. */
export const marble = (k: 'plain' | 'gold' | 'stuck' | 'you' | 'floor') => (mats[k] ??= aside(own(null, { ...MARBLE, ...(k === 'floor' ? { val: 0.37 } : {}), ...(k === 'gold' || k === 'floor' ? { gold: 1, goldScale: 0.13, crack: burn7 } : {}), ...(k === 'you' ? { dScale: 0.75, dC: 0.32, dN: 0.25, val: 0.62, dirt: 0.5, dirtCol: '#4a4258', gold: 1, goldScale: 0.22, crack: burn7 } : {}), ...(k === 'stuck' ? { body: undefined, long: 1 } : {}), side: THREE.DoubleSide }), k !== 'floor'))
const goldMat = (worn = false) => { const m = own(null, { sat: 1, tint: '#d99a3a', val: worn ? 1.0 : 0.95, metal: 1, rough: worn ? 0.4 : 0.34, ...(worn ? { detail: 'metal_plate_02', dScale: 0.55, dN: 0.5, dC: 0.4, body: undefined, long: 1 } : {}), dirt: 0.75, dirtCol: '#3a1c06', wear: 0.6, wearCol: '#ffe0a0', frost: 0, snow: 0, rim: 1.2 }); m.emissive.set('#5a2c08'); return m }
export const piece = (n: string) => src![n].geometry

/** The sea of clouds. Heaps on heaps, lit by the moon from behind, so every edge has a thin line of light. */
export class Clouds {
  mesh: THREE.Mesh; readonly u = { clT: { value: tex('cloud') }, ctr: { value: new THREE.Vector2(TOWER.x, TOWER.z) }, sunC: { value: new THREE.Color() }, up7: { value: 0 }, hole7: { value: new THREE.Vector4(0, 0, 1, 0) } }
  constructor(hi: boolean) {
    const N = hi ? 190 : 110, S = hi ? 200 : 120, pos = new Float32Array((N + 1) * (S + 1) * 3), idx: number[] = []; for (let i = 0; i <= N; i++) { const r = 15 * (1500 / 15) ** ((i / N) ** 0.92); for (let j = 0; j <= S; j++) { const a = (j / S) * Math.PI * 2 + (i % 2) * (Math.PI / S); pos.set([Math.cos(a) * r, 0, Math.sin(a) * r], (i * (S + 1) + j) * 3); if (i < N && j < S) { const q = i * (S + 1) + j, w = q + S + 1; idx.push(q, q + 1, w, w, q + 1, w + 1) } } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx); const H = `uniform sampler2D clT; uniform vec2 ctr; uniform float up7; uniform vec4 hole7;
      float heap(vec2 p,float d,out float k){ vec2 w=vec2(time*.9,time*.35); float r=length(p-ctr), f=smoothstep(60.,700.,r); vec4 a=textureLod(clT,(p+w)/520.,d), b=textureLod(clT,mat2(.8,.6,-.6,.8)*(p+w*1.5)/170.+.3,d), c=textureLod(clT,(p-w*.7)/57.+.6,d); k=(a.r*.5+b.r*.35+c.r*.15);
       float q=length(p-hole7.xy)/hole7.z; return a.r*mix(7.,92.,f)+b.r*mix(8.,30.,f)+c.r*mix(1.8,0.,smoothstep(80.,320.,r))-mix(17.,52.,f)+up7-hole7.w*exp(-q*q)+hole7.w*.55*exp(-(q-1.5)*(q-1.5)*4.); }`
    const m = new THREE.ShaderMaterial({ uniforms: { ...air, ...this.u }, vertexShader: `uniform float time; ${H} varying vec3 vWP; varying float vK; void main(){ vec4 p=modelMatrix*vec4(position,1.); float k; p.y+=heap(p.xz,0.,k); vK=k; vWP=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }`,
      fragmentShader: `varying vec3 vWP; varying float vK; ${FOG} ${H} uniform vec3 sunC; void main(){ vec3 d=vWP-cameraPosition; float L=length(d); vec3 v=d/L; float lod=log2(max(1.,L*.010)), k0,k1,k2,kb,kq; vec2 p=vWP.xz;
        // the light sees only the big soft shapes. The small ones are a little shade in the folds
        float e=max(3.,L*.022), s7=3.3+lod*.6; float h0=heap(p,s7,kb), h1=heap(p+vec2(e,0.),s7,k1), h2=heap(p+vec2(0.,e),s7,k2); heap(p,lod,k0); heap(p,5.6+lod*.4,kq); vec2 g=vec2(h1-h0,h2-h0)/e; float fold=clamp(.5+(k0-kb)*4.2,0.,1.), hill=clamp(.5+(kb-kq)*3.4,0.,1.);
        vec4 f1=texture2D(clT,p/37.+vec2(time*.0025,vWP.y*.02),2.4+lod); float puff=.86+.30*(f1.g-.4)*smoothstep(150.,15.,L);
        vec3 n=normalize(vec3(-g.x,1.25,-g.y)); float nl=dot(n,fDir), wrap=smoothstep(-.55,.95,nl), back=pow(max(dot(v,fDir),0.),3.5), fc=clamp(dot(n,-v),0.,1.);
        vec3 shade=fCol*.34+vec3(.004,.004,.014), body=fCol*1.18+fSun*.16; vec3 c=mix(shade,body,(.25+.75*hill)*(.55+.45*fold))*puff; c+=sunC*wrap*(.10+.90*hill)*(.45+.55*fold)*.40*puff; c+=sunC*(.03+.85*back)*pow(1.-fc,2.4)*(.3+.7*hill)*.55;
        c=mix(c,airCol(v)*.9+sunC*.22*back,smoothstep(.40,.0,fc)*.55);
        float od=1.-exp(-L*L/(560.*560.)); c=mix(c,airCol(v)*1.02,od*.93); gl_FragColor=vec4(c,1.); }` })
    this.mesh = new THREE.Mesh(g, m); this.mesh.position.set(TOWER.x, 0, TOWER.z); this.mesh.frustumCulled = false; this.mesh.userData.moves = true
  }
}

/** A rope of gold, laid in three strands, from a place on the ground to the collar. */
export class Rope {
  mesh: THREE.Mesh; readonly a = new V(); readonly b = new V(); /** 1 tight, 0 loose */ tight = 1; cut = 0; private l = [new V(), new V(), new V(), new V()]; private shiver = 0; /** 0 whole, 1 nearly through */ readonly fray = { value: 0 }
  constructor(w: number, seed: number) {
    const N = 90, R = 9, g = new THREE.CylinderGeometry(1, 1, 1, R, N, true); g.translate(0, 0.5, 0); plain(g, 220, 150); const m = goldMat(); m.emissive.set('#7a3c0a'); this.mesh = new THREE.Mesh(g, m)
    bend(this.mesh, m, { lP: { value: this.l }, rG: this.fray }, `uniform vec3 lP[4]; uniform float rG; vec3 lAt(float k){ float a=1.-k; return lP[0]*a*a*a+lP[1]*3.*a*a*k+lP[2]*3.*a*k*k+lP[3]*k*k*k; }`, ` { float k=position.y; vec3 c_=lAt(k), d_=normalize(lAt(k+.01)-lAt(k-.01)), s_=normalize(cross(d_,vec3(.3,.2,.9))), t_=cross(s_,d_); float a_=atan(position.z,position.x), q_=a_*3.+k*length(lP[3]-lP[0])*7.; float w_=${w.toFixed(3)}*(1.+.24*sin(q_))*(1.-rG*.72*exp(-pow((k-.022)/.016,2.))); transformed=c_+(s_*cos(a_)+t_*sin(a_))*w_; float o_=-.62*cos(q_); objectNormal=normalize(s_*cos(a_+o_)+t_*sin(a_+o_)); }`, '|rope'); this.shiver = seed; this.mesh.castShadow = true
  }
  hum = 0
  tick(dt: number, time: number) {
    this.hum = damp(this.hum, 0, 1.6, dt); const l = this.l; l[0].copy(this.a); l[3].copy(this.b); if (this.cut > 0) { this.cut += dt; const k = this.cut, f = Math.min(1, k / 0.8); this.a.lerp(A.copy(this.b).add(B.set(3 * Math.sin(k * 3.1 + this.shiver) * Math.exp(-k * 0.6), -14, 3 * Math.cos(k * 2.3 + this.shiver) * Math.exp(-k * 0.6))), 1 - Math.exp(-(2 + 5 * f) * dt)); l[1].lerpVectors(l[0], l[3], 0.33).x += 4 * Math.sin(k * 5) * Math.exp(-k * 0.9); l[2].lerpVectors(l[0], l[3], 0.66).z += 4 * Math.cos(k * 4) * Math.exp(-k * 0.9); return }
    const s = (1 - this.tight) * 6 + 0.35, z = this.hum * 0.35 * Math.sin(time * 46); l[1].lerpVectors(l[0], l[3], 0.33); l[2].lerpVectors(l[0], l[3], 0.66); l[1].y -= s; l[2].y -= s * 0.8; l[1].x += z; l[2].x -= z
  }
}

/** The head: an elder dragon cut in marble. It never opens its mouth. It only looks. */
export class Crown {
  g = new THREE.Group(); at = new V(); yaw = 0; pitch = 0.2; roll = 0; /** 0 its eyes are shut, 1 they burn */ eyes = 1; static readonly S = 23
  readonly head: THREE.Mesh; readonly neck: Neck; readonly collar: THREE.Mesh; readonly eye = new V(); readonly ring = new V(); private glow: THREE.Mesh[] = []; private cols: THREE.InstancedMesh[] = []; private list: { k: number; q: number; s: number; t: number }[] = []; private o = new THREE.Object3D()
  /** where the eyes are in the model */ static EYE = [new V(-0.046, 0.322, 0.322), new V(0.112, 0.322, 0.318)]
  constructor(public base: THREE.Vector3) {
    const S = Crown.S, H = src!.head, sm = H.material as THREE.MeshStandardMaterial, look: Own = { ...MARBLE, val: 0.5, detail: 'marb', dScale: 2.6, dN: 0.35, dC: 0.7, normal: 1.35, gold: 1, goldScale: 1.35, crack: burn7, dirt: 0.85, wear: 0.4, side: THREE.FrontSide, long: 1 }
    this.head = new THREE.Mesh(H.geometry, own(sm, look)); this.head.scale.setScalar(S); this.head.rotation.order = 'YXZ'
    this.neck = new Neck({ r0: 6.6, r1: 4.2, long: 66, rings: 110, round: 26, seed: 23, ruff: 0, wild: 0.42, bare: true, look: { ...MARBLE, val: 0.29, dScale: 0.113, dN: 0.6, dC: 0.8, gold: 1, goldScale: 0.095, crack: burn7, dirt: 1, dirtCol: '#1c1728', wear: 0.55, wearCol: '#c9c4d6', long: 66, side: THREE.DoubleSide, regs: [['#ffffff', 1, 0], ['#ffffff', 0.9, 0]] } })
    // a crown that is too big for any head: it hangs round its neck. A band in three rings, eleven points, no two of them straight
    const cr: THREE.BufferGeometry[] = [], rc = seeded(3), bandG = (y: number, r0: number, w: number) => { const t = new THREE.TorusGeometry(r0, w, 8, 60); t.rotateX(Math.PI / 2); t.translate(0, y, 0); return t.toNonIndexed() }; cr.push(bandG(-0.16, 1.0, 0.055), bandG(0.16, 1.05, 0.055)); { const w = new THREE.CylinderGeometry(1.035, 0.985, 0.32, 60, 3, true), p = w.attributes.position; for (let i = 0; i < p.count; i++) { const q = 1 + 0.012 * Math.sin(Math.atan2(p.getZ(i), p.getX(i)) * 22) * Math.cos(p.getY(i) * 9); p.setX(i, p.getX(i) * q); p.setZ(i, p.getZ(i) * q) } cr.push(w.toNonIndexed()); for (let i = 0; i < 22; i++) { const a = ((i + 0.5) / 22) * Math.PI * 2, big = i % 2 === 0, t = big ? new THREE.OctahedronGeometry(0.085, 0) : new THREE.TorusGeometry(0.055, 0.014, 5, 14); if (big) t.scale(0.75, 1.15, 0.45); const q = t.index ? t.toNonIndexed() : t; q.deleteAttribute('uv'); q.translate(0, 0, 1.03); q.rotateY(a); cr.push(q) } }
    for (let i = 0; i < 11; i++) { const a = (i / 11) * Math.PI * 2, h = i % 2 ? 0.52 : 0.86, bent = (rc() - 0.5) * 0.35, t = new THREE.CylinderGeometry(0.02, 0.235, h, 14, 7), p = t.attributes.position; for (let j = 0; j < p.count; j++) { const k = p.getY(j) / h + 0.5; p.setXYZ(j, p.getX(j) * (1 - 0.35 * Math.sin(k * 3.1)) + bent * k * k, p.getY(j), p.getZ(j) * 0.30 + 0.16 * k * k) } t.translate(0, 0.16 + h / 2, 1.04); t.rotateY(a); cr.push(t.toNonIndexed()); const o = new THREE.IcosahedronGeometry(i % 2 ? 0.055 : 0.085, 2); o.deleteAttribute('uv'); o.translate(bent, 0.18 + h, 1.2); o.rotateY(a); cr.push(o) } for (const c of cr) { c.deleteAttribute('uv'); const p = c.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), d = 1 - 0.075 * Math.exp(-(((a - 0.9) / 0.32) ** 2)) - 0.05 * Math.exp(-(((a + 2.1) / 0.25) ** 2)) + 0.012 * Math.sin(a * 5 + 1); p.setXYZ(i, x * d, y + 0.018 * Math.sin(a * 3 + 2) - 0.03 * Math.exp(-(((a - 0.9) / 0.32) ** 2)), z * d) } }
    const cg = toCreasedNormals(mergeGeometries(cr.map((c) => { c.deleteAttribute('normal'); return c }))!, 0.62); { const p = cg.attributes.position, y = new Uint8Array(p.count * 4); for (let i = 0; i < p.count; i++) y.set([Math.abs(p.getY(i)) < 0.13 && Math.hypot(p.getX(i), p.getZ(i)) < 1.06 ? 120 : 230, 170, 0, 255], i * 4); cg.setAttribute('_cav', new THREE.BufferAttribute(y, 4, true)) } this.collar = new THREE.Mesh(cg, goldMat(true)); this.collar.scale.setScalar(4.9)
    // whole columns and pieces of them are stuck in it: it grew through somebody's temple
    const r = seeded(8), cm = new THREE.InstancedMesh(piece('colN'), marble('stuck'), 7); cm.frustumCulled = false; cm.userData.moves = true; this.cols.push(cm); for (let i = 0; i < 7; i++) this.list.push({ k: 0.30 + 0.52 * (i / 7) + r() * 0.02, q: (i * 2.4 + r() * 0.7) % 6.283, s: 0.8 + r() * 0.6, t: i % 3 })
    for (let i = 0; i < 2; i++) { const s = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { k: { value: 1 }, w: { value: 1.25 } }, vertexShader: 'varying vec2 vU; uniform float w; void main(){ vU=uv; vec4 v=viewMatrix*vec4(modelMatrix[3].xyz,1.); v.xy+=position.xy*vec2(w*1.7,w); v.xyz*=1.-.9/length(v.xyz); gl_Position=projectionMatrix*v; }', fragmentShader: 'varying vec2 vU; uniform float k; void main(){ vec2 q=(vU-.5)*2.; float r=length(q), s=exp(-r*r*26.)*3.2+exp(-r*r*6.)*.5+.35*exp(-abs(q.y)*34.)*max(0.,1.-abs(q.x)); gl_FragColor=vec4(vec3(.86,.78,1.)*s*k,1.); }' })); s.frustumCulled = false; s.renderOrder = 7; this.glow.push(s); this.g.add(s) }
    this.g.add(this.head, this.neck.mesh, this.collar, this.pool, ...this.cols); this.g.traverse((o) => { o.userData.moves = true; o.frustumCulled = false; if ((o as THREE.Mesh).isMesh) o.castShadow = (o as THREE.Mesh).receiveShadow = !this.glow.includes(o as THREE.Mesh) && o !== cm && o !== this.pool }); this.pool.visible = false; this.at.copy(base)
  }
  /** Only the neck is left, once the head is in pieces. */
  lose() { this.head.visible = false; for (const s of this.glow) s.visible = false; this.off = 0; this.c0.copy(this.collar.position); this.q0.copy(this.collar.quaternion) }
  /** The crown comes down last. It lands on the court, turns on its edge like a coin, and lies still. */
  private off = -1; private c0 = new V(); private q0 = new THREE.Quaternion(); landed = false; private e7 = new THREE.Euler(); private q7 = new THREE.Quaternion(); onland?: (k: number) => void
  private crown(dt: number) { if (this.off < 0) return; this.off += dt; const T = 2.5, t = this.off, [x, z] = high(-8.6, -1.6), k = Math.min(1, t / T), s = 4.9 - 1.9 * smooth(0, 1, k), w = t - T, lean = w < 0 ? 0 : 0.13 + 0.5 * Math.exp(-w * 1.5), rest = 0.215 * s; this.collar.scale.setScalar(s)
    if (w < 0) { this.collar.position.set(this.c0.x + (x - this.c0.x) * k, this.c0.y + (rest + 0.9 - this.c0.y) * k + 4 * 9 * k * (1 - k), this.c0.z + (z - this.c0.z) * k); this.q7.setFromEuler(this.e7.set(t * 2.6, t * 0.7, t * 1.9)); this.collar.quaternion.copy(this.q0).slerp(this.q7, smooth(0, 0.5, k)); if (k > 0.86) this.collar.quaternion.slerp(this.q7.setFromEuler(this.e7.set(0.62, 0, 0)), smooth(0.86, 1, k)); return }
    if (!this.landed) { this.landed = true; this.onland?.(1) } const spin = 2.3 + 4.2 * Math.exp(-w * 1.2) * Math.sin(w * 5) ; this.q7.setFromAxisAngle(A.set(Math.cos(spin), 0, Math.sin(spin)), lean); this.collar.quaternion.copy(this.q7); this.collar.position.set(x, rest + Math.sin(lean) * s * 0.98 - 0.34 * smooth(0, 0.3, w), z); this.pool.position.set(x, 0.03, z); this.pool.visible = true; (this.pool.material as THREE.ShaderMaterial).uniforms.k.value = smooth(0, 0.25, w) }
  /** the dark place under something heavy */ readonly pool = under(4.6)
  tick(time: number, dt = 0) {
    const S = Crown.S, q = this.head; q.position.copy(this.at); q.rotation.set(this.pitch, this.yaw, this.roll + 0.02 * Math.sin(time * 0.5)); q.updateMatrixWorld(true)
    const joint = q.localToWorld(A.set(0, -0.355, -0.225)), into = B.set(0, -0.70, -0.62).normalize().applyQuaternion(q.quaternion), [P0, P1, P2, P3] = this.neck.p; P3.copy(joint).addScaledVector(into, -0.03 * S); P0.copy(this.base); const far = P0.distanceTo(P3); P2.copy(P3).addScaledVector(into, far * 0.3); P1.copy(P0).add(C.set(0, far * 0.55, 0)); this.neck.back.set(0, 0.2, -1).applyQuaternion(q.quaternion).normalize()
    this.ring.copy(joint).addScaledVector(into, 0.03 * S); if (this.off < 0) { this.collar.position.copy(this.ring); this.collar.quaternion.setFromUnitVectors(C.set(0, -1, 0), into) } else this.crown(dt)
    this.eye.set(0, 0, 0); Crown.EYE.forEach((e, i) => { const p = q.localToWorld(A.copy(e)); this.glow[i].position.copy(p); this.eye.addScaledVector(p, 0.5); ((this.glow[i].material as THREE.ShaderMaterial).uniforms.k.value as number) = this.eyes * (0.85 + 0.15 * Math.sin(time * 2.1 + i)) })
    const o = this.o, dir = new V(), at = new V(), sd = new V(), bk = new V(), m4 = new THREE.Matrix4(); this.list.forEach((l, i) => { this.neck.at(l.k, at, dir); sd.crossVectors(dir, this.neck.back).normalize(); bk.crossVectors(sd, dir); const r = 6.6 + (4.2 - 6.6) * l.k ** 0.8, out = C.set(0, 0, 0).addScaledVector(sd, Math.cos(l.q)).addScaledVector(bk, Math.sin(l.q)), up = A.copy(out).multiplyScalar(l.t === 2 ? 0.95 : 0.72).addScaledVector(dir, 0.6).normalize(), x = B.crossVectors(up, dir).normalize(), z = new V().crossVectors(x, up); m4.makeBasis(x, up, z); o.quaternion.setFromRotationMatrix(m4); o.position.copy(at).addScaledVector(out, r * [0.45, 0.15, -0.1][l.t]); o.scale.setScalar(l.s); o.updateMatrix(); this.cols[0].setMatrixAt(i, o.matrix) }); for (const c of this.cols) c.instanceMatrix.needsUpdate = true
  }
}

/** Where it looks: a cold light that walks over the floor. */
export class Gaze {
  g = new THREE.Group(); readonly at = new V(TOWER.x, 0, TOWER.z); k = 0; to = 0; r = 2.5; power = 75; readonly light = new THREE.PointLight('#d9ccff', 0, 26, 1.5); private cone: THREE.Mesh; private disc: THREE.Mesh; private u = { ...air, a: { value: new V() }, b: { value: new V() }, k: { value: 0 }, r: { value: 2.5 } }
  constructor(private col = 'vec3(.80,.72,1.)') {
    const g = new THREE.CylinderGeometry(1, 1, 1, 40, 1, true); g.translate(0, 0.5, 0); const base = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: this.u }
    this.cone = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...base, side: THREE.DoubleSide, vertexShader: 'uniform vec3 a,b; uniform float r; varying vec3 vN,vWP; varying float vK; void main(){ float k=position.y; vec3 d=normalize(b-a), s=normalize(cross(d,vec3(0.,1.,.01))), t=cross(s,d), n=s*position.x+t*position.z; vK=k; vN=n; vec3 p=mix(a,b,k)+n*mix(.35,r,k); if(k>.5) p.y=b.y+.04; vWP=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }', fragmentShader: `varying vec3 vN,vWP; varying float vK; uniform float k; ${FOG} void main(){ vec3 v=normalize(vWP-cameraPosition); float e=pow(abs(dot(normalize(vN),v)),1.6), n=.55+.9*texture2D(tNoise,vec2(vWP.x*.05+time*.03,vWP.y*.03-time*.02)).r; gl_FragColor=vec4(vec3(.80,.72,1.)*e*n*k*mix(.22,.075,vK)*smoothstep(1.5,9.,length(vWP-cameraPosition)),1.); }` }))
    const d = new THREE.CircleGeometry(1, 56); d.rotateX(-Math.PI / 2); this.disc = new THREE.Mesh(d, new THREE.ShaderMaterial({ ...base, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, vertexShader: 'uniform vec3 b; uniform float r; varying vec2 vP; varying vec3 vWP; void main(){ vP=position.xz*1.25; vWP=b+vec3(position.x*r*1.25,.045,position.z*r*1.25); gl_Position=projectionMatrix*viewMatrix*vec4(vWP,1.); }', fragmentShader: `varying vec2 vP; varying vec3 vWP; uniform float k; ${FOG} void main(){ float r=length(vP); float in_=smoothstep(1.02,.90,r)*(.42+.35*r*r)+.5*smoothstep(.10,.0,abs(r-.95))+.10*smoothstep(1.25,.95,r); gl_FragColor=vec4(vec3(.80,.72,1.)*in_*k*.55*(.8+.4*texture2D(tNoise,vWP.xz*.2+time*.02).r),1.); }` }))
    for (const o of [this.cone, this.disc]) { o.frustumCulled = false; o.renderOrder = 4; this.g.add(o) } this.g.add(this.light); this.g.traverse((o) => { o.userData.moves = true })
  }
  tick(dt: number, from: THREE.Vector3) { this.k = damp(this.k, this.to, 7, dt); this.u.a.value.copy(from); this.u.b.value.copy(this.at); this.u.k.value = this.k; this.u.r.value = this.r; this.cone.visible = this.disc.visible = this.k > 0.01; this.light.position.copy(this.at).add(A.copy(from).sub(this.at).normalize().multiplyScalar(6)); this.light.intensity = this.power * this.k }
}

/** Steps that come up out of the clouds, one before each step you take. */
export class Steps {
  g = new THREE.Group(); private m: THREE.InstancedMesh[]; private o = new THREE.Object3D(); private r = seeded(6); private born = new Map<number, number>(); private gone = new Map<number, number>(); /** how far they have gone down under you, in steps */ scroll = 0; onset?: (n: number) => void
  constructor() { this.m = [0, 1, 2].map((i) => { const m = new THREE.InstancedMesh(piece(`step${i}`), marble('plain'), STEP7.n); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.userData.moves = true; this.g.add(m); return m }) }
  /** reach: how many of them there should be, counted from the first one ever */
  tick(time: number, reach: number) {
    const o = this.o, b0 = Math.floor(this.scroll), f = this.scroll - b0; let n = 0
    for (let i = 0; i < STEP7.n; i++) { const k = b0 + i; if (k < reach) { if (!this.born.has(k)) { this.born.set(k, time + (this.born.size < 14 ? i * 0.05 : 0)); this.gone.delete(k) } } else if (this.born.has(k)) { this.born.delete(k); this.gone.set(k, time) }
      const t0 = this.born.get(k), g0 = this.gone.get(k); if (t0 === undefined && (g0 === undefined || time - g0 > 2.2)) continue
      for (let j = 0; j < 3; j++) { const q = ((k * 7 + j * 5) % 11) / 11, late = j === 1 ? 0 : 0.10 + 0.1 * q, u = t0 !== undefined ? clamp((time - t0 - late) / 0.55) : 1, e = 1 - (1 - u) ** 3, fall = g0 !== undefined && t0 === undefined ? time - g0 - late : 0, dy = (1 - e) * -11 - (fall > 0 ? 9 * fall * fall : 0); const [x, z] = high(STEP7.a - STEP7.d * (i - f + 0.5), (j - 1) * STEP7.w); o.position.set(x, (i - f + 1) * STEP7.h + dy + 0.012 * Math.sin(k * 3.1 + j * 2), z); o.rotation.set((1 - e) * (q - 0.5) * 2.4 + fall * (q - 0.5) * 3, 0.012 * Math.sin(k * 5.3 + j), (1 - e) * (0.5 - q) * 2 + fall * (0.3 - q) * 2, 'YXZ'); o.scale.set(1, 1, 1); o.updateMatrix(); this.m[(k * 2 + j) % 3].setMatrixAt(Math.floor(n / 3), o.matrix); if (u > 0 && u < 0.99 && j === 1) this.onset?.(k); n++ } }
    for (const m of this.m) { m.count = Math.floor(n / 3); m.instanceMatrix.needsUpdate = true } this.g.visible = n > 0
  }
}

/** Everything that stands still up there, and the walls for the feet: x, z, how wide. */
export function court() {
  const g = new THREE.Group(), K = TOWER.K, solids: [number, number, number][] = [], feet: { a: number; b: number; yaw: number }[] = [], put = (n: string, L: THREE.Matrix4[], k: 'plain' | 'gold' | 'you' | 'floor' = 'plain') => { const m = many(piece(n), marble(k), L); m.castShadow = m.receiveShadow = true; g.add(m) }, O = new THREE.Object3D(); O.rotation.order = 'YXZ'
  const M = (a: number, b: number, y = 0, yaw = 0, s: number | [number, number, number] = 1, tx = 0, tz = 0) => { const [x, z] = high(a, b); O.position.set(x, y, z); O.rotation.set(tx, yaw, tz); typeof s === 'number' ? O.scale.setScalar(s) : O.scale.set(...s); O.updateMatrix(); return O.matrix.clone() }, round = (deg: number, r: number): [number, number] => [Math.cos((deg * Math.PI) / 180) * r, Math.sin((deg * Math.PI) / 180) * r]
  put('court', [M(0, 0, 0, 0, [K, 1, K])], 'floor'); put('skirt', [M(0, 0, 0, 0, [K, 1, K])])
  // the columns that still stand, by their angle from the south, and the ones that do not
  const whole: THREE.Matrix4[] = [], half: THREE.Matrix4[] = [], drums: THREE.Matrix4[] = []; for (const [deg, s] of [[24, 1.18], [-27, 1.12], [62, 1.2], [-64, 1.16], [102, 1.14], [136, 1.2], [-138, 1.18]]) { const [a, b] = round(deg, 14.4); whole.push(M(a, b, 0, deg * 0.7, s, 0.006 * (deg % 7), 0.01)); solids.push([a, b, 0.9 * s]) } for (const [deg, s, y] of [[-100, 1.15, 0.4], [-160, 1.0, 2]]) { const [a, b] = round(deg, 14.6); half.push(M(a, b, 0, y, s)); solids.push([a, b, 0.95]) }
  for (const [a, b, y, t, up] of [[8.6, 7.4, 0.5, 0.04, 0.55], [9.7, 8.9, 1.9, -0.05, 0.55], [-8.6, -8.4, 2.4, 0.03, 0.55], [10.4, -7.0, 1.0, 0.0, 0.55]] as const) { drums.push(M(a, b, up, y, 1.12, 0, t)); solids.push([a, b, 1.05]) } put('col0', whole); put('col1', half); put('drum', drums)
  // statues of you, bigger than you, on plinths. They all look at the middle
  const L: Record<string, THREE.Matrix4[]> = { youS: [], youL: [], youW: [] }, F: THREE.Matrix4[] = []; for (const [deg, n, s] of [[43, 'youS', 1.5], [-45, 'youL', 1.5], [83, 'youL', 1.42], [-82, 'youW', 1.5], [119, 'youS', 1.4], [-119, 'youS', 1.55]] as const) { const [a, b] = round(deg, 14.2), yaw = Math.atan2(-b, -a); F.push(M(a, b, 0, yaw, 1.05)); L[n].push(M(a, b, 1.16, yaw, s)); solids.push([a, b, 1.15]); feet.push({ a, b, yaw }) } put('foot', F); for (const n in L) put(n, L[n], 'you')
  return { g, solids, feet }
}
/** The two who hold a rope: on one knee, with it over the shoulder. */
export const HOLD: [number, number, number][] = [[4.2, -9.6, 0.5], [0.6, 10.2, -0.55]]
export function holder(a: number, b: number, yaw: number) { const m = new THREE.Mesh(piece('youK'), marble('you')), [x, z] = high(a, b); m.position.set(x, 0, z); m.rotation.y = yaw; m.scale.setScalar(1.45); m.castShadow = m.receiveShadow = true; m.userData.moves = true; return m }
/** The plinth that grows under whoever likes to be looked at. */
export class Plinth {
  g = new THREE.Group(); private m: THREE.InstancedMesh; constructor(n = 1) { this.m = new THREE.InstancedMesh(piece('plinth'), marble('stuck'), n); const o = new THREE.Matrix4(); for (let i = 0; i < n; i++) this.m.setMatrixAt(i, o.makeTranslation(0, -i * 6.42, 0)); this.m.castShadow = this.m.receiveShadow = true; this.m.frustumCulled = false; this.m.userData.moves = this.g.userData.moves = true; this.g.add(this.m); this.g.visible = false }
  set(x: number, y: number, z: number) { this.g.position.set(x, y, z); this.g.visible = true }
}

/** Skin, wool and iron turn white. 0 is you, 1 is a statue. */
export function petrify(h: Figure) {
  const list: { f: (k: number) => void }[] = [], W = new THREE.Color('#e9e4f2'), done = new Set<THREE.Material>(); for (const R of [h.root, h.world]) R.traverse((o) => { const m = o as THREE.Mesh, k = m.material as THREE.MeshStandardMaterial; if (!m.isMesh || !k?.isMeshStandardMaterial || done.has(k)) return; let q: THREE.Object3D | null = o; while (q) { if (q === h.lantern) return; q = q.parent } done.add(k); const u = k.userData.u as Record<string, { value: THREE.Color & THREE.Vector4 }> | undefined
    if (u?.pet) { const p = u.pet as unknown as { value: number }; list.push({ f: (s) => { p.value = s } }) } else { const c = k.color.clone(), r = k.roughness, me = k.metalness; list.push({ f: (s) => { k.color.copy(c).lerp(A7.setRGB(1.9, 1.6, 1.28), s); k.roughness = r + (0.45 - r) * s; k.metalness = me * (1 - s) } }) } })
  let was = -1; return (k: number) => { if (Math.abs(k - was) < 0.004) return; was = k; for (const l of list) l.f(k) }
}
const A7 = new THREE.Color()

/** The head in fourteen pieces. */
export class Shell {
  g = new THREE.Group(); private p: { m: THREE.Mesh; v: THREE.Vector3; w: THREE.Vector3; at: THREE.Vector3; t: number; stay?: [number, number]; still?: boolean }[] = []; private m: THREE.Material; t = -1
  constructor(mat: THREE.Material) { this.m = mat; for (let i = 0; src![`h${i}`]; i++) { const s = src![`h${i}`], m = new THREE.Mesh(s.geometry, mat); m.castShadow = true; m.frustumCulled = false; m.userData.moves = true; this.g.add(m); this.p.push({ m, v: new V(), w: new V(), at: new V(...(s.userData.at as [number, number, number])), t: 0 }) } this.g.visible = false; void this.m }
  /** From where the head is now. push: which way it all goes. */
  go(head: THREE.Object3D, push: THREE.Vector3) { const r = seeded(9), q = head.getWorldQuaternion(new THREE.Quaternion()), s = head.scale.x, c = head.getWorldPosition(new V()); this.g.visible = true; this.t = 0; for (const p of this.p) { p.m.position.copy(p.at).multiplyScalar(s).applyQuaternion(q).add(c); p.m.quaternion.copy(q); p.m.scale.setScalar(s); p.v.copy(p.m.position).sub(c).multiplyScalar(0.55 + 0.5 * r()).add(push); p.w.set(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(1.6); p.t = p.at.y * -0.5 + r() * 0.35 } const STAY: [number, number, number][] = [[1, -11.5, 4.4], [4, -10.2, 6.6], [7, -12.4, -6.8], [10, -6.9, 3.6]]; for (const [i, a, b] of STAY) { const p = this.p[i]; if (!p) continue; const [x, z] = high(a, b), T = 1.7 + 0.2 * (i % 3); p.stay = [a, b]; p.t = -0.1; p.v.set((x - p.m.position.x) / T, (0.2 - p.m.position.y + 3.75 * T * T) / T, (z - p.m.position.z) / T); p.m.scale.multiplyScalar(0.62) } }
  tick(dt: number) { if (this.t < 0) return; this.t += dt; for (const p of this.p) { if (this.t < p.t + 0.3 || p.still) continue; p.v.y -= 7.5 * dt; p.m.position.addScaledVector(p.v, dt); p.m.rotation.x += p.w.x * dt; p.m.rotation.y += p.w.y * dt; p.m.rotation.z += p.w.z * dt; if (p.stay && p.v.y < 0 && p.m.position.y < 0.45) { p.m.position.y = 0.38; p.still = true; this.onland?.(p.m.position) } else if (!p.stay && this.t > 9) p.m.visible = false } }
  onland?: (at: THREE.Vector3) => void
}
export { smooth as soft7 }

/** A piece of the sun, seen from far away: a ball of light with a soft edge. */
export function ember(color: string) { const s = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { k: { value: 1 }, c: { value: new THREE.Color(color) } }, vertexShader: 'varying vec2 vU; void main(){ vU=uv; vec4 v=viewMatrix*vec4(modelMatrix[3].xyz,1.); v.xy+=position.xy*length(modelMatrix[0].xyz); gl_Position=projectionMatrix*v; }', fragmentShader: 'varying vec2 vU; uniform float k; uniform vec3 c; void main(){ float r=length(vU-.5)*2.; gl_FragColor=vec4((mix(c,vec3(1.,.96,.86),smoothstep(.34,.08,r))*(exp(-r*r*22.)*3.4+exp(-r*r*4.5)*.42))*k*smoothstep(1.,.7,r),1.); }' })); s.frustumCulled = false; s.renderOrder = 7; s.userData.moves = true; return s }
/** Words cut into a plinth. */
export function plaque(text: string, w: number, h: number) {
  const c = document.createElement('canvas'), x = c.getContext('2d')!; c.width = 768; c.height = Math.round((768 * h) / w); let size = 190, lines: string[] = []; x.textAlign = 'center'; x.textBaseline = 'middle'; for (; size > 60; size -= 8) { x.font = `700 ${size}px 'Grenze Gotisch', Georgia, serif`; lines = ['']; for (const q of text.split(' ')) { const t = (lines[lines.length - 1] + ' ' + q).trim(); if (x.measureText(t).width > 690 && lines[lines.length - 1]) lines.push(q); else lines[lines.length - 1] = t } if (lines.length * size * 0.95 < c.height * 0.95 && lines.every((l) => x.measureText(l).width < 730)) break }
  lines.forEach((l, i) => { const y = c.height / 2 + (i - (lines.length - 1) / 2) * size * 0.92; x.fillStyle = 'rgba(255,255,255,.75)'; x.fillText(l, 387, y + 4); x.fillStyle = 'rgba(30,24,44,.96)'; x.fillText(l, 384, y) }); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.6, color: '#cfc9da', polygonOffset: true, polygonOffsetFactor: -2 })); m.receiveShadow = true; return m
}
/** The rope around the one who holds it: twice round the chest, over the shoulder, and the rest in a heap on the floor. */
export function wound(a: number, b: number, yaw: number) {
  const P: THREE.Vector3[] = [], r = seeded(14); P.push(new V(-0.12, 1.5, -0.40), new V(-0.30, 1.44, -0.16), new V(-0.40, 1.2, 0.1)); for (let i = 0; i < 13; i++) { const q = -0.9 + i * 0.86; P.push(new V(-0.06 + Math.sin(q) * (0.47 + 0.012 * i), 0.98 - i * 0.032, 0.05 + Math.cos(q) * (0.40 + 0.022 * i))) } P.push(new V(0.72, 0.16, 0.62), new V(1.1, 0.07, 0.5)); for (let i = 0; i < 26; i++) { const q = i * 0.72, d = 0.44 - 0.011 * i + 0.05 * r(); P.push(new V(1.15 + Math.cos(q) * d, 0.06 + 0.009 * i, 0.15 + Math.sin(q) * d)) }
  const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P, false, 'centripetal'), 420, 0.056, 7), p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i <= 420; i++) for (let j = 0; j <= 7; j++) { const k = i * 8 + j, q = Math.sin((j / 7) * 6.283 * 3 + i * 0.55) * 0.013; p.setXYZ(k, p.getX(k) + n.getX(k) * q, p.getY(k) + n.getY(k) * q, p.getZ(k) + n.getZ(k) * q) } g.deleteAttribute('uv'); g.computeVertexNormals(); const m = new THREE.Mesh(plain(g, 215, 150), goldMat()), [x, z] = high(a, b); m.position.set(x, 0, z); m.rotation.y = yaw; m.castShadow = m.receiveShadow = true; m.userData.moves = true; return m
}

/** A soft dark place on the floor. */
export function under(r: number) { const g = new THREE.PlaneGeometry(r * 2, r * 2); g.rotateX(-Math.PI / 2); const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, uniforms: { k: { value: 1 } }, vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 vU; uniform float k; void main(){ float r=length(vU-.5)*2.; gl_FragColor=vec4(.035,.028,.06,k*(.78*smoothstep(1.,.62,r)*smoothstep(.36,.60,r)+.34*smoothstep(.64,.2,r))); }' })); m.renderOrder = 3; m.userData.moves = true; return m }
