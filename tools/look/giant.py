# the giant that sleeps under the hill: the crocodile scan by Jeffrey Tuhtan (CC BY 4.0), 150 m long, most of it under the snow.
# Only what looks out is kept. -> public/m/giant.glb and src/giant.json (its height every 6 m, so that no tree grows inside it)
import bpy,numpy as np,json,struct,io,os,trimesh,sys
from PIL import Image; from trimesh.ray.ray_pyembree import RayMeshIntersector
OUT='/home/claude/dragon/public/m/giant.glb'; rng=np.random.default_rng(3); S,YAW,PITCH,C=120.,-1.0,.17,np.array([-86.,14.,38.])
def top(x,z): # Hill.top in dragon.ts, without the small waves
    u=x/74; w=z/58; b=46*np.exp(-(u*u+w*w)); s=(x+78)/52; v=(z-26)/36; q=7*np.exp(-(s**4*.6+v*v)); return b+q*(1-np.exp(-(u*u+w*w))*.7)-1.5
def load(want):
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath='/home/claude/look/prep/croc.glb'); o=[q for q in bpy.context.scene.objects if q.type=='MESH'][0]; bpy.context.view_layer.objects.active=o; o.select_set(True); bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
    M=bpy.data.objects[o.name]; me=o.data; co=np.empty(len(me.vertices)*3,np.float32); me.vertices.foreach_get('co',co); co=co.reshape(-1,3); P=np.stack([co[:,0],co[:,2],-co[:,1]],1)*S
    cp,sp=np.cos(PITCH),np.sin(PITCH); P=np.stack([P[:,0],P[:,1]*cp+P[:,2]*sp,-P[:,1]*sp+P[:,2]*cp],1); cy,sy=np.cos(YAW),np.sin(YAW); P=np.stack([P[:,0]*cy+P[:,2]*sy,P[:,1],-P[:,0]*sy+P[:,2]*cy],1)+C
    # what is deep in the snow goes, the open neck too
    deep=P[:,1]<top(P[:,0],P[:,2])-3.5; z0=-co[:,1]; back=z0<-.40; bad=deep|back
    import bmesh; bm=bmesh.new(); bm.from_mesh(me); bm.verts.ensure_lookup_table(); bmesh.ops.delete(bm,geom=[v for v in bm.verts if bad[v.index]],context='VERTS'); bm.to_mesh(me); bm.free()
    n=sum(len(p.vertices)-2 for p in me.polygons); print('left',n)
    if want<n: m=o.modifiers.new('d','DECIMATE'); m.ratio=want/n; m.use_collapse_triangulate=True; bpy.ops.object.modifier_apply(modifier='d')
    m=o.modifiers.new('t','TRIANGULATE'); bpy.ops.object.modifier_apply(modifier='t'); me=o.data; nl=len(me.loops); nv=len(me.vertices); co=np.empty(nv*3,np.float32); me.vertices.foreach_get('co',co); co=co.reshape(-1,3); no=np.empty(nv*3,np.float32); me.vertices.foreach_get('normal',no); no=no.reshape(-1,3); li=np.empty(nl,np.int32); me.loops.foreach_get('vertex_index',li); uv=np.empty(nl*2,np.float32); me.uv_layers.active.data.foreach_get('uv',uv); uv=uv.reshape(-1,2); im={x.image.name:x.image for x in o.data.materials[0].node_tree.nodes if x.type=='TEX_IMAGE'}
    def T(a,k,t): p=np.stack([a[:,0],a[:,2],-a[:,1]],1)*k; p=np.stack([p[:,0],p[:,1]*cp+p[:,2]*sp,-p[:,1]*sp+p[:,2]*cp],1); return np.stack([p[:,0]*cy+p[:,2]*sy,p[:,1],-p[:,0]*sy+p[:,2]*cy],1)+t
    P=T(co,S,C); N=T(no,1,0*C); key=np.concatenate([li[:,None],np.round(uv*4096).astype(np.int32)],1); _,ix,inv=np.unique(key,axis=0,return_index=True,return_inverse=True); return P[li[ix]],N[li[ix]],np.stack([uv[ix,0],1-uv[ix,1]],1),inv.reshape(-1,3),im
def ao(V,N,F):
    R=RayMeshIntersector(trimesh.Trimesh(V,F,process=False)); D=rng.normal(size=(72,3)); D/=np.linalg.norm(D,axis=1)[:,None]; oc=np.zeros(len(V)); N=N/(np.linalg.norm(N,axis=1)[:,None]+1e-9)
    for d in D: q=np.tile(d,(len(V),1)); s=np.sign((q*N).sum(1)); s[s==0]=1; q=q*s[:,None]; w=(q*N).sum(1); l=np.full(len(V),999.); lo,ir,_=R.intersects_location(V+N*.25,q,multiple_hits=False); l[ir]=np.linalg.norm(lo-(V+N*.25)[ir],axis=1); oc+=w*np.clip(1-l/16,0,1)*2
    a=np.clip(1-oc/len(D),0,1); return np.stack([a*255,np.full(len(V),128.),np.zeros(len(V)),np.full(len(V),255.)],1).astype(np.uint8),N
