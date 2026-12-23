# the eye in the hill. The scales are the real ones of a crocodile (scan by Jeffrey Tuhtan, CC BY), the shape round the eye is my own.
# -> public/m/eye.glb: skin (heights with a hole for the eye), lids (position = open, _SHUT = closed), ball. All in metres, looking along +z
import sys; sys.path.insert(0,'/home/claude/look/eye'); from eye_view import *; import json,struct,io,os
from PIL import Image; from scipy import ndimage as nd; from scipy.spatial import cKDTree
OUT='/home/claude/dragon/public/m/eye.glb'; rng=np.random.default_rng(5)
X0,X1,Y0,Y1=-66.,66.,-32.,42.; WX,WY=X1-X0,Y1-Y0; TW=1024; TH=int(TW*WY/WX)
# ---- the real scales, seen from above, without the big curve of the snout
h,C=sees((0,1,.12),(1,0,0),(0,0,.145),.44,.44*WY/WX,TW); bad=np.isnan(h); h=np.where(bad,np.nanmedian(h),h); wt=(~bad).astype(float); blur=lambda a,s:nd.gaussian_filter(a*wt,s)/(nd.gaussian_filter(wt,s)+1e-3); d1=h-blur(h,TW*.045); d1=np.clip(d1,-.012,.016)*(nd.gaussian_filter(wt,6)>.97); d1=nd.gaussian_filter(d1,1.)*300.
cb=np.stack([blur(C[...,i],TW*.09) for i in range(3)],-1); m=np.array([92.,84.,66.]); Cn=np.clip(C/(cb+8)*m,0,255); Cn[bad]=m; print('detail',d1.min(),d1.max())
h2,C2=sees((0,1,.12),(1,0,0),(0,0,.27),.18,.18*WY/WX,TW); b2=np.isnan(h2); h2=np.where(b2,np.nanmedian(h2),h2); d2=nd.gaussian_filter(np.clip(h2-nd.gaussian_filter(h2,TW*.05),-.004,.006),1.)*230. # small ones, for the lids and close to the eye
xx,yy=np.meshgrid(np.linspace(X0,X1,TW),np.linspace(Y1,Y0,TH))
# ---- shape round the eye
A_=20.; up=lambda x:9.6*np.clip(1-np.abs(x/A_)**1.9,0,None)+.0; lo=lambda x:-6.8*np.clip(1-np.abs(x/A_)**2.4,0,None); mid=lambda x:-2.6*np.clip(1-np.abs(x/A_)**2.,0,None)
Rb=34.; ball=lambda x,y:8.-Rb+np.sqrt(np.clip(Rb*Rb-x*x-y*y,1,None))
s=np.linspace(-A_,A_,400); rim=np.concatenate([np.stack([s,up(s)],1),np.stack([s,lo(s)],1)]); tr=cKDTree(rim); d,ix=tr.query(np.stack([xx,yy],-1).reshape(-1,2)); d=d.reshape(xx.shape); inside_=(np.abs(xx)<A_)&(yy<up(xx))&(yy>lo(xx)); d=np.where(inside_,-d,d); above=yy>mid(np.clip(xx,-A_,A_))+np.abs(np.clip(np.abs(xx)-A_,0,None))*.25; g=lambda a,c,w:a*np.exp(-((d-c)/w)**2)
near=rim[ix].reshape(xx.shape+(2,)); zr=ball(near[...,0],near[...,1])+1.0
ang=np.arctan2(yy-1,xx); T=np.where(above,1.,0.); T=nd.gaussian_filter(T,TW*.012)
upper=g(3.4,3.6,2.6)-g(1.6,7.2,1.3)+g(3.0,9.4,2.0)-g(1.0,12.0,1.2)+g(10.5,17.5,5.6)*np.clip(.55+.6*np.cos(ang-1.15),0,1.2)+g(4.0,27,6)
lower=g(2.6,3.2,2.2)-g(1.5,6.4,1.2)+g(2.6,8.6,1.9)-g(1.2,11.2,1.2)+g(2.2,14,2.6)+g(2.6,23,6)
base=zr*np.exp(-(np.clip(d,0,None)/19.)**1.5)+T*upper+(1-T)*lower
warp=nd.gaussian_filter(rng.normal(size=xx.shape),TW*.03); warp/=np.abs(warp).max(); base=base*(1+.18*warp)+2.2*warp*np.clip(d/20,0,1)
near_=np.exp(-(np.clip(d,0,None)/7.)**2); Hh=base+d1*(1-near_*.8)*np.clip(d/3,0,1)+d2*near_*np.clip(d/1.2,0,1)*.9
ed=np.minimum(np.minimum(xx-X0,X1-xx),np.minimum(yy-Y0,Y1-yy)); ell=np.sqrt(((xx-2)/64)**2+((yy-4)/36)**2); fall=np.clip((1-ell)/.34,0,1); fall=fall*fall*(3-2*fall); Hh=Hh*fall-20.*(1-fall)**1.5
# ---- its own pictures: colour and a fine normal map
px=WX/TW; hf=Hh; gy,gx=np.gradient(hf,px); fine=np.stack([-gx,gy,np.ones_like(gx)],-1); cs=nd.zoom(nd.zoom(hf,1/6,order=1),(TH/np.round(TH/6),TW/np.round(TW/6)),order=1)[:TH,:TW]; cs=np.pad(cs,((0,TH-cs.shape[0]),(0,TW-cs.shape[1])),'edge'); gy2,gx2=np.gradient(nd.gaussian_filter(cs,4),px); n=np.stack([-(gx-gx2),(gy-gy2),np.ones_like(gx)],-1); n/=np.linalg.norm(n,axis=-1)[...,None]; NM=Image.fromarray(np.clip(n*127.5+127.5,0,255).astype(np.uint8))
wet=np.exp(-(np.clip(d,0,None)/1.7)**2); crease=np.clip(nd.gaussian_filter(hf,10)-hf,0,3)/3; c=Cn*(1-.45*crease[...,None]); c=c*(1-wet[...,None])+np.array([58.,30.,24.])*wet[...,None]; CM=Image.fromarray(np.clip(c,0,255).astype(np.uint8))
def at(M_,x,y): return nd.map_coordinates(M_,[(Y1-y)/WY*(TH-1),(x-X0)/WX*(TW-1)],order=1,mode='nearest')
# ---- skin: a grid with a hole. Points close to the rim are pulled onto it
nx,ny=188,106; gx_,gy_=np.meshgrid(np.linspace(X0+1,X1-1,nx),np.linspace(Y0+1,Y1-1,ny)); q=np.stack([gx_,gy_],-1).reshape(-1,2); dq=at(d,q[:,0],q[:,1]); cell=(WX-2)/(nx-1); pull=np.abs(dq)<cell*.75; _,i2=tr.query(q); q[pull]=rim[i2[pull]]; dq[pull]=0
I=np.arange(nx*ny).reshape(ny,nx); F1=np.concatenate([np.stack([I[:-1,:-1],I[:-1,1:],I[1:,1:]],-1).reshape(-1,3),np.stack([I[:-1,:-1],I[1:,1:],I[1:,:-1]],-1).reshape(-1,3)]); F1=F1[(dq[F1]>=-1e-6).all(1)]; c_=q[F1].mean(1); F1=F1[(at(d,c_[:,0],c_[:,1])>-.2)&(at(fall,c_[:,0],c_[:,1])>.004)]; P1=np.column_stack([q,at(Hh,q[:,0],q[:,1])]); P1[pull,2]=ball(q[pull,0],q[pull,1])+1.0
def nrm(P,F):
    N=np.zeros_like(P); f=np.cross(P[F[:,1]]-P[F[:,0]],P[F[:,2]]-P[F[:,0]]); [np.add.at(N,F[:,i],f) for i in range(3)]; return N/(np.linalg.norm(N,axis=1)[:,None]+1e-12)
