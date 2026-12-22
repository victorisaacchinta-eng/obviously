import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import type { Sound } from './audio'
import type { UI } from './ui'

export const rand = (a: number, b: number) => a + Math.random() * (b - a)
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
export const damp = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-k * dt))

// ---------- models ----------
const lib = new Map<string, THREE.BufferGeometry>()
const FILES = ['enosh', 'gate', 'bay', 'column', 'hands', 'dormis', 'aurex', 'war', 'irath']

export async function loadModels(progress: (p: number) => void) {
  const loader = new GLTFLoader()
  let done = 0
  await Promise.all(FILES.map(async (f) => {
    const g = await loader.loadAsync(`/models/${f}.glb`)
    g.scene.updateMatrixWorld(true)
    g.scene.traverse((o) => {
      const m = o as THREE.Mesh
      if (m.isMesh) { const geo = m.geometry.clone(); geo.applyMatrix4(m.matrixWorld); lib.set(m.name.replace(/_\d+$/, ''), geo) }
    })
    progress(++done / FILES.length)
  }))
}
export const geo = (name: string) => {
  const g = lib.get(name)
  if (!g) throw new Error(`missing model: ${name} (have ${[...lib.keys()].join(', ')})`)
  return g
}
export const rimColor = { value: new THREE.Color(0x8899aa) }
export function stoneMat(color: number, extra: THREE.MeshStandardMaterialParameters = {}, grain = 1) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 1, metalness: 0, flatShading: true, side: THREE.DoubleSide, ...extra })
  const g = { value: grain }
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uRim = rimColor; sh.uniforms.uGrain = g
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = (modelMatrix * vec4(position, 1.)).xyz - modelMatrix[3].xyz;')
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vObj; uniform vec3 uRim; uniform float uGrain;
      float sh3(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
      float sn(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(mix(sh3(i),sh3(i+vec3(1,0,0)),f.x),mix(sh3(i+vec3(0,1,0)),sh3(i+vec3(1,1,0)),f.x),f.y),mix(mix(sh3(i+vec3(0,0,1)),sh3(i+vec3(1,0,1)),f.x),mix(sh3(i+vec3(0,1,1)),sh3(i+vec3(1,1,1)),f.x),f.y),f.z); }
      float sfbm(vec3 p){ return sn(p)*.52+sn(p*2.7)*.28+sn(p*6.9)*.2; }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float sf = sfbm(vObj * vec3(1.1, .62, 1.1)); float course = smoothstep(.06, .0, abs(fract(vObj.y * .55 + .02 * sin(vObj.x * 3.)) - .5) - .46 + .0);
        diffuseColor.rgb *= mix(1., .5 + sf * 1.05, uGrain);
        diffuseColor.rgb *= 1. - .35 * uGrain * smoothstep(.62, .8, sn(vObj * vec3(2.6, .5, 2.6)));`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        vec3 np = vObj * 3.1; float e = .12; float n0 = sfbm(np);
        vec3 grad = vec3(sfbm(np + vec3(e,0,0)) - n0, sfbm(np + vec3(0,e,0)) - n0, sfbm(np + vec3(0,0,e)) - n0) / e;
        normal = normalize(normal - (viewMatrix * vec4(grad, 0.)).xyz * .42 * uGrain);`)
      .replace('#include <opaque_fragment>', `float rim = pow(1. - abs(dot(normalize(normal), normalize(vViewPosition))), 3.2);
        outgoingLight += uRim * rim * .34 * (.4 + .6 * smoothstep(-.3, .8, (viewMatrix * vec4(0., 1., 0., 0.)).y * normal.y));
        #include <opaque_fragment>`)
  }
  return m
}

export function place(parent: THREE.Object3D, name: string, mat: THREE.Material, x: number, y: number, z: number, s = 1, ry = 0) {
  const m = new THREE.Mesh(geo(name), mat)
  m.position.set(x, y, z); m.scale.setScalar(s); m.rotation.y = ry
  parent.add(m)
  return m
}

