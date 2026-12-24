# Lust, the star of the theatre: "Arachne, Weaver of the Gods" by TooManyDemons (CC BY 4.0), made light, and cut at its ball joints so that all eight legs can walk. -> public/m/star.glb
import bpy,sys,numpy as np,json,struct,io,trimesh,numba as nb,scipy.sparse as sp,scipy.sparse.csgraph as cg
from PIL import Image; from trimesh.ray.ray_pyembree import RayMeshIntersector
sys.path.insert(0,'/home/claude/dragon/tools/look'); from cls import paint,ss
OUT='/home/claude/dragon/public/m/star.glb'; CE=1024; rng=np.random.default_rng(3)
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath='/home/claude/look/prep/arachne.glb'); ob=[o for o in bpy.context.scene.objects if o.type=='MESH']; bpy.ops.object.select_all(action='DESELECT')
for o in ob: o.select_set(True)
bpy.context.view_layer.objects.active=ob[0]
if len(ob)>1: bpy.ops.object.join()
o=bpy.context.view_layer.objects.active; bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM'); bpy.ops.object.transform_apply(location=True,rotation=True,scale=True); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=.00004); bpy.ops.object.mode_set(mode='OBJECT')
def grab(o):
    me=o.data; nv=len(me.vertices); co=np.empty(nv*3,np.float32); me.vertices.foreach_get('co',co); co=co.reshape(-1,3); return np.stack([co[:,0],co[:,2],-co[:,1]],1).astype(float)
def comps(P,F): e=np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]); w=np.linalg.norm(P[e[:,0]]-P[e[:,1]],axis=1)+1e-9; G=sp.coo_matrix((w,(e[:,0],e[:,1])),shape=(len(P),)*2).tocsr(); return G,cg.connected_components(G,directed=False)[1]
def kinds(P,F):
    G,l=comps(P,F); b=np.bincount(l); od=np.argsort(-b); k=np.zeros(len(P),int); leg=np.full(len(P),-1); i=0
    for c in od:
        ix=l==c; q=P[ix]; lo,hi=q.min(0),q.max(0)
        if c==od[0]: k[ix]=0
        elif c==od[1]: k[ix]=1
        elif lo[1]<-.45: k[ix]=2; leg[ix]=i; i+=1
        elif lo[1]>.41: k[ix]=3
        elif lo[1]>.32 and lo[2]>.17: k[ix]=5 if lo[1]<.3555 else 4
        elif lo[1]>.32 and lo[2]>.12: k[ix]=6
    print('parts',np.bincount(k),'legs',i); return k,leg,G
