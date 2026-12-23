# three scanned rocks, each in three sizes of detail, one file. -> public/m/rocks.glb  (Poly Haven, CC0)
import bpy,numpy as np,trimesh,json,struct,io,os,re
from PIL import Image
from trimesh.ray.ray_pyembree import RayMeshIntersector
OUT='/home/claude/dragon/public/m/rocks.glb'; SRC=['namaqualand_boulder_03','namaqualand_boulder_05','rock_09']; T=(1100,330,90); S=640
rng=np.random.default_rng(3); D=rng.normal(size=(96,3)); D/=np.linalg.norm(D,axis=1)[:,None]; buf=bytearray()
J=dict(asset=dict(version='2.0',generator='rocks.py'),scene=0,extensionsUsed=['EXT_texture_webp'],nodes=[],meshes=[],accessors=[],bufferViews=[],materials=[],textures=[],images=[],samplers=[{}],scenes=[dict(nodes=[])])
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
def image(im,q): b=io.BytesIO(); im.save(b,'WEBP',quality=q,method=6); J['images'].append(dict(bufferView=view(b.getvalue()),mimeType='image/webp')); J['textures'].append(dict(sampler=0,extensions=dict(EXT_texture_webp=dict(source=len(J['images'])-1)))); return len(J['textures'])-1
for r,name in enumerate(SRC):
    d=f'ph/model/{name}/textures'; f=os.listdir(d); dif=[x for x in f if 'diff' in x][0]; nor=[x for x in f if 'nor' in x][0]
    J['materials'].append(dict(name=f'rock{r}',pbrMetallicRoughness=dict(baseColorTexture=dict(index=image(Image.open(f'{d}/{dif}').convert('RGB').resize((S,S),3),82)),metallicFactor=0,roughnessFactor=.9),normalTexture=dict(index=image(Image.open(f'{d}/{nor}').convert('RGB').resize((S,S),3),82))))
    for l,want in enumerate(T):
        bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=f'ph/model/{name}/{name}.gltf'); o=[q for q in bpy.context.scene.objects if q.type=='MESH'][0]; bpy.context.view_layer.objects.active=o; o.select_set(True); bpy.ops.object.transform_apply(location=True,rotation=True,scale=True); n0=sum(len(p.vertices)-2 for p in o.data.polygons)
        w=o.modifiers.new('w','WELD'); w.merge_threshold=1e-5; bpy.ops.object.modifier_apply(modifier='w'); m=o.modifiers.new('d','DECIMATE'); m.ratio=want/n0; m.use_collapse_triangulate=True; bpy.ops.object.modifier_apply(modifier='d'); m=o.modifiers.new('t','TRIANGULATE'); bpy.ops.object.modifier_apply(modifier='t'); [setattr(p,'use_smooth',True) for p in o.data.polygons]
        me=o.data; nv=len(me.vertices); co=np.empty(nv*3,np.float32); me.vertices.foreach_get('co',co); co=co.reshape(-1,3)[:,[0,2,1]]*[1,1,-1]; nl=len(me.loops); li=np.empty(nl,np.int32); me.loops.foreach_get('vertex_index',li); uv=np.empty(nl*2,np.float32); me.uv_layers.active.data.foreach_get('uv',uv); uv=uv.reshape(-1,2); F=li.reshape(-1,3)
        lo,hi=co.min(0),co.max(0); k=2/max(hi[0]-lo[0],hi[2]-lo[2]); c=(lo+hi)/2; P=(co-[c[0],lo[1]+(hi[1]-lo[1])*.28,c[2]])*k; fn=np.cross(P[F[:,1]]-P[F[:,0]],P[F[:,2]]-P[F[:,0]]); N=np.zeros_like(P); [np.add.at(N,F[:,i],fn) for i in range(3)]; N/=np.linalg.norm(N,axis=1)[:,None]+1e-9
        R=RayMeshIntersector(trimesh.Trimesh(P,F,process=False)); occ=np.zeros(len(P))
        for q in D: qq=np.tile(q,(len(P),1)); s=np.sign((qq*N).sum(1)); s[s==0]=1; qq=qq*s[:,None]; w=(qq*N).sum(1); L=np.full(len(P),9.); loc,ir,_=R.intersects_location(P+N*.01,qq,multiple_hits=False); L[ir]=np.linalg.norm(loc-(P+N*.01)[ir],axis=1); occ+=w*np.clip(1-L/.6,0,1)*2
        ao=np.clip(1-occ/len(D),0,1)*np.clip(.55+(P[:,1]+.1)*1.2,.35,1); E=np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]); e=P[E[:,1]]-P[E[:,0]]; Le=np.linalg.norm(e,axis=1)+1e-9; cu=np.zeros(len(P)); cn=np.zeros(len(P)); np.add.at(cu,E[:,0],-(e*N[E[:,0]]).sum(1)/Le); np.add.at(cn,E[:,0],1); sh=np.clip(.5+cu/(cn+1e-9)*1.3,0,1)
        key=np.concatenate([li[:,None],np.round(uv*4096).astype(np.int32)],1); _,ix,inv=np.unique(key,axis=0,return_index=True,return_inverse=True); inv=inv.reshape(-1); v=li[ix]; cav=np.stack([ao[v]*255,sh[v]*255,np.zeros(len(v)),np.full(len(v),255)],1).astype(np.uint8); u=uv[ix].copy(); u[:,1]=1-u[:,1]
        J['meshes'].append(dict(name=f'r{r}_{l}',primitives=[dict(attributes=dict(POSITION=acc(P[v].astype(np.float32),'VEC3',5126,mm=True),NORMAL=acc(N[v].astype(np.float32),'VEC3',5126),TEXCOORD_0=acc(u.astype(np.float32),'VEC2',5126),_CAV=acc(cav,'VEC4',5121,True)),indices=acc(inv.astype(np.uint16),'SCALAR',5123,t=34963),material=r)])); J['nodes'].append(dict(name=f'r{r}_{l}',mesh=len(J['meshes'])-1)); J['scenes'][0]['nodes'].append(len(J['nodes'])-1); print(name,l,len(F),'tris',len(v),'points h',round(float(np.ptp(P[:,1])),2))
while len(buf)%4: buf.append(0)
J['buffers']=[dict(byteLength=len(buf))]; j=json.dumps(J,separators=(',',':')).encode(); j+=b' '*(-len(j)%4); open(OUT,'wb').write(b'glTF'+struct.pack('<II',2,28+len(j)+len(buf))+struct.pack('<II',len(j),0x4E4F534A)+j+struct.pack('<II',len(buf),0x004E4942)+bytes(buf)); print(round(os.path.getsize(OUT)/1e6,2),'MB')