// ---------- glow sprites ----------
const glowTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 128
  const g = c.getContext('2d')!, r = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.18, 'rgba(255,255,255,.55)'); r.addColorStop(0.5, 'rgba(255,255,255,.12)'); r.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = r; g.fillRect(0, 0, 128, 128)
  return new THREE.CanvasTexture(c)
})()
export function glow(color: number, size: number, opacity = 1) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, opacity, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }))
  s.scale.setScalar(size)
  return s
}

// ---------- Enosh, and everyone shaped like him ----------
export interface FigureLook { cloak: number; bronze: number; flame: number | null; eyes?: number; blade?: boolean; lamp?: boolean }
export class Figure {
  root = new THREE.Group()
  private body = new THREE.Group()
  private legL: THREE.Group; private legR: THREE.Group; armL: THREE.Group; armR: THREE.Group
  private head = new THREE.Group()
  flame?: THREE.Sprite; light?: THREE.PointLight
  mats: THREE.MeshStandardMaterial[] = []
  face = 1; private phase = Math.random() * 6; private swing = 0; guard = 0; lean = 0; kneel = 0
  private turn = 0

  constructor(look: FigureLook) {
    const cloth = stoneMat(look.cloak, { flatShading: false, transparent: true }, 0.55), bronze = stoneMat(look.bronze, { metalness: 0.55, roughness: 0.5, transparent: true })
    const dark = stoneMat(0x030304, { transparent: true }); this.mats = [cloth, bronze, dark]
    const part = (name: string, mat: THREE.Material) => new THREE.Mesh(geo(name), mat)
    const pivot = (m: THREE.Mesh, x: number, y: number, z: number) => { const g = new THREE.Group(); g.position.set(x, y, z); m.position.set(-x, -y, -z); g.add(m); return g }
    this.body.add(part('cloak', cloth), part('mantle', cloth))
    this.head.position.set(0, 1.4, 0)
    for (const n of ['hood', 'face']) { const m = part(n, n === 'hood' ? cloth : dark); m.position.set(0, -1.4, 0); this.head.add(m) }
    if (look.eyes !== undefined) for (const z of [-0.045, 0.045]) { const e = glow(look.eyes, 0.16); e.position.set(0.27, 0.17, z); this.head.add(e) }
    this.legL = pivot(part('legL', dark), 0, 0.55, 0.1); this.legR = pivot(part('legR', dark), 0, 0.55, -0.1)
    this.armL = pivot(part('armL', cloth), 0.04, 1.28, 0.27); this.armR = pivot(part('armR', cloth), 0.02, 1.26, -0.27)
    this.body.add(this.head, this.armL, this.armR)
    if (look.lamp !== false) {
      const lamp = part('lamp', bronze); lamp.position.set(0.28, -0.88, 0.02); this.armL.add(lamp)
      if (look.flame !== null) {
        this.flame = glow(look.flame, 1.5); this.flame.position.set(0.28, -0.72, 0.05); this.armL.add(this.flame)
        this.light = new THREE.PointLight(look.flame, 16, 15, 1.7); this.light.position.set(0.5, -0.5, 0.7); this.armL.add(this.light)
      }
    }
    if (look.blade !== false) { const b = part('blade', bronze); b.position.set(0.16, -0.5, 0); b.rotation.z = 2.35; this.armR.add(b) }
    this.root.add(this.body, this.legL, this.legR)
  }
  strike() { this.swing = 1 }
  opacity(v: number) { for (const m of this.mats) m.opacity = v; this.root.visible = v > 0.01 }
  animate(dt: number, speed: number, grounded = true) {
    this.phase += dt * (2.2 + Math.abs(speed) * 1.75)
    const w = clamp(Math.abs(speed) / 5, 0, 1), s = Math.sin(this.phase)
    this.turn = damp(this.turn, this.face > 0 ? 0 : Math.PI, 12, dt)
    this.root.rotation.y = this.turn
    this.legL.rotation.z = grounded ? s * 0.62 * w : 0.5; this.legR.rotation.z = grounded ? -s * 0.62 * w : -0.35
    this.kneel = clamp(this.kneel, 0, 1)
    this.body.position.y = Math.abs(Math.cos(this.phase)) * 0.05 * w + Math.sin(this.phase * 0.5) * 0.012 - this.kneel * 0.42
    this.legL.position.y = this.legR.position.y = 0.55 - this.kneel * 0.3
    this.body.rotation.z = damp(this.body.rotation.z, -0.1 * w - this.lean - this.kneel * 0.32, 8, dt)
    this.head.rotation.z = -this.kneel * 0.35 + Math.sin(this.phase * 0.33) * 0.02
    this.armL.rotation.z = 0.12 * s * w + this.guard * 0.75 - this.kneel * 0.2
    this.swing = Math.max(0, this.swing - dt * 3.4)
    const k = this.swing > 0 ? Math.sin((1 - this.swing) * Math.PI) : 0
    this.armR.rotation.z = -0.14 * s * w + (this.swing > 0 ? 2.5 * this.swing - 1.1 * k : 0) + this.guard * 1.7
    if (this.flame && this.light) { const f = 1 + Math.sin(performance.now() * 0.013) * 0.06 + Math.sin(performance.now() * 0.031) * 0.05; this.flame.scale.setScalar(1.5 * f) }
  }
}

