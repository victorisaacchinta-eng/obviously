import * as THREE from 'three'
import { air, bake, damp, FOG, model } from './engine.js'
import { own } from './own.js'

/** Where the light of the open eye comes from, and how strong it is. The snow round it uses this too. */
export const EYELIGHT = { eyeC: { value: new THREE.Vector3(0, -900, 0) }, eyeK: { value: 0 } }
export const eyelit = 'uniform vec3 eyeC; uniform float eyeK; vec3 fromEye(vec3 p,vec3 n){ vec3 l=eyeC-p; float d=length(l); return vec3(1.,.50,.13)*eyeK*max(dot(n,l/d)*.8+.2,0.)/(1.+d*d*.0042); }'
let src: Record<string, THREE.Mesh> | null = null
export async function loadEye() { if (src) return; const o: Record<string, THREE.Mesh> = {}; (await model('eye')).scene.traverse((m) => { if ((m as THREE.Mesh).isMesh) o[m.name] = m as THREE.Mesh }); src = o }

/** The eye of the first head. A brow and scales that push up through the snow, two lids, and a wet ball under them. */
export class Eye {
  g = new THREE.Group(); /** how far it is open, 0 to 1 */ lid = 0; look = new THREE.Vector2(); /** 0: deep under the snow. 1: the brow stands out */ wake = 0; private rise = 0; private body = new THREE.Group(); private ball: THREE.ShaderMaterial; private shut = { value: 1 }; private c = new THREE.Vector3()
  constructor() {
    const { skin, lids, ball } = src!, light = (m: THREE.MeshStandardMaterial, key: string) => { const was = m.onBeforeCompile, k0 = m.customProgramCacheKey.call(m); m.onBeforeCompile = (sh, r) => { was.call(m, sh, r); Object.assign(sh.uniforms, EYELIGHT, { shut: this.shut }); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${eyelit}`).replace('#include <opaque_fragment>', 'outgoingLight+=diffuseColor.rgb*fromEye(vWP,wn)*(.25+.75*cav);\n#include <opaque_fragment>'); if (key === 'lids') sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 _shut,_shutn; uniform float shut;').replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n objectNormal=normalize(mix(normal,_shutn,shut));').replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed=mix(position,_shut,shut); transformed.z+=3.4*shut*(1.-shut);') }; m.customProgramCacheKey = () => `${k0}|eye|${key}`; return m }
    const look = { tint: '#a9aca0', sat: 0.55, val: 0.95, dirt: 0.8, dirtCol: '#0d0b09', wear: 0.25, wearCol: '#8f8a7c', frost: 0.35, normal: 1.7, rough: 0.72, rim: 1.4, regs: [['#ffffff', 1, 0], ['#a8584a', 0.42, 0]] as [string, number, number][] }, map = skin.material as THREE.MeshStandardMaterial
    const a = new THREE.Mesh(bake(skin), light(own(map, { ...look, snow: 1 }), 'skin')), b = new THREE.Mesh(bake(lids), light(own(map, { ...look, snow: 0, frost: 0.1 }), 'lids'))
    this.ball = new THREE.ShaderMaterial({ uniforms: { ...air, open: { value: 0 }, look: { value: this.look }, k: { value: 1 } }, vertexShader: 'varying vec3 q,vWP,vN,vL; void main(){ q=position; vec4 p=modelMatrix*vec4(position,1.); vWP=p.xyz; vN=normalize(mat3(modelMatrix)*normal); vL=(cameraPosition-vWP)*mat3(modelMatrix); gl_Position=projectionMatrix*viewMatrix*p; }',
      fragmentShader: `varying vec3 q,vWP,vN,vL; uniform float open,k; uniform vec2 look; ${FOG}
 void main(){ vec3 N=normalize(vN), V=normalize(cameraPosition-vWP), vl=normalize(vL); float x=clamp(abs(q.x)/20.,0.,1.), top=9.6*(1.-pow(x,1.9)), low=-6.8*(1.-pow(x,2.4)), m0=-2.6*(1.-x*x), lid=mix(m0,top,clamp(open,0.,1.));
  // the iris lies deeper than the wet front of the eye
  vec2 e=q.xy-look*vec2(6.,2.5)-vec2(1.,.3); e-=vl.xy/max(vl.z,.3)*1.5; float r=length(e)/9.3, a=atan(e.y,e.x); vec4 n1=texture2D(tNoise,vec2(a*1.27,r*.22)), n2=texture2D(tNoise,vec2(a*3.2+.3,r*.55)); float fib=n1.r*.6+n2.g*.55, bump=texture2D(tNoise,q.xy*.045).b;
  vec3 iris=mix(vec3(1.25,.62,.10),vec3(.62,.13,.015),smoothstep(.25,1.02,r+(fib-.5)*.35)); iris=mix(iris,vec3(1.5,1.02,.32),smoothstep(.52,.30,r+(n2.r-.5)*.3)*.75); iris*=.35+1.15*fib*fib+.35*bump; iris*=1.-.85*smoothstep(.80,1.0,r);
  float vein=smoothstep(.07,.0,abs(texture2D(tNoise,q.xy*vec2(.035,.09)+vec2(0.,bump*.09)).g-.5)); vec3 white=mix(vec3(.17,.085,.035),vec3(.055,.02,.012),smoothstep(1.,1.7,r))*(.6+.8*bump); white=mix(white,vec3(.20,.02,.01),vein*.7);
  vec3 c=mix(iris,white,smoothstep(.97,1.05,r));
  float w=1.15+.5*sin(time*.7), s=abs(e.x+(n1.b-.5)*.5)/(w*sqrt(max(0.,1.-pow(e.y/8.3,2.)))+.02); float pup=smoothstep(1.12,.80,s)*step(abs(e.y),8.3); c*=1.-pup*.985;
  // the lids keep the light away, most of it from above
  float sh=smoothstep(-.2,5.2,lid-q.y)*smoothstep(-.4,2.4,q.y-low)*smoothstep(1.02,.70,x); c*=mix(.10,1.,sh);
  vec3 lit=c*(fCol*1.5+vec3(.75,.62,.5)*k);
  // wet: the sky in it, a line where the ground begins, and the lamp of the house
  vec3 R=reflect(-V,N); float up=R.y+(bump-.5)*.10; lit+=(fCol*.55+fSun*.10)*smoothstep(.02,.45,up)*(.10+.9*pow(1.-max(dot(N,V),0.),2.))*smoothstep(-.4,2.2,lid-q.y);
  vec2 g=(q.xy-vec2(-4.2,3.3)*vec2(1.,open))/vec2(1.5,.95); lit+=vec3(1.5,1.15,.75)*exp(-dot(g,g)*1.6)*sh*.85; g=(q.xy-vec2(4.6,-2.6))/vec2(.5,.35); lit+=vec3(.9,.7,.5)*exp(-dot(g,g))*sh*.5; lit+=vec3(.55,.42,.32)*smoothstep(.75,.15,q.y-low)*smoothstep(-.2,.1,q.y-low)*(1.-x)*.6;
  gl_FragColor=vec4(breathe(lit,vWP),1.); }` })
    const c = new THREE.Mesh(bake(ball), this.ball); for (const m of [a, b, c]) { m.userData.moves = true; m.castShadow = m !== c; m.receiveShadow = true; m.frustumCulled = false; this.body.add(m) } this.g.add(this.body); this.g.userData.moves = true
  }
  tick(dt: number) {
    this.rise = damp(this.rise, this.wake, 0.8, dt); this.g.visible = this.rise > 0.012; this.body.position.z = -11 * (1 - this.rise); const o = Math.min(1.12, this.lid); this.shut.value = Math.max(0, 1 - o); this.ball.uniforms.open.value = o
    if (this.g.visible) { this.g.updateWorldMatrix(true, false); EYELIGHT.eyeC.value.copy(this.c.set(0, 0, 21).applyMatrix4(this.g.matrixWorld)) } EYELIGHT.eyeK.value = this.g.visible ? 3.2 * Math.min(1, o) * this.rise : 0
  }
}