uvof=lambda x,y:np.column_stack([(x-X0)/WX,(Y1-y)/WY])
# ---- two lids. t runs from the fold to the edge. Open: folded up under the brow. Shut: both edges meet
def lid(top):
    ns,nt=72,15; S,Tt=np.meshgrid(np.linspace(-1,1,ns),np.linspace(0,1,nt)); x=S*A_*.999; b=up(x) if top else lo(x); e1=mid(x); sg=1 if top else -1; lip=np.clip(1-np.abs(S)**6,0,1)
    def pose(shut):
        e=b-sg*.55*lip+(e1-b)*shut; y=b+(e-b)*np.clip(Tt/.86,0,1)**.9; z=ball(x,y)+1.05*lip+.12+(1-shut)*2.4*np.sin(np.clip(Tt/.86,0,1)*np.pi)*lip+shut*.9*np.sin(Tt*np.pi*3)*.35*lip; z=np.where(Tt<=0,ball(x,b)+1.0,z)
        r=np.clip((Tt-.86)/.14,0,1); z=z-r*1.5*lip; y=y+sg*r*.25*lip; return np.stack([x,y,z],-1).reshape(-1,3)
    out=np.stack([x,b+sg*Tt*12.*np.clip(.25+lip,0,1)],-1).reshape(-1,2); Pa,Pb=pose(0.),pose(1.); I=np.arange(ns*nt).reshape(nt,ns); F=np.concatenate([np.stack([I[:-1,:-1],I[:-1,1:],I[1:,1:]],-1).reshape(-1,3),np.stack([I[:-1,:-1],I[1:,1:],I[1:,:-1]],-1).reshape(-1,3)]); 
    if top: F=F[:,::-1]
    Pb[:,2]+=at(d2,out[:,0],out[:,1])*.7*np.clip(Tt.reshape(-1)*6,0,1)*np.clip((.86-Tt.reshape(-1))*8,0,1); return Pa,Pb,F,uvof(out[:,0],out[:,1]),Tt.reshape(-1)