A=load(15000); B=load(2800); im=B[4]
# the grid of heights
R=RayMeshIntersector(trimesh.Trimesh(A[0],A[3],process=False)); X0,Z0,ST,NX,NZ=-156,-24,6,24,24; gx,gz=np.meshgrid(X0+np.arange(NX)*ST,Z0+np.arange(NZ)*ST); O=np.stack([gx.ravel(),np.full(gx.size,200.),gz.ravel()],1); g=np.zeros(len(O)); lo,ir,_=R.intersects_location(O,np.tile([0,-1.,0],(len(O),1)),multiple_hits=False); g[ir]=lo[:,1]; h=top(gx.ravel(),gz.ravel()); over=np.where(g>h+.4,g,0)
print('looks out at',(over>0).sum(),'of',len(over),'places, x from',gx.ravel()[over>0].min(),'to',gx.ravel()[over>0].max(),'highest over the snow',round((over-h)[over>0].max(),1))
def tip(px,pz): lo,_,_=R.intersects_location(np.array([[px,200.,pz]]),np.array([[0,-1.,0]]),multiple_hits=False); return lo[0] if len(lo) else None
f=np.array([np.sin(YAW),0,np.cos(YAW)]); r_=np.array([f[2],0,-f[0]]); nos=[]
for s in(-1,1): p=C+f*S*.452+r_*s*S*.028; q=tip(p[0],p[2]); nos.append([round(float(v),2) for v in (q if q is not None else [p[0],20,p[2]])])
if abs(nos[0][1]-nos[1][1])>4: h_=max(nos,key=lambda q:q[1]); nos=[h_,[round(h_[0]-r_[0]*2.6,2),h_[1]-.4,round(h_[2]-r_[2]*2.6,2)]]
json.dump(dict(x0=X0,z0=Z0,step=ST,nx=NX,nz=NZ,h=[int(round(v*10)) for v in over],nose=nos),open('/home/claude/dragon/src/giant.json','w'),separators=(',',':')); print('nose',nos)
def px(i,sz): a=np.empty(i.size[0]*i.size[1]*4,np.float32); i.pixels.foreach_get(a); return Image.fromarray((np.clip(a.reshape(i.size[1],i.size[0],4)[::-1,:,:3],0,1)*255).astype(np.uint8)).resize((sz,sz),Image.LANCZOS)
print(list(im)); I={('c' if '_c' in k else 'n' if '_n' in k else 'o'):px(v,2048 if '_c' in k or '_n' in k else 512) for k,v in im.items()}
buf=bytearray(); J=dict(asset=dict(version='2.0',generator='giant.py'),scene=0,extensionsUsed=['EXT_texture_webp'],nodes=[],meshes=[],accessors=[],bufferViews=[],materials=[],textures=[],images=[],samplers=[{}],scenes=[dict(nodes=[])])
def view_(b,t=None):
    while len(buf)%4: buf.append(0)
    v=dict(buffer=0,byteOffset=len(buf),byteLength=len(b)); 
    if t: v['target']=t
    J['bufferViews'].append(v); buf.extend(b); return len(J['bufferViews'])-1
def acc(a,ty,ct,norm=False,t=34962,mm=False):
    x=dict(bufferView=view_(a.tobytes(),t),componentType=ct,count=len(a),type=ty)
    if norm: x['normalized']=True
    if mm: x['min']=a.min(0).tolist(); x['max']=a.max(0).tolist()
    J['accessors'].append(x); return len(J['accessors'])-1
def image(i,q): o=io.BytesIO(); i.save(o,'WEBP',quality=q,method=6); J['images'].append(dict(bufferView=view_(o.getvalue()),mimeType='image/webp')); J['textures'].append(dict(sampler=0,extensions=dict(EXT_texture_webp=dict(source=len(J['images'])-1)))); return len(J['textures'])-1
mt=dict(name='giant',pbrMetallicRoughness=dict(baseColorTexture=dict(index=image(I['c'],72)),metallicFactor=0,roughnessFactor=.85)); 
if 'n' in I: mt['normalTexture']=dict(index=image(I['n'],70))
J['materials']=[mt]
for name,(V,N,U,F,_) in (('near',A),('far',B)):
    cav,N=ao(V,N,F); J['meshes'].append(dict(name=name,primitives=[dict(attributes=dict(POSITION=acc(V.astype(np.float32),'VEC3',5126,mm=True),NORMAL=acc(N.astype(np.float32),'VEC3',5126),TEXCOORD_0=acc(U.astype(np.float32),'VEC2',5126),_CAV=acc(cav,'VEC4',5121,True)),indices=acc(F.astype(np.uint16).ravel(),'SCALAR',5123,t=34963),material=0)])); J['nodes'].append(dict(name=name,mesh=len(J['meshes'])-1)); J['scenes'][0]['nodes'].append(len(J['nodes'])-1); print(name,len(F),'tris',V.min(0).round(),V.max(0).round())
while len(buf)%4: buf.append(0)
J['buffers']=[dict(byteLength=len(buf))]; j=json.dumps(J,separators=(',',':')).encode(); j+=b' '*(-len(j)%4); open(OUT,'wb').write(b'glTF'+struct.pack('<II',2,28+len(j)+len(buf))+struct.pack('<II',len(j),0x4E4F534A)+j+struct.pack('<II',len(buf),0x004E4942)+bytes(buf)); print(round(os.path.getsize(OUT)/1e6,2),'MB')
np.save('/tmp/giant_over.npy',np.stack([gx.ravel(),gz.ravel(),over,h],1))