P=grab(o); me=o.data; F=np.array([p.vertices[:] for p in me.polygons]); k,_,_=kinds(P,F)
# what is under her belt nobody sees: the gown hides it. Without it her arms are free
import bmesh
b=k==0; gone=b&(P[:,1]<.092)&(np.abs(P[:,0])<.088); keepF=(b[F].all(1))&~gone[F].any(1); G,l=comps(P,F[keepF]); top=l[np.where(b&(P[:,1]>.4))[0][0]]; dead=b&(l!=top); print('without',dead.sum(),'points')
bm=bmesh.new(); bm.from_mesh(me); bm.verts.ensure_lookup_table(); bmesh.ops.delete(bm,geom=[bm.verts[i] for i in np.where(dead)[0]],context='VERTS'); bm.to_mesh(me); bm.free(); me.update(); P=grab(o); F=np.array([p.vertices[:] for p in me.polygons]); k,_,_=kinds(P,F)
# her face and her hands stay as they are, the rest gets lighter
g=o.vertex_groups.new(name='less'); less=np.where((k==0)&(P[:,1]>.30)&(P[:,2]>.10)|(k>=4),0,np.where((k==0)&(np.abs(P[:,0])>.085),.35,1.)); less=np.where(k==1,1.,less)
for w in np.unique(less): g.add([int(i) for i in np.where(less==w)[0]],float(w),'REPLACE') if w>0 else None
bpy.context.view_layer.objects.active=o; m=o.modifiers.new('d','DECIMATE'); m.ratio=.50; m.vertex_group='less'; m.use_collapse_triangulate=True; bpy.ops.object.modifier_apply(modifier='d'); m=o.modifiers.new('t','TRIANGULATE'); bpy.ops.object.modifier_apply(modifier='t'); bpy.ops.object.shade_smooth(); me=o.data
P=grab(o); F0=np.array([p.vertices[:] for p in me.polygons]); k,leg,G=kinds(P,F0); nl=len(me.loops); li=np.empty(nl,np.int32); me.loops.foreach_get('vertex_index',li); uv=np.empty(nl*2,np.float32); me.uv_layers.active.data.foreach_get('uv',uv); uv=uv.reshape(-1,2); n=np.empty(len(P)*3,np.float32); me.vertices.foreach_get('normal',n); n=n.reshape(-1,3); Nn=np.stack([n[:,0],n[:,2],-n[:,1]],1).astype(float)
# ---- joints and who moves with whom. 0 body, 1 chest, 2 head, 3 the back, 4+3i.. thigh, shin, needle of leg i, 28 and 29 her arms
W=np.zeros((len(P),2)); B=np.zeros((len(P),2),int); J=[[0,-.08,.05],[0,.135,.105],[0,.312,.125],[0,.02,-.02]]+[[0,0,0]]*24+[[.070,.283,.125],[-.070,.283,.125]]; tips=[]
x,y,z=P.T; ax=np.abs(x); b0=k!=2; h=ss(.305,.328,y); t=ss(.115,.20,y)*(b0); W[:,0]=1
chest=(k!=1)&b0; B[chest]=[0,1]; W[chest]=np.stack([1-t,t],1)[chest]; up=chest&(y>.29); B[up]=[1,2]; W[up]=np.stack([1-h,h],1)[up]; arm=chest&(ax>.060)&(y<.33); a=ss(.058+.012*ss(.19,.25,y),.080+.012*ss(.19,.25,y),ax)
for s,bn in((1,28),(-1,29)): q=arm&(x*s>0)&(y>-.05); B[q]=[1,bn]; W[q]=np.stack([1-a,a],1)[q]
# what belongs to her lower body stays there
q=chest&(y<.10)&(ax<.10)&(np.abs(x)<.075); B[q]=[0,1]; W[q]=np.stack([1-t,t],1)[q]; q=k==1; B[q]=[3,3]
for i in range(8):
    ix=np.where(leg==i)[0]; q=P[ix]; root=ix[np.argmax(-np.hypot(q[:,0],q[:,2]-.05)*(1)-np.abs(q[:,1]+.09)*.8)]; d=cg.dijkstra(G,directed=False,indices=root)[ix]; d/=d.max(); cs=[]; rs=[]; bn=np.linspace(0,1,49)
    for u,v in zip(bn[:-1],bn[1:]):
        s=(d>=u-.012)&(d<v+.012); c=(q[s].min(0)+q[s].max(0))/2 if s.sum()>3 else np.full(3,np.nan); cs.append(c); rs.append(np.median(np.linalg.norm(q[s]-c,axis=1)) if s.sum()>3 else 0)
    rs=np.array(rs); cs=np.array(cs); js=[]
    for f0,f1 in((.15,.30),(.35,.52),(.55,.72)): r0,r1=int(f0*48),int(f1*48); w=rs[r0:r1]-np.min(rs[r0:r1]); w=w**2; ctr=(np.arange(r0,r1)*w).sum()/w.sum(); js.append((np.average(cs[r0:r1],axis=0,weights=w),(ctr+.5)/48))
    tip=q[np.argmin(q[:,1])]; tips.append(tip.tolist()); 
    # the joint is the middle of the ball, so take the points closest to it
    seg=np.zeros(len(ix),int)
    for j,(c,dd) in enumerate(js): seg[d>dd]=j+1; J[4+3*i+j]=c.tolist()
    # thinner between the balls: long, fine legs
    jp=[c for c,_ in js]; ends=[(P[root],jp[0]),(jp[0],jp[1]),(jp[1],jp[2]),(jp[2],tip)]
    for sg,(p0,p1) in enumerate(ends):
        s=seg==sg; ax_=p1-p0; L=np.linalg.norm(ax_); ax_/=L; r_=P[ix[s]]-p0; tt=r_@ax_; rad=r_-tt[:,None]*ax_; u=np.clip(tt/L,0,1); mid=ss(.02,.16,u)*ss(.98,.86,u); f=.80-(.80-(.52,.50,.62,.85)[sg])*mid; P[ix[s]]=p0+tt[:,None]*ax_+rad*f[:,None]
    B[ix]=np.stack([np.where(seg>0,3+3*i+seg,0)]*2,1); W[ix]=[1,0]; print('leg',i,[np.round(c,3).tolist() for c,_ in js],np.bincount(seg))
# ---- the points as the graphics card wants them
key=np.concatenate([li[:,None],np.round(uv*8192).astype(np.int32)],1); _,ix,F=np.unique(key,axis=0,return_index=True,return_inverse=True); F=F.reshape(-1,3); v=li[ix]; V=P[v]; N=Nn[v]/(np.linalg.norm(Nn[v],axis=1)[:,None]+1e-9); U=np.stack([uv[ix,0],1-uv[ix,1]],1); K=k[v]; B,W=B[v],W[v]
# ---- the colours, point by point on the picture
@nb.njit
def raster(F,U,V,K,S):
    pos=np.zeros((S,S,3)); kd=np.full((S,S),-1,np.int64)
    for f in range(len(F)):
        a,b,c=F[f]; x0,y0,x1,y1,x2,y2=U[a,0]*S-.5,U[a,1]*S-.5,U[b,0]*S-.5,U[b,1]*S-.5,U[c,0]*S-.5,U[c,1]*S-.5; d=(x1-x0)*(y2-y0)-(x2-x0)*(y1-y0)
        if abs(d)<1e-12: continue
        for j in range(max(0,int(min(y0,y1,y2))-1),min(S-1,int(max(y0,y1,y2))+2)+1):
            for i in range(max(0,int(min(x0,x1,x2))-1),min(S-1,int(max(x0,x1,x2))+2)+1):
                w1=((i-x0)*(y2-y0)-(x2-x0)*(j-y0))/d; w2=((x1-x0)*(j-y0)-(i-x0)*(y1-y0))/d; w0=1-w1-w2
                if min(w0,w1,w2)<-.001 and (kd[j,i]>=0 or min(w0,w1,w2)<-.9): continue
                pos[j,i]=w0*V[a]+w1*V[b]+w2*V[c]; kd[j,i]=K[a]
    return pos,kd
