import * as THREE from 'three'
import { air, FOG, tex } from './engine.js'

// One hand for everything. Whatever a model looked like before, it gets our colours, our dirt in the corners, our worn edges,
// our frost and our snow. So a scan from a museum, a sculpt by an artist and our own work all belong to one world.
export interface Own {
  tint?: string; /** colour left, and how bright */ sat?: number; val?: number; /** in the corners */ dirt?: number; dirtCol?: string; /** on the edges */ wear?: number; wearCol?: string
  frost?: number; snow?: number; /** snow piled up from the ground, in metres */ low?: number; ground?: { value: number }; /** cracks filled with gold, how close together (per metre), and how much they burn */ gold?: number; goldScale?: number; crack?: { value: number }; /** a long thing that bends: this long, so the pattern sticks to it */ long?: number; /** snow needs a flatter place to lie: 0 normal, 0.3 only on top */ slip?: number; /** how much of the mist may cover it */ thin?: number
  rough?: number; roughMul?: number; metal?: number; /** a second, finer surface on top */ detail?: string; dScale?: number; dN?: number; dC?: number
  /** colour, roughness and metal for the parts of a model: 0 main, 1 leather, 2, 3, 4, 5 skin */ regs?: [string, number, number][]; glowCol?: string; glow?: number; cut?: number
  /** a person: soft skin, and dirt that stays where it is while he moves */ body?: THREE.Vector3; skin?: string; bump?: number; rim?: number; normal?: number; side?: THREE.Side; /** colours painted on the points, half as bright as they are meant */ painted?: boolean; /** snow and frost only outside this house: x0, x1, wall height, ridge */ house?: [number, number, number, number]
}
/** Light and the house. The walls hold back the sun, the moon and the fire, only the door lets them through. No shadow map could do this so cheaply. */
export const DOOR = /* glsl */ `
 float way(vec2 h,float soft){ h-=vec2(-.4,0.); float t=clamp(abs(h.x)/1.35,0.,1.); return smoothstep(-soft,soft,1.35-abs(h.x))*smoothstep(-soft,soft,1.9+.72*pow(1.-pow(t,2.6),.4545)-h.y)*smoothstep(-soft,soft,h.y+.06); }
 float door(vec3 p){ if(p.z<-.05) return 1.; vec3 s=normalize(fDir); if(s.z>-.02) return 0.; return way((p+s*(-p.z/s.z)).xy,.02+.018*abs(p.z/s.z)); }
 float indoors(vec3 p){ return step(-.2,p.z)*step(p.z,7.6)*step(-3.8,p.x)*step(p.x,4.6)*step(p.y,4.6); }
 float fromRoom(vec3 p,vec3 v){ vec3 l=cameraPosition+v*mat3(viewMatrix); float a=indoors(p), b=indoors(l); if(a==b) return 1.; vec3 i=a>.5?p:l, o=a>.5?l:p; if(o.z>-.2) return 0.; return way(mix(i,o,(i.z+.2)/(i.z-o.z)).xy,.10); }`