LA=[lid(True),lid(False)]; Pa=np.concatenate([a[0] for a in LA]); Pb=np.concatenate([a[1] for a in LA]); FL=np.concatenate([LA[0][2],LA[1][2]+len(LA[0][0])]); UL=np.concatenate([a[3] for a in LA]); TL=np.concatenate([a[4] for a in LA])
# ---- the ball
a_,b_=np.meshgrid(np.linspace(-23,23,56),np.linspace(-12,14,32)); PB=np.stack([a_,b_,ball(a_,b_)],-1).reshape(-1,3); I=np.arange(56*32).reshape(32,56); FB=np.concatenate([np.stack([I[:-1,:-1],I[:-1,1:],I[1:,1:]],-1).reshape(-1,3),np.stack([I[:-1,:-1],I[1:,1:],I[1:,:-1]],-1).reshape(-1,3)])
# ---- hidden places
R2=RayMeshIntersector(trimesh.Trimesh(np.concatenate([P1,Pa,PB]),np.concatenate([F1,FL+len(P1),FB+len(P1)+len(Pa)]),process=False)); Dd=rng.normal(size=(72,3)); Dd/=np.linalg.norm(Dd,axis=1)[:,None]
def ao(P,N,reach=9.):
    o=np.zeros(len(P))
    for v in Dd: q=np.tile(v,(len(P),1)); s_=np.sign((q*N).sum(1)); s_[s_==0]=1; q=q*s_[:,None]; w=(q*N).sum(1); l=np.full(len(P),99.); loc,ir,_=R2.intersects_location(P+N*.12,q,multiple_hits=False); l[ir]=np.linalg.norm(loc-(P+N*.12)[ir],axis=1); o+=w*np.clip(1-l/reach,0,1)*2
    return np.clip(1-o/len(Dd),0,1)
