# Greed, near: the Mimic with 18,000 triangles, its own pictures, and a jaw that can move. -> public/m/mimic.glb
# _cav: r hidden, g edge, b part (0 wood, 1 metal, 2 flesh, 3 teeth), a how much it goes with the lid. One unit wide, lid open. The hinge is written down in the file
import bpy,numpy as np,json,struct,io,sys,trimesh
from PIL import Image; from trimesh.ray.ray_pyembree import RayMeshIntersector
OUT='/home/claude/dragon/public/m/mimic.glb'; WANT=18000; rng=np.random.default_rng(2)
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath='/home/claude/look/prep/greedB.glb'); o=[q for q in bpy.context.scene.objects if q.type=='MESH'][0]; bpy.context.view_layer.objects.active=o; o.select_set(True); bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
hi=o; bpy.ops.object.duplicate(); o=bpy.context.view_layer.objects.active
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=.0002); bpy.ops.object.mode_set(mode='OBJECT')
m=o.modifiers.new('d','DECIMATE'); m.ratio=WANT/sum(len(p.vertices)-2 for p in o.data.polygons); m.use_collapse_triangulate=True; bpy.ops.object.modifier_apply(modifier='d'); m=o.modifiers.new('t','TRIANGULATE'); bpy.ops.object.modifier_apply(modifier='t'); bpy.ops.object.shade_smooth()
# a clean sheet, and the pictures of the full model on it
while o.data.uv_layers: o.data.uv_layers.remove(o.data.uv_layers[0])
o.data.uv_layers.new(name='u'); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=np.radians(62),island_margin=.003,area_weight=.2,correct_aspect=False,scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT')
nt=hi.data.materials[0].node_tree; bs=[x for x in nt.nodes if x.type=='BSDF_PRINCIPLED'][0]
for s_ in('Metallic','Roughness'):
    for l in list(bs.inputs[s_].links): nt.links.remove(l)
bs.inputs['Metallic'].default_value=0
o.data.materials.clear(); mt=bpy.data.materials.new('low'); mt.use_nodes=True; o.data.materials.append(mt); CE=2048; sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.device='CPU'; sc.cycles.samples=2; bk=sc.render.bake; bk.use_selected_to_active=True; bk.cage_extrusion=.008; bk.max_ray_distance=.02; bk.margin=6; bk.use_pass_direct=bk.use_pass_indirect=False; bk.use_pass_color=True
for t in('NORMAL','DIFFUSE'):
    im=bpy.data.images.new(t,CE,CE,alpha=False); im.colorspace_settings.name='sRGB' if t=='DIFFUSE' else 'Non-Color'; tx=mt.node_tree.nodes.new('ShaderNodeTexImage'); tx.image=im; mt.node_tree.nodes.active=tx; bpy.ops.object.select_all(action='DESELECT'); hi.select_set(True); o.select_set(True); bpy.context.view_layer.objects.active=o; bpy.ops.object.bake(type=t)
def px(n): i=bpy.data.images[n]; a=np.empty(i.size[0]*i.size[1]*4,np.float32); i.pixels.foreach_get(a); return Image.fromarray((np.clip(a.reshape(i.size[1],i.size[0],4)[::-1,:,:3],0,1)*255).astype(np.uint8))
SC,SN=px('DIFFUSE'),px('NORMAL'); me=o.data; nv=len(me.vertices); co=np.empty(nv*3,np.float32); me.vertices.foreach_get('co',co); co=co.reshape(-1,3); nl=len(me.loops); li=np.empty(nl,np.int32); me.loops.foreach_get('vertex_index',li); uv=np.empty(nl*2,np.float32); me.uv_layers.active.data.foreach_get('uv',uv); uv=uv.reshape(-1,2)
vn=np.empty(nv*3,np.float32); me.vertices.foreach_get('normal',vn); vn=vn.reshape(-1,3)
key=np.concatenate([li[:,None],np.round(uv*8192).astype(np.int32)],1); _,ix,F=np.unique(key,axis=0,return_index=True,return_inverse=True); F=F.reshape(-1,3); T=lambda a: a[:,[0,2,1]]*[1,1,-1]
V=T(co)[li[ix]]; N=T(vn)[li[ix]]; U=np.stack([uv[ix,0],1-uv[ix,1]],1)
# which part: by the colour in the middle of each face
C=np.asarray(SC).astype(float)/255; fu=U[F].mean(1)%1; c=C[(fu[:,1]*2047).astype(int),(fu[:,0]*2047).astype(int)]; r,g,b=c.T; mx,mn=c.max(1),c.min(1); s=(mx-mn)/(mx+1e-6)
part=np.where((s<.22)|(b>=r),1,np.where((b>g*1.02)&(r>.35),2,np.where((g>.42)&(r>.5),3,0))); print('faces per part',np.bincount(part,minlength=4))
vote=np.zeros((len(V),4)); [np.add.at(vote,(F[:,i],part),1) for i in range(3)]; reg=vote.argmax(1)
# the hinge: the back edge of the box. Everything above it, seen from there, turns with the lid. Flesh bends
H=np.array([0,-.112,-.128]); d=V-H; th=np.degrees(np.arctan2(d[:,1],d[:,2])); th=np.where(th<-90,180,th); w=np.clip((th-20)/45,0,1); w=w*w*(3-2*w); hard=(reg<2); w=np.where(hard,(th>45).astype(float),w); w[d[:,1]<.012]=0; print('lid opens',np.percentile(th[(reg==0)&(th>45)],[2,50,98]).round())
R=RayMeshIntersector(trimesh.Trimesh(V,F,process=False)); D=rng.normal(size=(96,3)); D/=np.linalg.norm(D,axis=1)[:,None]; occ=np.zeros(len(V)); Nn=N/(np.linalg.norm(N,axis=1)[:,None]+1e-9)
for q0 in D:
    q=np.tile(q0,(len(V),1)); sg=np.sign((q*Nn).sum(1)); sg[sg==0]=1; q=q*sg[:,None]; ww=(q*Nn).sum(1); l=np.full(len(V),9.); loc,ir,_=R.intersects_location(V+Nn*.003,q,multiple_hits=False); l[ir]=np.linalg.norm(loc-(V+Nn*.003)[ir],axis=1); occ+=ww*np.clip(1-l/.35,0,1)*2
