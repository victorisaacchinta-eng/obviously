# three firs from one: near, middle, and a flat picture for far away. -> public/m/trees.glb
# "Fir tree" by evolveduk, CC BY 4.0, https://sketchfab.com/3d-models/3f39aa5485e94477a36b435f7a1a8b54
import json,struct,io,os,numpy as np,bpy,math
from PIL import Image,ImageFilter
from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
SRC='/home/claude/look/dl/ob/fir.glb'; OUT='/home/claude/dragon/public/m/trees.glb'
b=open(SRC,'rb').read(); n=struct.unpack('<I',b[12:16])[0]; J0=json.loads(b[20:20+n]); B=b[28+n:]
def acc0(i):
    a=J0['accessors'][i]; v=J0['bufferViews'][a['bufferView']]; ct={5126:np.float32,5123:np.uint16,5125:np.uint32}[a['componentType']]; k={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[a['type']]; return np.frombuffer(B,ct,a['count']*k,v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,k)
def img(i): v=J0['bufferViews'][J0['images'][i]['bufferView']]; return Image.open(io.BytesIO(B[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']]))
g=[(acc0(p['attributes']['POSITION']).astype(float)/439.28,acc0(p['attributes']['TEXCOORD_0']).astype(float),acc0(p['indices']).reshape(-1,3).astype(int)) for m in J0['meshes'] for p in m['primitives']]; (TP,TU,TF),(LP,LU,LF)=g
def parts(P,F): w=np.unique(np.round(P*1e5).astype(int),axis=0,return_inverse=True)[1].reshape(-1); f=w[F]; c,l=connected_components(coo_matrix((np.ones(len(f)*2),(np.r_[f[:,0],f[:,1]],np.r_[f[:,1],f[:,2]])),shape=(w.max()+1,)*2),False); return l[w],l[f[:,0]]
# ---- one picture for all: the twig, and a piece of bark in the corner that is empty
S=768; tw=img(3).convert('RGBA').resize((S,S),Image.LANCZOS); tn=img(5).convert('RGB').resize((S,S),Image.LANCZOS); a=np.asarray(tw).astype(float); al=a[...,3]; rgb=a[...,:3].copy()
fill=np.asarray(Image.fromarray(np.where(al[...,None]>90,rgb,0).astype(np.uint8)).filter(ImageFilter.GaussianBlur(9))).astype(float); wt=np.asarray(Image.fromarray(((al>90)*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(9))).astype(float)/255; f=fill/(wt[...,None]+1e-3); f=np.where(wt[...,None]>.004,f,np.array([52,58,40.])); rgb=np.where(al[...,None]>90,rgb,f)
bk=np.asarray(img(0).convert('RGB').resize((224,224),Image.LANCZOS)).astype(float); bn=np.asarray(img(2).convert('RGB').resize((224,224),Image.LANCZOS)); bw,bh=100,200; rgb[S-bh:,:bw]=bk[:bh,:bw]*.8; al[S-bh:,:bw]=255; N_=np.asarray(tn).copy(); N_[S-bh:,:bw]=bn[:bh,:bw]
# needles must not vanish in the distance: a little more of them than in the original
al=np.asarray(Image.fromarray(al.astype(np.uint8)).filter(ImageFilter.MaxFilter(3))).astype(float); tex=Image.fromarray(np.dstack([rgb,al]).clip(0,255).astype(np.uint8)); ntex=Image.fromarray(N_)
def tree(seed,level):
    r=np.random.default_rng(seed); V=[];U=[];F=[];Nn=[];A=[]; o=0; bend=r.normal(size=2)*.02; slim=[1.,.82,1.12][seed%3]
    def shape(P): P=P.copy(); P[:,[0,2]]*=slim; P[:,0]+=bend[0]*P[:,1]**2*3; P[:,2]+=bend[1]*P[:,1]**2*3; return P
    pv,pf=parts(TP,TF); big=np.bincount(pf).argmax()
    for k in np.unique(pf):
        if k!=big and level>0: continue
        fs=TF[pf==k]; use=np.unique(fs); mp=np.full(len(TP),-1); mp[use]=np.arange(len(use)); P=shape(TP[use]); f=mp[fs]; c=np.stack([P[:,0]*0+bend[0]*P[:,1]**2*3,P[:,1],P[:,0]*0+bend[1]*P[:,1]**2*3],1); nn=P-c; nn/=np.linalg.norm(nn,axis=1)[:,None]+1e-9; u=np.abs(((TU[use,0]*1.)%2)-1)*.11+.008; v=1-(np.abs(((TU[use,1]*.5)%2)-1)*.23+.01); V.append(P);U.append(np.stack([u,v],1));F.append(f+o);Nn.append(nn);A.append(np.full(len(P),.42));o+=len(P)
        if level>0: break
    lv,lf=parts(LP,LF); turn=r.uniform(0,6.28)
    ks=list(np.unique(lf)); hk={k:LP[np.unique(LF[lf==k])][:,1].max() for k in ks}; ks=[(k,0) for k in ks if r.random()>[.04,.10,.0][seed%3]]+[(k,1) for k in ks if hk[k]<.86 and r.random()<.5]
    for k,twin in ks:
        fs=LF[lf==k]; use=np.unique(fs); P=LP[use]; uv=LU[use]; mp=np.full(len(LP),-1); mp[use]=np.arange(len(use)); f=mp[fs]
        if level==1: q=[int(np.argmin(((uv-np.array(c))**2).sum(1))) for c in((0,0),(1,0),(1,1),(0,1))]; P=P[q]; uv=uv[q]; f=np.array([[0,1,2],[0,2,3]])
        root=P[np.argmin(np.hypot(P[:,0],P[:,2]))]; h=root[1]; an=r.normal()*.16+turn+twin*r.uniform(.5,1.3)*(1 if r.random()<.5 else -1); c_,s_=math.cos(an),math.sin(an); P=P-[0,h,0]; k_=r.uniform(.88,1.16)*(1.10 if level==1 else 1.)*(.88 if twin else 1)*np.clip((1.06-h)/.34,.36,1); h=h+(r.uniform(-.03,.03) if twin else 0); P=np.stack([(P[:,0]*c_+P[:,2]*s_)*k_,P[:,1]*k_-np.hypot(P[:,0],P[:,2])*r.uniform(-.02,.14),(-P[:,0]*s_+P[:,2]*c_)*k_],1)+[0,h,0]; P=shape(P)
        rr=np.hypot(P[:,0],P[:,2]); nn=np.stack([P[:,0],rr*.55+.05,P[:,2]],1); nn/=np.linalg.norm(nn,axis=1)[:,None]+1e-9; reach=.27*np.clip(1.02-P[:,1],.06,1)*slim+.02; V.append(P);U.append(uv);F.append(f+o);Nn.append(nn);A.append(np.clip(.30+.75*rr/reach,.25,1));o+=len(P)
    return [np.concatenate(x) for x in(V,U,F,Nn,A)]
def dec_trunk(V,U,F,Nn,A): return V,U,F,Nn,A
T={(s,l):tree(s,l) for s in range(3) for l in range(2)}
# ---- the flat picture: colour and direction, straight from the side
def picture(s,px=(300,512)):
    V,U,F,Nn,A=T[(s,0)]; W,H=px; half=.5*W/H*1.02; C=np.zeros((H*2,W*2,4)); D=np.full((H*2,W*2),-9.); NN=np.zeros((H*2,W*2,3)); w,h=W*2,H*2; tx=np.asarray(tex).astype(float)
    X=(V[:,0]/ (2*half)+.5)*w; Y=(1-(V[:,1]+.005)/1.02)*h; Z=V[:,2]
    for t in F:
        x,y=X[t],Y[t]; x0,x1=int(max(0,x.min())),int(min(w-1,x.max()+1)); y0,y1=int(max(0,y.min())),int(min(h-1,y.max()+1)); 
        if x1<=x0 or y1<=y0: continue
        gx,gy=np.meshgrid(np.arange(x0,x1)+.5,np.arange(y0,y1)+.5); d=(y[1]-y[2])*(x[0]-x[2])+(x[2]-x[1])*(y[0]-y[2]); 
        if abs(d)<1e-6: continue
        a_=((y[1]-y[2])*(gx-x[2])+(x[2]-x[1])*(gy-y[2]))/d; b_=((y[2]-y[0])*(gx-x[2])+(x[0]-x[2])*(gy-y[2]))/d; c_=1-a_-b_; m=(a_>=0)&(b_>=0)&(c_>=0)
        if not m.any(): continue
        bc=np.stack([a_[m],b_[m],c_[m]],1); uv=bc@U[t]; z=bc@Z[t]; q=tx[np.clip((uv[:,1]*S).astype(int),0,S-1),np.clip((uv[:,0]*S).astype(int),0,S-1)]; iy,ix=np.nonzero(m); iy+=y0; ix+=x0; ok=(q[:,3]>70)&(z>D[iy,ix]); iy,ix=iy[ok],ix[ok]; D[iy,ix]=z[ok]; ao=(bc@A[t])[ok]; C[iy,ix,:3]=q[ok,:3]*(.35+.65*ao[:,None]); C[iy,ix,3]=255; nn=bc[ok]@Nn[t]; NN[iy,ix]=nn
    al=C[...,3:]/255; low=lambda M:M.reshape(H,2,W,2,-1).mean((1,3)); a2=low(al); c2=low(C[...,:3]*al)/(a2+1e-4); n2=low(NN*al)/(a2+1e-4); n2/=np.linalg.norm(n2,axis=-1)[...,None]+1e-6; m0=C[...,:3][C[...,3]>0].mean(0); c2=np.where(a2>.02,c2,m0); n2=np.where(a2>.02,n2,[0,0,1]); return np.dstack([c2,np.clip(a2*1.35,0,1)*255]).clip(0,255).astype(np.uint8),(n2*127.5+127.5).clip(0,255).astype(np.uint8)
PI=[picture(s) for s in range(3)]; FC=Image.fromarray(np.concatenate([p[0] for p in PI],1)); FN=Image.fromarray(np.concatenate([p[1] for p in PI],1)); FC.save('/tmp/far.png'); print('far sheet',FC.size)
# ---- file
buf=bytearray(); J=dict(asset=dict(version='2.0',generator='trees.py'),scene=0,extensionsUsed=['EXT_texture_webp'],nodes=[],meshes=[],accessors=[],bufferViews=[],materials=[],textures=[],images=[],samplers=[{}],scenes=[dict(nodes=[])])
def view(b,t=None):
    while len(buf)%4: buf.append(0)
    v=dict(buffer=0,byteOffset=len(buf),byteLength=len(b)); 
    if t: v['target']=t
    J['bufferViews'].append(v); buf.extend(b); return len(J['bufferViews'])-1
def acc(a,ty,ct,norm=False,t=34962,mm=False):
    x=dict(bufferView=view(a.tobytes(),t),componentType=ct,count=len(a),type=ty)
    if norm: x['normalized']=True
    if mm: x['min']=a.min(0).tolist(); x['max']=a.max(0).tolist()
    J['accessors'].append(x); return len(J['accessors'])-1
def image(im,q): o=io.BytesIO(); im.save(o,'WEBP',quality=q,method=6); J['images'].append(dict(bufferView=view(o.getvalue()),mimeType='image/webp')); J['textures'].append(dict(sampler=0,extensions=dict(EXT_texture_webp=dict(source=len(J['images'])-1)))); return len(J['textures'])-1
for nm,c,nn in(('tree',tex,ntex),('far',FC,FN)): J['materials'].append(dict(name=nm,doubleSided=True,alphaMode='MASK',alphaCutoff=.4,pbrMetallicRoughness=dict(baseColorTexture=dict(index=image(c,84)),metallicFactor=0,roughnessFactor=.9),normalTexture=dict(index=image(nn,80))))
for (s,l),(V,U,F,Nn,A) in T.items():
    cav=np.stack([A*255,np.full(len(A),110.),np.zeros(len(A)),np.full(len(A),255.)],1).astype(np.uint8); J['meshes'].append(dict(name=f't{s}_{l}',primitives=[dict(attributes=dict(POSITION=acc(V.astype(np.float32),'VEC3',5126,mm=True),NORMAL=acc(Nn.astype(np.float32),'VEC3',5126),TEXCOORD_0=acc(U.astype(np.float32),'VEC2',5126),_CAV=acc(cav,'VEC4',5121,True)),indices=acc(F.astype(np.uint16).ravel(),'SCALAR',5123,t=34963),material=0)])); J['nodes'].append(dict(name=f't{s}_{l}',mesh=len(J['meshes'])-1)); J['scenes'][0]['nodes'].append(len(J['nodes'])-1); print(s,l,len(F),'tris')
q=np.array([[0,0,0],[.01,0,0],[0,.01,0]],np.float32); J['meshes'].append(dict(name='far',primitives=[dict(attributes=dict(POSITION=acc(q,'VEC3',5126,mm=True),TEXCOORD_0=acc(q[:,:2].copy(),'VEC2',5126)),material=1)])); J['nodes'].append(dict(name='far',mesh=len(J['meshes'])-1)); J['scenes'][0]['nodes'].append(len(J['nodes'])-1)
while len(buf)%4: buf.append(0)
J['buffers']=[dict(byteLength=len(buf))]; j=json.dumps(J,separators=(',',':')).encode(); j+=b' '*(-len(j)%4); open(OUT,'wb').write(b'glTF'+struct.pack('<II',2,28+len(j)+len(buf))+struct.pack('<II',len(j),0x4E4F534A)+j+struct.pack('<II',len(buf),0x004E4942)+bytes(buf)); print(round(os.path.getsize(OUT)/1e6,2),'MB'); bg=Image.new('RGB',FC.size,(120,140,170)); bg.paste(FC,(0,0),FC); bg.save('/tmp/far.jpg')