// ---------- particles ----------
export class Motes {
  points: THREE.Points; private v: Float32Array
  constructor(private n: number, color: number, size: number, private vel: [number, number, number], private spread: [number, number, number], additive = true) {
    const p = new Float32Array(n * 3); this.v = new Float32Array(n)
    for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) p[i * 3 + k] = rand(-0.5, 0.5) * spread[k]; this.v[i] = rand(0.5, 1.4) }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3))
    this.points = new THREE.Points(g, new THREE.PointsMaterial({ map: glowTex, color, size, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, opacity: 0.85 }))
    this.points.frustumCulled = false
  }
  update(dt: number, cx: number, t: number) {
    const a = this.points.geometry.attributes.position as THREE.BufferAttribute, p = a.array as Float32Array
    this.points.position.x = cx
    const shift = cx - ((this.points.userData.x as number) ?? cx); this.points.userData.x = cx
    for (let i = 0; i < this.n; i++) {
      const v = this.v[i]
      p[i * 3] += (this.vel[0] * v + Math.sin(t + i) * 0.3) * dt - shift; p[i * 3 + 1] += this.vel[1] * v * dt; p[i * 3 + 2] += this.vel[2] * v * dt
      for (let k = 0; k < 3; k++) { const h = this.spread[k] / 2; if (p[i * 3 + k] > h) p[i * 3 + k] -= h * 2; else if (p[i * 3 + k] < -h) p[i * 3 + k] += h * 2 }
    }
    a.needsUpdate = true
  }
}

/** Short lived chunks: stone chips, coins, sparks. */
export class Shards {
  private items: { m: THREE.Mesh; v: THREE.Vector3; r: THREE.Vector3; life: number }[] = []
  private g = new THREE.TetrahedronGeometry(0.16)
  constructor(private scene: THREE.Object3D) {}
  burst(x: number, y: number, z: number, n: number, color: number, power = 4, emissive = false) {
    const mat = stoneMat(color, emissive ? { emissive: color, emissiveIntensity: 1.6 } : {})
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(this.g, mat); m.position.set(x + rand(-0.5, 0.5), y + rand(-0.8, 0.8), z + rand(-0.2, 0.5)); m.scale.setScalar(rand(0.4, 1.7))
      this.scene.add(m)
      this.items.push({ m, v: new THREE.Vector3(rand(-1, 1) * power, rand(0.2, 1.3) * power, rand(-0.4, 0.9) * power), r: new THREE.Vector3(rand(-9, 9), rand(-9, 9), 0), life: rand(0.7, 1.5) })
    }
  }
  update(dt: number) {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const s = this.items[i]; s.life -= dt; s.v.y -= 14 * dt; s.m.position.addScaledVector(s.v, dt); s.m.rotation.x += s.r.x * dt; s.m.rotation.y += s.r.y * dt
      if (s.m.position.y < 0.05 && s.v.y < 0) { s.v.y *= -0.3; s.v.x *= 0.6 }
      if (s.life < 0.3) s.m.scale.multiplyScalar(0.9)
      if (s.life <= 0) { this.scene.remove(s.m); this.items.splice(i, 1) }
    }
  }
}