/** The same for a lamp: it goes into three's own loop over all lights. */
export const roomLights = (chunk: string) => chunk.replace(/getPointLightInfo\([^;]*;/, (q) => q + ' directLight.color*=fromRoom(vWP,pointLight.position);')
const C = (c: string) => new THREE.Color(c)
export function own(src: THREE.MeshStandardMaterial | null, o: Own) {
  const m = new THREE.MeshStandardMaterial({ map: src?.map ?? null, normalMap: src?.normalMap ?? null, roughnessMap: o.rough === undefined ? (src?.roughnessMap ?? null) : null, metalnessMap: o.metal === undefined ? (src?.metalnessMap ?? null) : null, roughness: o.rough ?? 1, metalness: o.metal ?? (src?.metalnessMap ? 1 : 0), side: o.side ?? src?.side ?? THREE.FrontSide, emissiveMap: src?.emissiveMap ?? null, emissive: src?.emissiveMap ? '#fff' : '#000' })
  for (const t of [m.map, m.normalMap]) if (t) t.anisotropy = 8
  if (src && (src.alphaTest || src.transparent)) { m.alphaTest = o.cut ?? 0.4; m.side = THREE.DoubleSide }
  if (o.painted) m.vertexColors = true
  if (m.normalMap) m.normalScale.setScalar(o.normal ?? 1.25)
  const regs = (o.regs ?? [['#ffffff', 1, 0]]).slice(); while (regs.length < 6) regs.push(regs[regs.length - 1])
  const u = { ...air, oTint: { value: C(o.tint ?? '#fff') }, oP: { value: new THREE.Vector4(o.sat ?? 1, (o.val ?? 1) * (o.painted ? 2 : 1), o.dirt ?? 0.7, o.wear ?? 0.3) }, oQ: { value: new THREE.Vector4(o.frost ?? 0.3, o.snow ?? 0.8, o.low ?? 0, o.gold ?? 0) }, sCover: { value: 1 }, oDirt: { value: C(o.dirtCol ?? '#15120f') }, oWear: { value: C(o.wearCol ?? '#9aa0a6') }, oR: { value: new THREE.Vector4(o.roughMul ?? 1, o.dScale ?? 0.5, o.dN ?? 0.5, o.dC ?? 0.5) }, reg: { value: regs.map((r) => new THREE.Vector4(C(r[0]).r, C(r[0]).g, C(r[0]).b, r[1])) }, regM: { value: regs.map((r) => r[2]) }, gC: { value: C(o.glowCol ?? '#fff') }, gK: { value: o.glow ?? 0 }, rimK: { value: o.rim ?? 1 }, ...(o.gold ? { crT: { value: tex('crack') }, crS: { value: o.goldScale ?? 0.16 }, crK: o.crack ?? { value: 0 } } : {}), longK: { value: o.long ?? 1 }, pet: { value: 0 }, bmp: { value: o.bump ?? 0 }, slip: { value: o.slip ?? 0 }, thin: { value: o.thin ?? 1 }, gnd: o.ground ?? { value: 0 }, skT: { value: C(o.skin ?? '#fff') }, hse: { value: new THREE.Vector4(...(o.house ?? [0, 0, 0, 0])) },
    sD: { value: tex('snow_02_d', true) }, sN: { value: tex('snow_02_n') }, ...(o.detail ? { dD: { value: tex(o.detail + '_d', true) }, dNm: { value: tex(o.detail + '_n') } } : {}), ...(o.body ? { cBody: { value: o.body } } : {}) }
  m.userData.u = u; m.userData.o = o
  const def = [o.detail && 'DETAIL', o.gold && 'GOLD', (o.body || o.long) && 'BODY', o.long && 'LONG', o.skin && 'SKIN', o.bump && 'BUMP', ((o.snow ?? 0.8) > 0 || o.low) && 'SNOW', o.low && 'LOW', o.house && 'HOUSE'].filter(Boolean).map((d) => `#define ${d}\n`).join('')
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u)
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `${def}#include <common>\nattribute vec4 _cav; uniform float longK; varying vec4 vC; varying vec3 vWP,vDP,vGN,vDN;`).replace('#include <fog_vertex>', `vec4 wp_=vec4(transformed,1.); vec3 gn_=objectNormal;
#ifdef USE_INSTANCING
 wp_=instanceMatrix*wp_; gn_=mat3(instanceMatrix)*gn_;
#endif
 vWP=(modelMatrix*wp_).xyz; vGN=normalize(mat3(modelMatrix)*gn_); vC=_cav;
#ifdef BODY
 vDP=position; vDN=normal;
 #ifdef LONG
  vDP.y*=longK;
 #endif
#else
 vDP=vWP; vDN=vGN;
#endif`)
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `${def}#include <common>
varying vec4 vC; varying vec3 vWP,vDP,vGN,vDN; uniform vec3 oTint,oDirt,oWear,gC,skT; uniform vec4 oP,oQ,oR,reg[6]; uniform float pet,regM[6],gK,rimK,bmp,gnd,sCover,slip,thin; float out_=1.; uniform vec4 hse;
 uniform sampler2D sD,sN; ${FOG}
${o.house ? DOOR : ''}
#ifdef DETAIL
 uniform sampler2D dD,dNm;
#endif
#ifdef BODY
 uniform vec3 cBody;
#endif
vec4 tri(sampler2D t,vec3 p,vec3 w){ return texture2D(t,p.zy)*w.x+texture2D(t,p.xz)*w.y+texture2D(t,p.xy)*w.z; }
vec3 triN(sampler2D t,vec3 p,vec3 w){ vec2 a=texture2D(t,p.zy).xy*2.-1.,b=texture2D(t,p.xz).xy*2.-1.,c=texture2D(t,p.xy).xy*2.-1.; return vec3(0.,a.y,a.x)*w.x+vec3(b.x,0.,b.y)*w.y+vec3(c.x,c.y,0.)*w.z; }
#ifdef GOLD
uniform sampler2D crT; uniform float crS,crK; float gold_=0.;
#endif`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
 vec3 gn=normalize(vGN)*(gl_FrontFacing?1.:-1.); vec3 tw=pow(abs(normalize(vDN)),vec3(4.)); tw/=tw.x+tw.y+tw.z; vec3 dp=vDP;