pos,kd=raster(F.astype(np.int64),U.astype(float),V,K.astype(np.int64),CE); ok=kd>=0; C=np.zeros((CE,CE,3)); c,_=paint(pos[ok],kd[ok],.0007); C[ok]=c; C[~ok]=[.4,.35,.33]
enc=lambda c: np.where(c<.0031308,c*12.92,1.055*np.clip(c,0,1)**(1/2.4)-.055); im=Image.fromarray((np.clip(enc(C),0,1)*255).astype(np.uint8)); im.save('/tmp/starc.png'); part=np.array([0,5,1,2,3,4,2])[K]
nm=Image.open('/home/claude/look/prep/arachne_n.png').convert('RGB'); print('normal map',nm.size); nm=nm.resize((1536,1536),Image.LANCZOS)
R=RayMeshIntersector(trimesh.Trimesh(V,F,process=False)); D=rng.normal(size=(80,3)); D/=np.linalg.norm(D,axis=1)[:,None]; occ=np.zeros(len(V))
for q0 in D:
    q=np.tile(q0,(len(V),1)); sg=np.sign((q*N).sum(1)); sg[sg==0]=1; q=q*sg[:,None]; ww=(q*N).sum(1); l=np.full(len(V),9.); loc,ir,_=R.intersects_location(V+N*.0015,q,multiple_hits=False); l[ir]=np.linalg.norm(loc-(V+N*.0015)[ir],axis=1); occ+=ww*np.clip(1-l/.09,0,1)*2
ao=np.clip(1-occ/len(D),0,1); e=np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]); dv=V[e[:,1]]-V[e[:,0]]; kk=-(dv*N[e[:,0]]).sum(1)/(np.linalg.norm(dv,axis=1)+1e-9); lap=np.zeros(len(V)); cnt=np.zeros(len(V)); np.add.at(lap,e[:,0],kk); np.add.at(cnt,e[:,0],1); edge=np.clip(.5+lap/np.maximum(cnt,1)*1.1,0,1)
cav=np.stack([ao*255,edge*255,part*51,np.full(len(V),255)],1).clip(0,255).astype(np.uint8); sk=np.stack([B[:,0],B[:,1],(W[:,0]*255).round(),(W[:,1]*255).round()],1).astype(np.uint8)
buf=bytearray(); src=open('/home/claude/dragon/tools/look/mouth.py').read(); a=src.index('def view(b,t=None)'); Jx=J; J=dict(asset=dict(version='2.0',generator='star.py'),scene=0,extensionsUsed=['EXT_texture_webp'],nodes=[dict(name='star',mesh=0,extras=dict(joints=np.round(Jx,4).tolist(),tips=np.round(tips,4).tolist()))],meshes=[],accessors=[],bufferViews=[],materials=[],textures=[],images=[],samplers=[{}],scenes=[dict(nodes=[0])]); exec(src[a:src.index("J['materials']=")])
J['materials']=[dict(name='star',pbrMetallicRoughness=dict(metallicFactor=0,roughnessFactor=1),normalTexture=dict(index=image(nm,76)))]
J['meshes']=[dict(name='star',primitives=[dict(attributes=dict(POSITION=acc(V.astype(np.float32),'VEC3',5126,mm=True),NORMAL=acc(N.astype(np.float32),'VEC3',5126),TEXCOORD_0=acc(U.astype(np.float32),'VEC2',5126),_CAV=acc(cav,'VEC4',5121,True),_SK=acc(sk,'VEC4',5121)),indices=acc(F.astype(np.uint16 if len(V)<65535 else np.uint32).ravel(),'SCALAR',5123 if len(V)<65535 else 5125,t=34963),material=0)])]
while len(buf)%4: buf.append(0)
J['buffers']=[dict(byteLength=len(buf))]; j=json.dumps(J,separators=(',',':')).encode(); j+=b' '*(-len(j)%4); open(OUT,'wb').write(b'glTF'+struct.pack('<II',2,28+len(j)+len(buf))+struct.pack('<II',len(j),0x4E4F534A)+j+struct.pack('<II',len(buf),0x004E4942)+bytes(buf)); print(len(F),'tris',len(V),'points ->',round((28+len(j)+len(buf))/1e6,2),'MB'); np.savez('/tmp/star.npz',V=V,F=F,U=U,part=part)