// ---------- sky ----------
export interface SkyLook { top: number; mid: number; low: number; sun: number; sunX: number; sunY: number; sunSize: number; sunPower: number }
export class Sky {
  mesh: THREE.Mesh
  u = {
    top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, low: { value: new THREE.Color() }, sun: { value: new THREE.Color() },
    sunPos: { value: new THREE.Vector2(0.5, 0.35) }, size: { value: 0.05 }, power: { value: 1 }, time: { value: 0 }, aspect: { value: 1.8 },
  }
  constructor(l: SkyLook) {
    this.set(l)
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      uniforms: this.u, depthWrite: false, depthTest: false, fog: false,
      vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,1.,1.); }',
      fragmentShader: `varying vec2 v; uniform vec3 top,mid,low,sun; uniform vec2 sunPos; uniform float size,power,time,aspect;
        float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
        float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
        float f(vec2 p){return n(p)*.5+n(p*2.1)*.27+n(p*4.3)*.15+n(p*8.7)*.08;}
        void main(){ vec2 p=v; float y=p.y;
          vec3 c=mix(low,mid,smoothstep(.12,.52,y)); c=mix(c,top,smoothstep(.45,1.,y));
          float cl=f(vec2(p.x*3.2*aspect*.6+time*.006,p.y*7.+time*.002)); float band=smoothstep(.42,.75,cl);
          c=mix(c,mix(mid,top,.55)*.82,band*.5*smoothstep(.2,.6,y));
          vec2 d=(p-sunPos)*vec2(aspect,1.); float r=length(d);
          c+=sun*power*(exp(-r*r*26.)*.55+exp(-r*3.6)*.34); c+=sun*power*band*exp(-r*4.)*.25;
          if(size>.001) c=mix(c,sun*1.25+.08,(1.-smoothstep(size*.93,size,r))*min(1.,power));
          c+=(h(v*917.+fract(time))-.5)*.022; gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
        }`,
    }))
    this.mesh.frustumCulled = false; this.mesh.renderOrder = -1000
  }
  set(l: SkyLook) { this.u.top.value.set(l.top); this.u.mid.value.set(l.mid); this.u.low.value.set(l.low); this.u.sun.value.set(l.sun); this.u.sunPos.value.set(l.sunX, l.sunY); this.u.size.value = l.sunSize; this.u.power.value = l.sunPower }
}

// ---------- input ----------
export type Action = 'left' | 'right' | 'jump' | 'strike' | 'hold' | 'later'
const KEYS: Record<string, Action> = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'jump', KeyW: 'jump', Space: 'jump',
  KeyJ: 'strike', KeyX: 'strike', KeyS: 'hold', ArrowDown: 'hold', KeyL: 'later', KeyE: 'later',
}
export class Input {
  down = new Set<Action>(); private hit = new Set<Action>(); enabled = true
  constructor() {
    addEventListener('keydown', (e) => {
      if ((e.target as HTMLElement).tagName === 'TEXTAREA' || (e.target as HTMLElement).tagName === 'INPUT') return
      const a = KEYS[e.code]; if (!a) return
      if ((e.target as HTMLElement).tagName !== 'BUTTON') e.preventDefault()
      if (!e.repeat) this.press(a)
    })
    addEventListener('keyup', (e) => { const a = KEYS[e.code]; if (a) this.down.delete(a) })
    addEventListener('blur', () => this.down.clear())
    document.querySelectorAll<HTMLElement>('[data-act]').forEach((b) => {
      const a = b.dataset.act as Action
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.setPointerCapture(e.pointerId); this.press(a) })
      for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(ev, () => this.down.delete(a))
      b.addEventListener('contextmenu', (e) => e.preventDefault())
    })
    document.getElementById('stage')!.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') this.press('strike', true) })
  }
  press(a: Action, tap = false) { if (!this.enabled) return; if (!tap) this.down.add(a); this.hit.add(a) }
  held(a: Action) { return this.enabled && this.down.has(a) }
  tapped(a: Action) { return this.enabled && this.hit.has(a) }
  flush() { this.hit.clear() }
}

