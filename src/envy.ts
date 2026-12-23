import * as THREE from 'three'
import { Reflector } from 'three/examples/jsm/objects/Reflector.js'
import { jawed } from './dragon.js'
import { air, FOG, many, seeded, tex } from './engine.js'
import { LAKE } from './home.js'
import { bend, Neck } from './neck.js'

// Envy. A black lake that shows you yourself. The bait on its line is you, one beat late.
const V = THREE.Vector3
/** From the middle of the lake: a runs home, b runs along the crack. */
export const spot = (a: number, b: number): [number, number] => [LAKE.x + LAKE.ux * a + LAKE.uz * b, LAKE.z + LAKE.uz * a - LAKE.ux * b]
/** What the ice shows, besides the sky. */
export const MIRROR = 5
export const mirrored = (o: THREE.Object3D) => { o.traverse((q) => q.layers.enable(MIRROR)); return o }

/** Black ice. white places are thin: x, z, how wide, and k: 0 sound, up to 1 it cracks, 2 it is a hole. */
export class Ice {
  g = new THREE.Group(); static readonly N = 10; readonly thin = Array.from({ length: Ice.N }, () => new THREE.Vector4(0, 0, 0, 0))
  readonly u = { th: { value: this.thin }, lamp: { value: new V() }, lampI: { value: 1 }, lure: { value: new V(0, -99, 0) }, lureI: { value: 0 }, deep7: { value: new THREE.Vector4(0, 0, 0, 0) }, iceT: { value: tex('ice_d') }, wat: { value: tex('water') }, mir: { value: 1 }, gap: { value: 1 }, axis: { value: new THREE.Vector4(LAKE.x, LAKE.z, LAKE.ux, LAKE.uz) }, rad: { value: LAKE.R } }
  private m: Reflector; private shards: THREE.InstancedMesh; private s: { x: number; z: number; r: number; w: number; k: number; t: number; sink: number }[] = []; private n = 0; private o = new THREE.Object3D(); private spikes: THREE.InstancedMesh; private rs: number[] = []; private was: number[] = []
  constructor(hi: boolean) {
    const g = new THREE.CircleGeometry(LAKE.R + 2.5, 96); this.m = new Reflector(g, { textureWidth: hi ? 1024 : 512, textureHeight: hi ? 576 : 288, multisample: 0, clipBias: 0.002, shader: { name: 'ice', uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null } },
      vertexShader: 'uniform mat4 textureMatrix; varying vec4 vU; varying vec3 vWP; void main(){ vU=textureMatrix*vec4(position,1.); vWP=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform sampler2D tDiffuse,iceT,wat; uniform vec4 th[${Ice.N}],deep7,axis; uniform vec3 lamp,lure; uniform float lampI,lureI,mir,gap,rad; varying vec4 vU; varying vec3 vWP; ${FOG}
      void main(){ vec3 v=vWP-cameraPosition; float L=length(v); v/=L; vec2 p=vWP.xz; vec2 q=p-axis.xy; float A=dot(q,axis.zw), B=dot(q,vec2(axis.w,-axis.z)), D=length(q);
       vec2 sl=v.xz/max(-v.y,.16); // how far the eye slides sideways for every metre it looks down
       vec3 i0=texture2D(iceT,p*.055).rgb, i1=texture2D(iceT,(p+sl*.10)*.055).rgb, i2=texture2D(iceT,(p+sl*.32)*.083+.37).rgb, i3=texture2D(iceT,(p+sl*.8)*.047+.71).rgb; vec3 n0=texture2D(tNoise,p*.021).rgb, n1=texture2D(tNoise,p*.13).rgb, n2=texture2D(tNoise,p*.6).rgb;
       // thin places, and holes
       float white=0., hole=0., lip=0., crk=0.; for(int i=0;i<${Ice.N};i++){ vec4 t=th[i]; if(t.z<.1) continue; vec2 e=p-t.xy; float d=length(e), a=atan(e.y,e.x), jag=.10*sin(a*5.+t.x)+.07*sin(a*11.+t.y)+.05*sin(a*23.)+(n1.r-.5)*.25, r=d/t.z+jag; float in_=smoothstep(1.02,.62,r); white=max(white,in_*(.62+.38*min(t.w,1.))*step(t.w,1.5));
         float ray=smoothstep(.05,.0,abs(fract((a+jag*1.4)*1.9099+.5*floor(r*3.))-.5)*r)+smoothstep(.035,.0,abs(fract(r*3.+n1.g*.6)-.5)*.5); crk=max(crk,ray*smoothstep(1.35,.5,r)*smoothstep(0.,.35,t.w)*step(t.w,1.5)); float h=step(1.5,t.w)*smoothstep(.98,.90,r); hole=max(hole,h); lip=max(lip,step(1.5,t.w)*smoothstep(1.16,.98,r)*(1.-h)); }
       // the long crack between the two halves
       float wob=.42*sin(B*.55)+.22*sin(B*1.7+1.)+.5*(n1.g-.5), G=abs(A+wob), wide=(.62+.25*sin(B*.9+2.))*gap; float g_=smoothstep(wide,wide-.12,G); hole=max(hole,g_); lip=max(lip,smoothstep(wide+.55,wide,G)*(1.-g_));
       float edge=smoothstep(rad+.6,rad-5.,D+n1.r*2.4); // snow blown over the rim
       vec2 wd=vec2(p.x*.83+p.y*.56,-p.x*.56+p.y*.83); float drift_=smoothstep(.60,.80,texture2D(tNoise,wd*vec2(.012,.05)).r+(n1.g-.5)*.22+(n2.r-.5)*.10)*.7;
       // light: a moon from the side, the lamp close by, the thing on the line
       vec3 dl=lamp-vWP; float ld=dot(dl,dl); vec3 warm=vec3(1.,.55,.24)*lampI*7./(1.6+ld); vec3 du=lure-vWP; warm+=vec3(.28,.95,.80)*lureI*17./(2.4+dot(du,du)); vec3 lit=fCol*.62+fSun*.16+warm;
       vec3 deep=vec3(.006,.013,.021); deep+=vec3(.012,.04,.052)*i3.g*(1.-exp(-L*.2)); deep+=lit*(i2.g*vec3(.10,.15,.17)+i2.r*vec3(.10,.15,.18)*.8); deep+=lit*(i1.r*vec3(.42,.52,.58)*.8*(.25+n1.b)+i0.r*vec3(.8,.9,1.)*.30*(.15+1.2*n0.g)); deep+=(lit*vec3(.62,.78,.86)+vec3(.17,.245,.28))*(white*(.55+.75*n2.r*n1.r+.45*i1.g+.35*i0.b)+crk*1.5);
       deep+=vec3(.10,.75,.60)*deep7.w*exp(-dot(p+sl*2.5-deep7.xy,p+sl*2.5-deep7.xy)/(deep7.z*deep7.z))*(.55+.9*i2.g+.5*i1.r);
       deep=mix(deep,lit*vec3(.80,.88,.96)*(.55+.45*n2.g),clamp(lip*.85,0.,1.));
       vec2 w=(texture2D(wat,p*.16+time*.02).xy-.5)*.35; vec2 rough=(vec2(i0.b,texture2D(iceT,p*.055+.013).b)-.5)*.10+(n2.rg-.5)*.012; vec2 nn=mix(rough,w,hole);
       deep=mix(deep,vec3(.002,.004,.007)+vec3(.02,.12,.1)*deep7.w*.2,hole);
       vec4 u=vU; u.xy+=nn*.5*u.w/(1.+L*.05); vec3 R=reflect(v,normalize(vec3(nn.x,1.,nn.y))); R.y=abs(R.y); vec3 r=mir>.5?texture2DProj(tDiffuse,u).rgb:airCol(R)*mix(.42,1.,smoothstep(.35,0.,R.y)); r=mix(fCol*.42,r,smoothstep(.015,.085,R.y)); float F=.08+.92*pow(1.-max(-v.y,0.),3.6); F=mix(F,.05+.95*pow(1.-max(-v.y,0.),5.),hole)*(1.-.75*white)*(1.-.8*lip);
       vec3 c=deep*(1.-F*.6)+r*vec3(.80,.90,1.)*F; float sn=max(drift_*(1.-hole)*(1.-white*.7),1.-edge); c=mix(c,lit*vec3(.74,.80,.88)*(.62+.38*n2.r),clamp(sn,0.,1.));
       gl_FragColor=vec4(breathe(c,vWP),smoothstep(rad+2.4,rad+.4,D+n1.r*1.2)); }` } })
    const M = this.m.material as THREE.ShaderMaterial; Object.assign(M.uniforms, air, this.u); M.transparent = true; { const q = this.m as unknown as { getReflectionCamera: (c: THREE.Camera) => THREE.Camera }, get = q.getReflectionCamera.bind(this.m); q.getReflectionCamera = (c) => { const k = get(c); k.layers.set(MIRROR); return k } } this.seen = this.m.onBeforeRender; this.m.rotation.x = -Math.PI / 2; this.m.position.set(LAKE.x, LAKE.y, LAKE.z); this.m.renderOrder = -1; this.m.userData.moves = true; this.g.add(this.m)
    // what flies up when it breaks, and then swims in the hole
    const sh = new THREE.CylinderGeometry(1, 1, 0.16, 6, 1), p = sh.attributes.position, r = seeded(4), k = Array.from({ length: 6 }, () => 0.55 + r() * 0.75); for (let i = 0; i < p.count; i++) { const l = Math.hypot(p.getX(i), p.getZ(i)); if (l < 0.01) continue; const q = k[(Math.round((Math.atan2(p.getZ(i), p.getX(i)) / 6.2832) * 6) + 6) % 6]; p.setX(i, p.getX(i) * q); p.setZ(i, p.getZ(i) * q * 0.8) } const flat = sh.toNonIndexed(); flat.computeVertexNormals()
    const sm = new THREE.MeshStandardMaterial({ color: '#9fb9c6', roughness: 0.22, metalness: 0, transparent: true, opacity: 0.86, map: tex('ice_d') }); sm.map = null; sm.emissive.set('#0d1a22'); this.shards = new THREE.InstancedMesh(flat, sm, 90); this.shards.frustumCulled = false; this.shards.castShadow = true; this.shards.userData.moves = true; const none = new THREE.Matrix4().makeScale(0, 0, 0); for (let i = 0; i < 90; i++) { this.shards.setMatrixAt(i, none); this.s.push({ x: 0, z: 0, r: 0, w: 0, k: 0, t: 99, sink: 0 }) } this.g.add(this.shards)
    // around every thin place the ice has been heaved up in slabs: you see it from far away
    const pm = new THREE.MeshStandardMaterial({ color: '#7fa0b0', roughness: 0.16, emissive: '#16323c', emissiveIntensity: 0.5, transparent: true, opacity: 0.93 }); { const was = pm.onBeforeCompile; pm.onBeforeCompile = (sh, w) => { was.call(pm, sh, w); sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', ' { float f_=1.-abs(dot(normal,normalize(vViewPosition))); outgoingLight+=vec3(.35,.55,.62)*pow(f_,2.)*.45; diffuseColor.a*=.62+.38*f_; }\n#include <opaque_fragment>') } }
    this.spikes = new THREE.InstancedMesh(flat, pm, Ice.N * 26); this.spikes.frustumCulled = false; this.spikes.castShadow = true; this.spikes.userData.moves = true; for (let i = 0; i < Ice.N * 26; i++) { this.spikes.setMatrixAt(i, none); this.rs.push(r()) } this.g.add(this.spikes)
  }
  private seen: THREE.Object3D['onBeforeRender']
  /** The lowest setting shows only the sky in it. */
  mirror(on: boolean) { this.u.mir.value = on ? 1 : 0; this.m.onBeforeRender = on ? this.seen : () => {} }
  /** Pieces of it, thrown up out of a hole. */
  burst(x: number, z: number, r: number, n = 22) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, d = Math.sqrt(Math.random()) * r * 0.85, q = this.s[this.n++ % 90]; q.x = x + Math.sin(a) * d; q.z = z + Math.cos(a) * d; q.r = Math.random() * 6; q.w = 1.5 + Math.random() * 3.5; q.k = (0.25 + Math.random() * 0.6) * Math.min(1.2, r / 2.6); q.t = 0; q.sink = 0 } }
  tick(dt: number, time: number) {
    this.s.forEach((q, i) => { if (q.t > 98) return; q.t += dt; const fly = q.w * q.t * 1.9 - 7 * q.t * q.t, up = fly > 0 ? fly : 0; this.o.position.set(q.x, LAKE.y + 0.02 + up + (up ? 0 : 0.035 * Math.sin(time * 1.3 + i)), q.z); this.o.rotation.order = 'XYZ'; this.o.rotation.set(up ? q.t * q.w * 1.7 : 0.05 * Math.sin(time * 0.9 + i * 2), q.r + (up ? q.t * 2 : 0), up ? q.t * 2.2 : 0.06 * Math.sin(time * 1.1 + i)); this.o.scale.set(q.k, 0.8, q.k); this.o.updateMatrix(); this.shards.setMatrixAt(i, this.o.matrix) }); this.shards.instanceMatrix.needsUpdate = true
    let changed = false; this.thin.forEach((t, i) => { const up = t.z < 0.1 || t.w > 1.5 ? 0 : 1, shake = up && t.w > 0.12 ? t.w : 0, h = (this.was[i] = (this.was[i] ?? 0) + (up - (this.was[i] ?? 0)) * (1 - Math.exp(-(up ? 2.5 : 14) * dt))); if (h < 0.01 && !up && this.was[i + 100] === 0) return; this.was[i + 100] = h < 0.01 ? 0 : 1; changed = true
      for (let k = 0; k < 26; k++) { const j = i * 26 + k, R = (n: number) => this.rs[(j * n + n * 3) % this.rs.length], big = R(3) ** 2.2, group = Math.floor(R(5) * 5), a = group * 1.257 + this.rs[i * 26] * 6 + (R(7) - 0.5) * 0.95, d = t.z * (0.84 + 0.30 * R(11)), s = (0.22 + 0.95 * big) * h * Math.min(1, t.z / 2.4); this.o.position.set(t.x + Math.sin(a) * d, LAKE.y + s * 0.12, t.y + Math.cos(a) * d); this.o.rotation.set((0.55 + 0.75 * R(13)) * (0.35 + 0.65 * h) + shake * 0.10 * Math.sin(time * 40 + k), a + (R(17) - 0.5) * 1.1, (R(19) - 0.5) * 0.7, 'YXZ'); this.o.scale.set(s, 0.7 + 0.8 * big, s * (0.7 + 0.5 * R(23))); if (h < 0.01) this.o.scale.setScalar(0); this.o.updateMatrix(); this.spikes.setMatrixAt(j, this.o.matrix) } }); if (changed) this.spikes.instanceMatrix.needsUpdate = true
  }
}

/** The line: a tendon, a little wet, that glows. */
export class Line {
  mesh: THREE.Mesh; private l = [new V(), new V(), new V(), new V()]
  constructor(w0: number, w1: number) {
    const g = new THREE.CylinderGeometry(1, 1, 1, 6, 40, true); g.translate(0, 0.5, 0); const m = new THREE.MeshStandardMaterial({ color: '#0d1a1c', roughness: 0.25, emissive: '#1fb89a', emissiveIntensity: 0.32 }); this.mesh = new THREE.Mesh(g, m)
    bend(this.mesh, m, { lP: { value: this.l } }, 'uniform vec3 lP[4]; vec3 lAt(float k){ float a=1.-k; return lP[0]*a*a*a+lP[1]*3.*a*a*k+lP[2]*3.*a*k*k+lP[3]*k*k*k; }', ` { float k=position.y; vec3 c_=lAt(k), d_=normalize(lAt(k+.02)-lAt(k-.02)), s_=normalize(cross(d_,vec3(.3,.2,.9))), t_=cross(s_,d_); float w_=mix(${w0.toFixed(3)},${w1.toFixed(3)},k)*(1.+.25*sin(k*90.)); transformed=c_+(s_*position.x+t_*position.z)*w_; objectNormal=normalize(s_*normal.x+t_*normal.z); }`, `|line${w0}`)
  }
  /** From a to b. tight: 0 it hangs, 1 it is pulled straight. */
  set(a: THREE.Vector3, b: THREE.Vector3, tight: number, time: number) { const l = this.l; l[0].copy(a); l[3].copy(b); const sag = (1 - tight) * Math.min(4, 0.25 * a.distanceTo(b)); l[1].lerpVectors(a, b, 0.3); l[2].lerpVectors(a, b, 0.7); l[1].x += Math.sin(time * 1.1) * sag * 0.5; l[2].z += Math.sin(time * 0.8 + 1) * sag * 0.5; l[1].y += sag * 0.5; l[2].y -= sag * 0.2 }
}
/** The head: the one that ate the sun and came to the door. Here it is ten metres high, and it fishes. */
export class Angler {
  g = new THREE.Group(); at = new V(); yaw = 0; pitch = 0; open = 0.3; /** 1 is wide awake, 0 is out */ heat = 1; /** where the line ends */ readonly bait = new V(); /** 0 slack, 1 tight */ tight = 0; /** no bait on the line */ loose = false; static readonly S = 16.5
  /** what its eyes follow */ readonly look = { value: new V() }; private jaw = { value: 0 }; private head: THREE.Mesh; readonly neck: Neck; private line = new Line(0.1, 0.028); private hot = { value: 1 }; light = new THREE.PointLight('#5fffd8', 60, 40, 1.6); readonly bulb = new V()
  constructor(public base: THREE.Vector3) {
    const S = Angler.S, { q, m } = jawed({ sat: 0.45, val: 0.42, tint: '#7f98a4', dirt: 0.75, dirtCol: '#04080a', wear: 0.35, wearCol: '#9fb4bc', frost: 0.1, snow: 0, low: 0, slip: 0.1, normal: 2.5, rim: 1.9, roughMul: 0.55, body: new V(), detail: 'scales', dScale: 7, dN: 0.9, dC: 0.75, regs: [['#ffffff', 0.55, 0], ['#d8d2b8', 0.4, 0], ['#ffffff', 0.35, 0], ['#ffffff', 0.2, 0]] }, this.jaw, '|jaw'); this.head = q; q.scale.setScalar(S); q.rotation.order = 'YXZ'
    { const was = m.onBeforeCompile, k = m.customProgramCacheKey.call(m), hot = this.hot, look = this.look; m.onBeforeCompile = (sh, w) => { was.call(m, sh, w); sh.uniforms.hot = hot; sh.uniforms.eyeL = look; sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float hot; uniform vec3 eyeL;').replace('#include <opaque_fragment>', ' if(ri==3){ float e_=dot(normalize(vGN),normalize(eyeL-vWP)), g_=n3-.5; float iris=smoothstep(.62,.80,e_+g_*.05), pup=smoothstep(.930,.955,e_), rim_=smoothstep(.70,.62,e_); outgoingLight=vec3(.01,.03,.03)+hot*(vec3(.30,1.75,1.25)*iris*(.55+1.3*smoothstep(.93,.72,e_))+vec3(.03,.20,.17)*(1.-iris)); outgoingLight*=1.-.97*pup; } if(ri==1) outgoingLight+=vec3(.012,.115,.09)*hot*(.4+1.4*smoothstep(.75,.25,cav)); if(ri==2) outgoingLight+=vec3(.25,1.5,1.15)*hot*(.75+.25*sin(time*2.3))*(.35+smoothstep(.2,.5,vC.g));\n#include <opaque_fragment>') }; m.customProgramCacheKey = () => k + '|angler' }
    this.neck = new Neck({ r0: 3.1, r1: 2.15, long: 34, rings: 90, round: 24, seed: 41, ruff: 0.55, wild: 0.55, look: { sat: 0.35, val: 0.3, tint: '#7d97a3', dirt: 0.8, dirtCol: '#04080a', wear: 0.35, wearCol: '#93a8b0', frost: 0.08, snow: 0, rim: 1.6, roughMul: 0.45 } })
    this.g.add(q, this.neck.mesh, this.line.mesh, this.light); this.g.traverse((o) => { o.userData.moves = true; o.frustumCulled = false; if ((o as THREE.Mesh).isMesh) o.castShadow = true }); this.at.copy(base)
  }
  /** The end of its teeth, in the world. */
  tip(o = new V()) { return this.head.localToWorld(o.set(0, -0.10, 0.36)) }
  tick(_dt: number, time: number) {
    const S = Angler.S, q = this.head; q.position.copy(this.at); q.rotation.set(this.pitch, this.yaw, 0.04 * Math.sin(time * 0.9)); q.updateMatrixWorld(true); this.jaw.value = 0.62 * (1 - this.open); this.hot.value = this.heat * (0.85 + 0.15 * Math.sin(time * 1.7))
    const back = this.neck.back.set(0, 0, -1).applyEuler(q.rotation), [P0, P1, P2, P3] = this.neck.p; P3.copy(this.at).addScaledVector(back, 0.17 * S).add(A.set(0, 0.02 * S, 0)); P0.copy(this.base); const far = P0.distanceTo(P3); P1.copy(P0).add(A.set(0, far * 0.75 + 2, 0)); P2.copy(P3).addScaledVector(back, far * 0.4).add(A.set(0, far * 0.16, 0)); back.y += 0.4
    q.localToWorld(this.bulb.set(0, 0.185, 0.47)); this.light.position.copy(this.bulb).add(A.set(0, -0.8, 0)); this.light.intensity = 80 * this.heat; this.line.set(this.bulb, this.bait, this.tight, time); this.line.mesh.visible = !this.loose
  }
}
const A = new V()

/** Things that froze here before you: posts, reeds, and what is left of a boat. */
export function shore(wood: THREE.Material, post: THREE.BufferGeometry) {
  const g = new THREE.Group(), r = seeded(77), L: THREE.Matrix4[] = [], o = new THREE.Object3D(); for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { const [x, z] = spot(LAKE.R + 5 - i * 1.5, s * 1.15 - 6.5); o.position.set(x, LAKE.y - 0.5, z); o.rotation.set((r() - 0.5) * 0.16, r() * 6, (r() - 0.5) * 0.16); o.scale.set(0.12, 1.1 + r() * 0.5, 0.12); o.updateMatrix(); L.push(o.matrix.clone()) } g.add(many(post, wood, L)); return g
}
/** One black glass figure: everything of you, and nothing in it. */
export function glass(o: THREE.Object3D) {
  const rim = (k: THREE.Material) => { const was = k.onBeforeCompile, key = k.customProgramCacheKey.call(k); k.onBeforeCompile = (sh, r) => { was.call(k, sh, r); sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', ' { float f_=1.-abs(dot(normal,normalize(vViewPosition))); outgoingLight=outgoingLight*vec3(.35,.5,.55)+vec3(.30,1.,.94)*pow(f_,2.6)*1.5+vec3(.008,.035,.036); }\n#include <opaque_fragment>') }; k.customProgramCacheKey = () => key + '|glass' }
  const done = new Set<THREE.Material>(); o.traverse((q) => { const m = q as THREE.Mesh, k = m.material as THREE.MeshStandardMaterial; if (!m.isMesh || !k?.isMeshStandardMaterial || done.has(k)) return; done.add(k); rim(k); const u = k.userData.u as Record<string, { value: THREE.Vector4 & THREE.Color }> | undefined
    if (u?.oP) { u.oTint.value.set('#5c7682'); u.oP.value.x = 0.1; u.oP.value.y *= 0.16; u.oP.value.z = 0; u.oP.value.w = 0; u.oR.value.x = 0.16; if (u.rimK) (u.rimK as unknown as { value: number }).value = 3.2 } else { k.color.multiplyScalar(0.12); k.roughness = 0.14 } })
}
