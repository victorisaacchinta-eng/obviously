import * as THREE from 'three'
import { air, bake, FOG, model } from './engine.js'
import { own } from './own.js'
import { Scatter, tones } from './scatter.js'

// The firs. One real tree in three shapes. Near: every branch. Middle: a leaf for every branch. Far: a flat picture that turns to you.
let src: { near: THREE.BufferGeometry[]; mid: THREE.BufferGeometry[]; far: THREE.BufferGeometry[]; tree: THREE.MeshStandardMaterial; flat: THREE.MeshStandardMaterial } | null = null
export async function loadTrees() {
  if (src) return; const near: THREE.BufferGeometry[] = [], mid: THREE.BufferGeometry[] = []; let tree!: THREE.MeshStandardMaterial, flat!: THREE.MeshStandardMaterial; const g = (await model('trees')).scene; g.updateMatrixWorld(true)
  g.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; const k = /^t(\d)_(\d)/.exec(o.name); if (k) { (k[2] === '0' ? near : mid)[+k[1]] = bake(m); tree = m.material as THREE.MeshStandardMaterial } else flat = m.material as THREE.MeshStandardMaterial })
  const far = [0, 1, 2].map((i) => { const q = new THREE.PlaneGeometry(0.5977, 1.02), uv = q.attributes.uv; q.translate(0, 0.505, 0); for (let j = 0; j < 4; j++) uv.setXY(j, (i + uv.getX(j)) / 3, 1 - uv.getY(j)); return q }); src = { near, mid, far, tree, flat }
}
const RND = 'float w_=fract(sin(dot(ip_,vec2(12.9,78.2)))*437.5), f_=clamp((uFell*46.-length(ip_-vec2(7.,2.)))/15.-w_*.5,0.,1.); f_=f_*f_*(1.12-.12*cos(f_*14.))*step(.14,w_)*1.52;'
/** you: where the hero stands (world). The branches make way for him and never stand between him and the eye. fell: seconds since the crown of the hill broke, then they go down */
export class Forest {
  g = new THREE.Group(); private s: Scatter[]; private u: { uYou: { value: THREE.Vector3 }; uFell: { value: number } }
  constructor(list: THREE.Matrix4[], r: () => number, you: THREE.Vector3, fell: { value: number }) {
    const { near, mid, far, tree, flat } = src!, u = (this.u = { uYou: { value: you }, uFell: fell }), k = own(tree, { tint: '#76877f', sat: 0.32, val: 0.46, dirt: 0.6, wear: 0, frost: 0.22, snow: 0.6, slip: 0.1, normal: 0.6, rough: 0.92, cut: 0.4, rim: 0.7 }); k.side = THREE.DoubleSide
    const was = k.onBeforeCompile, key = k.customProgramCacheKey.call(k); k.customProgramCacheKey = () => key + '|fir'; k.onBeforeCompile = (sh, q) => { was.call(k, sh, q); Object.assign(sh.uniforms, u); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform vec3 uYou; uniform float uFell; varying float vK;').replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
 { vec2 tr=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xz, a=cameraPosition.xz, ab=uYou.xz-a; float h=clamp(dot(tr-a,ab)/max(dot(ab,ab),.01),-.4,1.15), far=length(tr-a-ab*h), k=smoothstep(2.0,5.0,far); vK=k; if(k<.03) transformed*=0.;
  if(uFell>0.){ transformed*=smoothstep(.2,.9,k); vec2 ip_=instanceMatrix[3].xz; ${RND} float c=cos(f_), s=sin(f_); transformed.yz=vec2(transformed.y*c-transformed.z*s,transformed.y*s+transformed.z*c); } }
#endif`)
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vK;').replace('#include <map_fragment>', 'if(vK<.98&&fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))>vK) discard;\n#include <map_fragment>')
      // a needle has no back: light from behind shines through it a little
      sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight+=diffuseColor.rgb*fSun*pow(max(dot(normalize(vWP-cameraPosition),fDir),0.),3.)*.35;\n#include <opaque_fragment>') }
    const b = new THREE.MeshStandardMaterial({ map: flat.map, normalMap: flat.normalMap, alphaTest: 0.4, roughness: 0.95 }); b.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, air, u)
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uFell; varying vec3 vR,vF,vWP;').replace('#include <project_vertex>', `vec3 w0=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz; vec2 dr=normalize(cameraPosition.xz-w0.xz); vR=vec3(dr.y,0.,-dr.x); vF=vec3(dr.x,0.,dr.y); float sx=length(instanceMatrix[0].xyz), sy=length(instanceMatrix[1].xyz); if(uFell>0.){ vec2 ip_=instanceMatrix[3].xz; ${RND} sy*=max(.06,cos(f_)); }
 vWP=w0+vR*position.x*sx+vec3(0.,position.y*sy,0.); vec4 mvPosition=viewMatrix*vec4(vWP,1.); gl_Position=projectionMatrix*mvPosition;`)
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vR,vF,vWP; ${FOG}`).replace('#include <normal_fragment_maps>', `vec3 m_=texture2D(normalMap,vNormalMapUv).xyz*2.-1.; vec3 wn=normalize(vR*m_.x+vec3(0.,m_.y,0.)+vF*m_.z); normal=normalize((viewMatrix*vec4(wn,0.)).xyz); float lu=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722)); diffuseColor.rgb=mix(vec3(lu),diffuseColor.rgb,.32)*vec3(.19,.215,.215); float sw=smoothstep(.55,.95,m_.y+(texture2D(tNoise,vMapUv*vec2(9.,3.)+vWP.xz*.01).r-.5)*.5); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.34,.39,.46),sw*.6);`)
        .replace('#include <opaque_fragment>', 'outgoingLight+=diffuseColor.rgb*fSun*pow(max(dot(normalize(vWP-cameraPosition),fDir),0.),3.)*.35;\n#include <opaque_fragment>\n gl_FragColor.rgb=breathe(gl_FragColor.rgb,vWP);') }; b.customProgramCacheKey = () => 'firflat'
    const ghost = new THREE.MeshBasicMaterial({ map: tree.map, alphaTest: 0.4, side: THREE.DoubleSide, colorWrite: false, depthWrite: false }), L: THREE.Matrix4[][] = [[], [], []]; list.forEach((q, i) => L[i % 3].push(q)); this.s = L.map((q, i) => new Scatter([{ geo: near[i], mat: k, far: 15 }, { geo: mid[i], mat: k, far: 50 }, { geo: far[i], mat: b, far: 5000 }], q, tones(q.length, r, 0.55, 1.2), 2, { geo: mid[i], mat: ghost, far: 32 })); for (const q of this.s) this.g.add(q.g); this.g.userData.moves = true
  }
  /** x, z: the eye, in the space of the list. detail: 1 on High, less on the lower settings. */
  tick(x: number, z: number, detail = 1) { for (const q of this.s) { q.detail = detail; q.tick(x, z); if (this.u.uFell.value > 0) q.calm() } }
}
