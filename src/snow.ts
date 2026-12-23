import * as THREE from 'three'
import { air, FOG, tex } from './engine.js'
import { DOOR, roomLights } from './own.js'
import { EYELIGHT, eyelit } from './eye.js'

/** How much a low sun shines through the snow. The evening sets it, the night lowers it. */
export const GLOW = { value: 0.9 }
/** Warm places under the snow: x, y, z and how bright. */
export const WARM = { value: Array.from({ length: 6 }, () => new THREE.Vector4()) }
/** Deep snow, for everything it lies on. Three sizes at once: wide shades where the wind packed it, ridges as long as a man, and grains that catch the light.
 *  rock: how much stone shows where it is too steep for snow. thin: how far away the air is allowed to hide it. */
export function snowfield(o: { rock?: number; thin?: number } = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.88 }), k = { sRock: { value: o.rock ?? 0 }, sThin: { value: o.thin ?? 1 }, sGlow: GLOW }; m.userData.u = k
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, air, EYELIGHT, k, { warm_: WARM, sD: { value: tex('snow_02_d', true) }, sN: { value: tex('snow_02_n') }, fD: { value: tex('snow_field_aerial_d', true) }, fN: { value: tex('snow_field_aerial_n') }, rD: { value: tex('worn_rock_natural_01_d', true) }, rN: { value: tex('worn_rock_natural_01_n') } })
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vGN;').replace('#include <fog_vertex>', 'vWP=(modelMatrix*vec4(transformed,1.)).xyz; vGN=normalize(mat3(modelMatrix)*objectNormal);')
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vWP; varying vec3 vGN; uniform sampler2D sD,sN,fD,fN,rD,rN; uniform float sRock,sThin,sGlow; uniform vec4 warm_[6]; ${FOG} ${DOOR} ${eyelit}
float h13(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
const mat2 T1=mat2(.8,.6,-.6,.8), T2=mat2(.28,-.96,.96,.28);`)
      .replace('#include <normal_fragment_maps>', `vec3 gn=normalize(vGN); float L=length(vWP-cameraPosition), nr=smoothstep(30.,5.,L), md=smoothstep(170.,30.,L); vec2 w=vWP.xz; float big=texture2D(tNoise,w*.0045).r, mid=texture2D(tNoise,w*.021+3.7).g;
 // the same picture twice, turned, and mixed by a slow noise: no tile shows
 float mx=smoothstep(.35,.65,texture2D(tNoise,w*.031).b); vec2 u1=w*.33, u2=T1*w*.24+.37;
 vec2 a=(mix(texture2D(sN,u1).xy,texture2D(sN,u2).xy,mx)*2.-1.)*(.25+.65*nr)*md+(texture2D(sN,T2*w*1.15).xy*2.-1.)*.35*nr+(texture2D(fN,w*.041).xy*2.-1.)*.6+(texture2D(fN,T1*w*.0137).xy*2.-1.)*.45;
 // ridges the wind made, long and low
 float e1=texture2D(tNoise,vec2(w.x*.020+w.y*.006,w.y*.085-w.x*.02)).r, e2=texture2D(tNoise,vec2(w.x*.020+w.y*.006,w.y*.085-w.x*.02)+vec2(0.,.035)).r; float rg=smoothstep(.42,.72,texture2D(tNoise,w*.0093+.21).g); a+=vec2(.45,1.)*(e2-e1)*2.3*rg*(.42+.58*nr);
 vec3 wn=normalize(gn+vec3(a.x,0.,-a.y)*.72);
 vec3 c1=mix(texture2D(sD,u1).rgb,texture2D(sD,u2).rgb,mx), c2=texture2D(fD,w*.041).rgb; diffuseColor.rgb=mix(c1,vec3(.80),1.-md)*mix(vec3(1.),c2*1.35,.6)*vec3(.84,.92,1.05)*(.74+big*.34+mid*.16); roughnessFactor=.86;
 if(sRock>0.){ float n=texture2D(tNoise,vWP.xy*.05+vWP.zz*.03).r, st=sRock*smoothstep(.80,.60,gn.y+(n-.5)*.34+(mid-.5)*.2); vec3 q=pow(abs(gn),vec3(4.)); q/=q.x+q.y+q.z; vec3 rc=texture2D(rD,vWP.zy*.11).rgb*q.x+texture2D(rD,w*.11).rgb*q.y+texture2D(rD,vWP.xy*.11).rgb*q.z; vec3 rn=vec3(0.,texture2D(rN,vWP.zy*.11).yx*2.-1.)*q.x+vec3(texture2D(rN,vWP.xy*.11).xy*2.-1.,0.)*q.z; diffuseColor.rgb=mix(diffuseColor.rgb,rc*vec3(.42,.44,.48),st); wn=normalize(mix(wn,normalize(gn+rn*1.1),st)); }
 normal=normalize((viewMatrix*vec4(wn,0.)).xyz);`)
      .replace('#include <lights_fragment_begin>', roomLights(THREE.ShaderChunk.lights_fragment_begin))
      .replace('#include <opaque_fragment>', `if(eyeK>0.) outgoingLight+=diffuseColor.rgb*fromEye(vWP,wn);
 outgoingLight+=fSun*diffuseColor.rgb*pow(max(dot(normalize(vWP-cameraPosition),fDir),0.),5.)*(.35+.65*smoothstep(-.1,.35,wn.y))*sGlow; // low light goes through the snow and comes out towards you
 for(int i=0;i<6;i++) if(warm_[i].w>0.){ vec3 d_=warm_[i].xyz+vec3(0.,1.7,0.)-vWP; float l_=dot(d_,d_); outgoingLight+=vec3(1.,.50,.19)*warm_[i].w*diffuseColor.rgb*(max(dot(wn,d_/sqrt(l_)),0.)*9./(3.+l_)+.45*exp(-l_*.12))*(.82+.18*sin(time*(3.+float(i))+float(i)*7.)); }
 float g_=h13(floor(vWP*130.)); outgoingLight+=vec3(.8,.9,1.)*step(.9972,g_)*pow(max(0.,sin(g_*9000.+dot(normalize(vViewPosition),vec3(40.)))),10.)*1.5*smoothstep(26.,3.,L)*min(1.,length(reflectedLight.directDiffuse)*6.);
#include <opaque_fragment>
 gl_FragColor.rgb=mix(gl_FragColor.rgb,breathe(gl_FragColor.rgb,vWP),sThin);`)
  }
  m.customProgramCacheKey = () => 'snowfield'; return m
}