// ---------- player ----------
export class Player {
  fig = new Figure({ cloak: 0x34343c, bronze: 0x8c6a3f, flame: 0xffb25b })
  x = 0; y = 0; vx = 0; vy = 0; grounded = true; speed = 5.4; jump = 8.4; cool = 0; hurt = 0; stride = 0; locked = false
  get holding() { return this.fig.guard > 0.5 }
  /** floor returns the ground height at x, or -Infinity over a gap. block keeps x legal. */
  update(dt: number, g: Game, floor: (x: number) => number, block: (from: number, to: number) => number) {
    const i = g.input, hold = !this.locked && i.held('hold') && this.grounded
    let want = this.locked ? 0 : (i.held('right') ? 1 : 0) - (i.held('left') ? 1 : 0)
    if (hold) want = 0
    if (want) this.fig.face = want
    this.vx = damp(this.vx, want * this.speed, this.grounded ? 11 : 4, dt)
    this.fig.guard = damp(this.fig.guard, hold ? 1 : 0, 16, dt)
    if (!this.locked && i.tapped('jump') && this.grounded && !hold) { this.vy = this.jump; this.grounded = false; g.sound.play('jump') }
    this.vy -= 22 * dt
    this.x = block(this.x, this.x + this.vx * dt); this.y += this.vy * dt
    const f = floor(this.x)
    if (this.y <= f && this.vy <= 0 && this.y > f - 0.9) { this.y = f; this.vy = 0; this.grounded = true } else if (this.y > f + 0.02) this.grounded = false
    this.cool -= dt; this.hurt = Math.max(0, this.hurt - dt)
    this.stride += Math.abs(this.vx) * dt; if (this.grounded && this.stride > 1.7) { this.stride = 0; g.sound.play('step') }
    this.fig.root.position.set(this.x, this.y, 0); this.fig.animate(dt, this.vx, this.grounded)
  }
  tryStrike(g: Game) {
    if (this.locked || this.cool > 0 || this.holding || !g.input.tapped('strike')) return false
    this.cool = 0.36; this.fig.strike(); g.sound.play('swing'); return true
  }
}

// ---------- shared context and stage ----------
export interface Game {
  renderer: THREE.WebGLRenderer; cam: THREE.PerspectiveCamera; input: Input; sound: Sound; ui: UI
  shake: number; time: number; calm: boolean
}
export interface StageLook { sky: SkyLook; fog: number; density: number; key: number; keyPower: number; fill: number; fillPower: number; ground: number }