#ifdef BODY
 float cav=vC.r, n1=tri(tNoise,dp*.35,tw).r, n2=tri(tNoise,dp*1.3,tw).g, n3=tri(tNoise,dp*4.2,tw).r;
#else
 float cav=vC.r, n1=tri(tNoise,dp*.07,tw).r, n2=tri(tNoise,dp*.27,tw).g, n3=tri(tNoise,dp*1.1,tw).r;
#endif
 float sharp=vC.g; vec3 col=diffuseColor.rgb;
#ifdef BUMP
 { float hh=sqrt(max(0.,dot(col,vec3(.333))))*bmp; vec3 dx_=dFdx(-vViewPosition),dy_=dFdy(-vViewPosition); vec3 r1=cross(dy_,normal),r2=cross(normal,dx_); float dt_=dot(dx_,r1); vec3 g_=sign(dt_)*(dFdx(hh)*r1+dFdy(hh)*r2); normal=normalize(abs(dt_)*normal-g_); }
#endif
 float lu=dot(col,vec3(.2126,.7152,.0722)); vec3 c0_=col; int ri=int(vC.b*5.+.5); vec4 rg=reg[0]; float rm=regM[0]; for(int i=1;i<6;i++) if(i==ri){ rg=reg[i]; rm=regM[i]; }
 col=mix(vec3(lu),col,oP.x)*oP.y*oTint*rg.rgb; float ro=clamp(roughnessFactor*oR.x*rg.a,.08,1.), me=max(metalnessFactor,rm), sk_=0.;
#ifdef SKIN
 sk_=step(3.5,float(ri)); if(sk_>.5){ col=mix(vec3(lu),c0_,.85)*skT; ro=ri==4?.12:.58; me=0.; }
#endif
 vec3 wn=inverseTransformDirection(normal,viewMatrix);
#ifdef DETAIL
 { float dk=1.-sk_; float dl=dot(tri(dD,dp*oR.y,tw).rgb,vec3(.33)); col*=mix(1.,dl/.3,oR.w*dk); vec3 q=triN(dNm,dp*oR.y,tw)*oR.z*dk;
 #ifdef BODY
  normal=normalize(normal+normalMatrix_(q)); wn=inverseTransformDirection(normal,viewMatrix);
 #else
  wn=normalize(wn+q);
 #endif
 }
#endif
 // the deep places are dirty, the edges are worn
 float di=(1.-sk_*.85)*oP.z*smoothstep(.86,.28,cav+(n2-.5)*.5); col=mix(col,oDirt*(.6+n3*.8),di); ro=mix(ro,.92,di*.8); me*=1.-di*.7;
 float we=(1.-sk_)*oP.w*smoothstep(.6,.86,sharp+(n3-.5)*.35); col=mix(col,oWear,we*.75); ro=mix(ro,ro*.65,we);
#ifdef GOLD
 { vec3 w8=tw*tw; w8/=w8.x+w8.y+w8.z; vec3 ck=tri(crT,dp*crS,w8).rgb; float gv=smoothstep(.22,.6,max(ck.r,ck.g*.85))*oQ.w; col*=1.-.35*smoothstep(.02,.22,ck.r)*(1.-gv); col=mix(col,vec3(1.,.66,.24),gv); me=mix(me,1.,gv); ro=mix(ro,.24,gv); gold_=gv; }
#endif
 // and a living thing can turn to stone: white, with veins
 if(pet>0.){ float pv=smoothstep(.46,.50,n2)*smoothstep(.54,.50,n2); float pk=smoothstep(0.,.25,pet*1.25-(.5+.5*sin(dp.y*2.3+n1*9.))*.25-n2*.25); vec3 pc=vec3(.50,.485,.54)*(.55+.45*cav)*(.86+.28*n3)*(1.-.45*pv); col=mix(col,pc,pk); ro=mix(ro,.5,pk); me*=1.-pk; sk_*=1.-pk; }
 // frost creeps over it, thin and white, and snow lies where it can lie
 out_=1.;
#ifdef HOUSE
 { float mx=(hse.x+hse.y)*.5, hw=(hse.y-hse.x)*.5, a_=abs(vWP.x-mx), rf=hse.w-(hse.w-hse.z)*a_/hw; out_=max(max(smoothstep(-.22,-.36,vWP.z),smoothstep(hw+.02,hw+.1,a_)),smoothstep(rf-.02,rf+.06,vWP.y)); }