N1,Na,Nb=nrm(P1,F1),nrm(Pa,FL),nrm(Pb,FL); print('faces look out',N1[:,2].mean(),Na[:,2].mean(),Nb[:,2].mean()); A1=ao(P1,N1); w1=np.exp(-(np.clip(dq,0,None)/1.3)**2); AL=np.clip(.35+.65*np.clip(TL*2.2,0,1),0,1); rimL=(TL>.80)
buf=bytearray(); J=dict(asset=dict(version='2.0',generator='eye/build.py'),scene=0,extensionsUsed=['EXT_texture_webp'],nodes=[],meshes=[],accessors=[],bufferViews=[],materials=[],textures=[],images=[],samplers=[{}],scenes=[dict(nodes=[])])
def view_(b,t=None):
    while len(buf)%4: buf.append(0)
    v=dict(buffer=0,byteOffset=len(buf),byteLength=len(b)); 
    if t: v['target']=t
    J['bufferViews'].append(v); buf.extend(b); return len(J['bufferViews'])-1
def acc_(a,ty,ct,norm=False,t=34962,mm=False):
    x=dict(bufferView=view_(a.tobytes(),t),componentType=ct,count=len(a),type=ty)
    if norm: x['normalized']=True
    if mm: x['min']=a.min(0).tolist(); x['max']=a.max(0).tolist()
    J['accessors'].append(x); return len(J['accessors'])-1
def image(im,q): b=io.BytesIO(); im.save(b,'WEBP',quality=q,method=6); J['images'].append(dict(bufferView=view_(b.getvalue()),mimeType='image/webp')); J['textures'].append(dict(sampler=0,extensions=dict(EXT_texture_webp=dict(source=len(J['images'])-1)))); return len(J['textures'])-1
J['materials']=[dict(name='skin',pbrMetallicRoughness=dict(baseColorTexture=dict(index=image(CM,84)),metallicFactor=0,roughnessFactor=.8),normalTexture=dict(index=image(NM,86))),dict(name='ball')]
def cav(a,reg,sh=None): return np.stack([a*255,(np.full(len(a),.5) if sh is None else sh)*255,reg*255,np.full(len(a),255)],1).astype(np.uint8)
def mesh(name,P,N,U,F,cv,mat,extra={}): 
    at_=dict(POSITION=acc_(P.astype(np.float32),'VEC3',5126,mm=True),NORMAL=acc_(N.astype(np.float32),'VEC3',5126),TEXCOORD_0=acc_(U.astype(np.float32),'VEC2',5126),_CAV=acc_(cv,'VEC4',5121,True),**{k:acc_(v.astype(np.float32),'VEC3',5126) for k,v in extra.items()}); J['meshes'].append(dict(name=name,primitives=[dict(attributes=at_,indices=acc_(F.astype(np.uint16).ravel(),'SCALAR',5123,t=34963),material=mat)])); J['nodes'].append(dict(name=name,mesh=len(J['meshes'])-1)); J['scenes'][0]['nodes'].append(len(J['nodes'])-1); print(name,len(F),'tris')
use=np.unique(F1); mp=np.full(len(P1),-1); mp[use]=np.arange(len(use)); mesh('skin',P1[use],N1[use],uvof(P1[use,0],P1[use,1]),mp[F1],cav(A1[use],(w1[use]>.55)*.2),0); mesh('lids',Pa,Na,UL,FL,cav(AL,rimL*.2),0,dict(_SHUT=Pb,_SHUTN=Nb)); mesh('ball',PB,nrm(PB,FB),PB[:,:2],FB,cav(np.ones(len(PB)),np.zeros(len(PB))),1)
while len(buf)%4: buf.append(0)
J['buffers']=[dict(byteLength=len(buf))]; j=json.dumps(J,separators=(',',':')).encode(); j+=b' '*(-len(j)%4); open(OUT,'wb').write(b'glTF'+struct.pack('<II',2,28+len(j)+len(buf))+struct.pack('<II',len(j),0x4E4F534A)+j+struct.pack('<II',len(buf),0x004E4942)+bytes(buf)); print(round(os.path.getsize(OUT)/1e6,2),'MB'); CM.save('/tmp/ec.jpg'); g=np.gradient(Hh,px); Image.fromarray(np.clip(np.asarray(CM)*np.clip(.7-g[0]*.5+g[1]*.3,0,1.7)[...,None]*1.5,0,255).astype(np.uint8)).save('/tmp/eh.jpg')