export abstract class Stage {
  scene = new THREE.Scene(); sky: Sky; player = new Player(); shards = new Shards(this.scene); t = 0; done = false
  keyLight: THREE.DirectionalLight; fill: THREE.HemisphereLight; motes: Motes[] = []
  camX = 0; camY = 5.1; dist = 23; minX = 0.5; maxX = 1e9
  constructor(protected g: Game, protected look: StageLook) {
    this.sky = new Sky(look.sky); this.scene.add(this.sky.mesh)
    this.scene.fog = new THREE.FogExp2(look.fog, look.density); rimColor.value.set(look.sky.low).multiplyScalar(0.8)
    this.keyLight = new THREE.DirectionalLight(look.key, look.keyPower); this.fill = new THREE.HemisphereLight(look.fill, look.ground, look.fillPower)
    this.scene.add(this.keyLight, this.keyLight.target, this.fill, this.player.fig.root)
  }
  /** Banks of low mist between the layers. They give the distance its depth. */
  mist(color: number, from: number, to: number, layers: [number, number, number, number][]) {
    for (const [z, y, size, op] of layers) for (let x = from; x < to; x += size * 0.42) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, opacity: op * rand(0.6, 1), transparent: true, depthWrite: false, fog: false }))
      s.position.set(x + rand(-3, 3), y + rand(-1, 1), z); s.scale.set(size * rand(0.9, 1.5), size * rand(0.28, 0.45), 1); this.scene.add(s)
    }
  }
  /** Slanted light from high windows. */
  rays(color: number, xs: number[], z: number, op = 0.1) {
    const g = new THREE.PlaneGeometry(1, 1, 1, 1), uv = g.attributes.position; uv.setX(0, -0.28); uv.setX(1, 0.28)
    const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { c: { value: new THREE.Color(color) }, o: { value: op } },
      vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'varying vec2 v; uniform vec3 c; uniform float o; void main(){ float a=smoothstep(0.,.3,v.x)*smoothstep(1.,.7,v.x)*smoothstep(0.,.35,v.y)*smoothstep(1.,.8,v.y); gl_FragColor=vec4(c,a*o); }' })
    for (const x of xs) { const m = new THREE.Mesh(g, mat); m.scale.set(rand(5, 9), 26, 1); m.position.set(x, 9.5, z); m.rotation.z = -0.38; this.scene.add(m) }
  }
  addMotes(m: Motes) { this.motes.push(m); this.scene.add(m.points); return m }
  floor(_x: number): number { return 0 }
  block(_from: number, to: number): number { return clamp(to, this.minX, this.maxX) }
  abstract tick(dt: number): void
  update(dt: number) {
    this.t += dt
    this.player.update(dt, this.g, (x) => this.floor(x), (a, b) => this.block(a, b))
    this.tick(dt); this.shards.update(dt)
    const p = this.player, c = this.g.cam, wide = c.aspect < 1 ? 1.45 : 1
    this.camX = damp(this.camX, p.x + p.fig.face * 1.6 + 1.2, 2.4, dt)
    const s = this.g.calm ? 0 : this.g.shake
    c.position.set(this.camX + rand(-s, s), this.camY + 0.5 + Math.max(0, p.y) * 0.25 + rand(-s, s), this.dist * wide); c.lookAt(this.camX, this.camY + Math.max(0, p.y) * 0.2, 0)
    this.g.shake = Math.max(0, this.g.shake - dt * 0.9)
    this.keyLight.position.set(this.camX + 9, 17, -22); this.keyLight.target.position.set(this.camX, 0, 0)
    for (const m of this.motes) m.update(dt, this.camX, this.t)
    this.sky.u.time.value = this.t; this.sky.u.aspect.value = c.aspect
  }
  render() { this.g.renderer.render(this.scene, this.g.cam) }
  dispose() { this.scene.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && ![...lib.values()].includes(m.geometry)) m.geometry.dispose() }) }

  /** A dark walkable path with a broken front edge. */
  path(from: number, to: number, color: number, depth = 9) {
    const n = Math.ceil((to - from) / 0.7), v: number[] = [], idx: number[] = []
    const rows = [[-depth, -0.25], [-1.6, 0], [1.5, 0], [2.3, -0.35], [3.0, -1.6], [3.4, -8]]
    for (let i = 0; i <= n; i++) rows.forEach(([z, y], r) => { const j = r === 1 || r === 2 ? 0.05 : 0.45; v.push(from + ((to - from) * i) / n, y + (r === 0 ? rand(0, 0.6) : rand(-j, 0)), z + rand(-j, j)) })
    const w = rows.length
    for (let i = 0; i < n; i++) for (let r = 0; r < w - 1; r++) { const a = i * w + r; idx.push(a, a + 1, a + w, a + 1, a + w + 1, a + w) }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(idx); g.computeVertexNormals()
    const m = new THREE.Mesh(g, stoneMat(color)); this.scene.add(m); return m
  }
}

// ---------- carved text ----------
export function carved(text: string, w: number, h: number, color = '#e8eef3', size = 46) {
  const c = document.createElement('canvas'), k = 128; c.width = Math.round(w * k); c.height = Math.round(h * k)
  const g = c.getContext('2d')!; g.textAlign = 'center'; g.textBaseline = 'middle'
  const words = text.split(' '), lines: string[] = []; let fs = size
  for (; fs > 18; fs -= 3) {
    g.font = `600 ${fs}px Cormorant, Georgia, serif`; lines.length = 0; let l = ''
    for (const wd of words) { const t = l ? `${l} ${wd}` : wd; if (g.measureText(t).width > c.width * 0.86 && l) { lines.push(l); l = wd } else l = t }
    lines.push(l)
    if (lines.length * fs * 1.08 < c.height * 0.94 && lines.every((s) => g.measureText(s).width < c.width * 0.92)) break
  }
  lines.forEach((s, i) => { const y = c.height / 2 + (i - (lines.length - 1) / 2) * fs * 1.08; g.fillStyle = 'rgba(0,0,0,.75)'; g.fillText(s, c.width / 2 + 2, y + 3); g.fillStyle = color; g.fillText(s, c.width / 2, y) })
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, fog: false, depthWrite: false }))
}