ao=np.clip(1-occ/len(D),0,1); e=np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]); lap=np.zeros(len(V)); cnt=np.zeros(len(V)); dv=V[e[:,1]]-V[e[:,0]]; k=-(dv*Nn[e[:,0]]).sum(1)/(np.linalg.norm(dv,axis=1)+1e-9); np.add.at(lap,e[:,0],k); np.add.at(cnt,e[:,0],1); edge=np.clip(.5+lap/np.maximum(cnt,1)*1.1,0,1)
cav=np.stack([ao*255,edge*255,reg*51,w*255],1).clip(0,255).astype(np.uint8)
buf=bytearray(); J=dict(asset=dict(version='2.0',generator='greed.py'),scene=0,extensionsUsed=['EXT_texture_webp'],nodes=[dict(name='mimic',mesh=0,extras=dict(hinge=H.tolist()))],meshes=[],accessors=[],bufferViews=[],materials=[],textures=[],images=[],samplers=[{}],scenes=[dict(nodes=[0])])
def view(b,t=None):
    while len(buf)%4: buf.append(0)
    v=dict(buffer=0,byteOffset=len(buf),byteLength=len(b)); 
    if t: v['target']=t
    J['bufferViews'].append(v); buf.extend(b); return len(J['bufferViews'])-1
def acc(a,ty,ct,norm=False,t=34962,mm=False):
    x=dict(bufferView=view(a.tobytes(),t),componentType=ct,count=len(a) if ty!='SCALAR' else a.size,type=ty)
    if norm: x['normalized']=True
    if mm: x['min']=a.min(0).tolist(); x['max']=a.max(0).tolist()
    J['accessors'].append(x); return len(J['accessors'])-1
def image(im,q): f=io.BytesIO(); im.save(f,'WEBP',quality=q,method=6); J['images'].append(dict(bufferView=view(f.getvalue()),mimeType='image/webp')); J['textures'].append(dict(sampler=0,extensions=dict(EXT_texture_webp=dict(source=len(J['images'])-1)))); print('picture',len(f.getvalue())//1024,'kB'); return len(J['textures'])-1
J['materials']=[dict(name='mimic',pbrMetallicRoughness=dict(baseColorTexture=dict(index=image(SC.resize((1024,1024),Image.LANCZOS),84)),metallicFactor=0,roughnessFactor=.7),normalTexture=dict(index=image(SN,78)))]
J['meshes']=[dict(name='mimic',primitives=[dict(attributes=dict(POSITION=acc(V.astype(np.float32),'VEC3',5126,mm=True),NORMAL=acc(Nn.astype(np.float32),'VEC3',5126),TEXCOORD_0=acc(U.astype(np.float32),'VEC2',5126),_CAV=acc(cav,'VEC4',5121,True)),indices=acc(F.astype(np.uint16 if len(V)<65535 else np.uint32).ravel(),'SCALAR',5123 if len(V)<65535 else 5125,t=34963),material=0)])]
while len(buf)%4: buf.append(0)
J['buffers']=[dict(byteLength=len(buf))]; j=json.dumps(J,separators=(',',':')).encode(); j+=b' '*(-len(j)%4); open(OUT,'wb').write(b'glTF'+struct.pack('<II',2,28+len(j)+len(buf))+struct.pack('<II',len(j),0x4E4F534A)+j+struct.pack('<II',len(buf),0x004E4942)+bytes(buf)); print(len(F),'tris',len(V),'points',V.min(0).round(2),V.max(0).round(2),'->',round((28+len(j)+len(buf))/1e6,2),'MB')