#endif
 float fr=out_*(1.-sk_)*oQ.x*sCover*smoothstep(.46,.9,n2*.75+n3*.35+wn.y*.22+(1.-cav)*.12); col=mix(col,vec3(.62,.72,.84),fr*.62); ro=mix(ro,.7,fr); me*=1.-fr*.8; float cv=0.;
#ifdef SNOW
 cv=oQ.y*sCover*smoothstep(.40+slip,.62+slip,gn.y*.6+wn.y*.4+.3*dot(gn,vec3(-.92,.2,.33))+(n1-.5)*.6+(n3-.5)*.3-(1.-cav)*.12)*smoothstep(.12,.45,cav);
 #ifdef LOW
  cv=max(cv,smoothstep(oQ.z*1.15,oQ.z*.25,vWP.y-gnd-(n1-.5)*oQ.z*1.6-gn.y*oQ.z*.5)*smoothstep(-.35,.25,gn.y+.35));
 #endif
 cv*=(1.-sk_)*out_; vec3 sn=normalize(gn+vec3(0.,.55,0.)+triN(sN,vWP*.4,tw)*.5); col=mix(col,texture2D(sD,vWP.xz*.4).rgb*vec3(.9,.97,1.1),cv); ro=mix(ro,.88,cv); me*=1.-cv; wn=normalize(mix(wn,sn,cv));
#endif
 normal=normalize((viewMatrix*vec4(wn,0.)).xyz); diffuseColor.rgb=col; roughnessFactor=ro; metalnessFactor=me; float hid=mix(1.,smoothstep(.0,.9,cav),.8);`.replace('normalMatrix_(q)', '(viewMatrix*vec4(q,0.)).xyz'))
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n reflectedLight.indirectDiffuse*=hid; reflectedLight.indirectSpecular*=hid*hid; reflectedLight.directDiffuse*=mix(1.,hid,.35); reflectedLight.directSpecular*=mix(1.,hid,.7);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance=vec3(dot(totalEmissiveRadiance,vec3(.33)))*gC*gK;')
      .replace('#include <opaque_fragment>', `outgoingLight+=(fCol*1.5+.02)*pow(1.-abs(dot(normal,normalize(vViewPosition))),4.)*rimK*hid*(.35+.65*smoothstep(-.2,.6,wn.y))*(diffuseColor.rgb*.8+.2);
#ifdef GOLD
 outgoingLight+=vec3(1.,.56,.17)*gold_*(.10+crK*(.75+.25*sin(time*3.1+vWP.y*.7)));
#endif
#ifdef SKIN
 if(ri==5) outgoingLight+=diffuseColor.rgb*vec3(.5,.16,.09)*length(reflectedLight.directDiffuse)*.35; // light goes a little way into skin
#endif
#include <opaque_fragment>
 gl_FragColor.rgb=mix(gl_FragColor.rgb,breathe(gl_FragColor.rgb,vWP),thin);`)
    if (o.house) sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_begin>', roomLights(THREE.ShaderChunk.lights_fragment_begin).replace(/getDirectionalLightInfo\([^;]*;/, (q) => q + ' directLight.color*=mix(door(vWP),1.,out_);'))
    // lamps cast no shadow maps, so a body has to shade its own far side
    if (o.body) sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace(/getPointLightInfo\([^;]*;/, (q) => q + ' { vec3 uv_=(viewMatrix*vec4(0.,1.,0.,0.)).xyz, cv_=(viewMatrix*vec4(cBody,1.)).xyz, a_=geometryPosition-cv_, b_=pointLight.position-cv_; a_-=uv_*dot(a_,uv_); b_-=uv_*dot(b_,uv_); directLight.color*=mix(smoothstep(-.3,.3,dot(normalize(a_),normalize(b_))),1.,sk_*.7)*.62; }'))
  }
  m.customProgramCacheKey = () => 'own' + def + (m.map ? 1 : 0) + (m.normalMap ? 1 : 0); return m
}
/** A model without corner data gets an even value, so it can use the same surface. */
export function plain(g: THREE.BufferGeometry, ao = 200, edge = 128, part = 0) { if (!g.attributes._cav) { const n = g.attributes.position.count, a = new Uint8Array(n * 4); for (let i = 0; i < n; i++) a.set([ao, edge, part, 255], i * 4); g.setAttribute('_cav', new THREE.BufferAttribute(a, 4, true)) } return g }
