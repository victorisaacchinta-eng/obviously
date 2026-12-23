# Wrath, near: the Demon Skull with 14,000 triangles, a jaw that moves, and the same skull broken into pieces as thick as a hand. -> public/m/skull.glb
# _cav: r hidden, g edge, b part (0 bone, 1 broken edge that still glows), a how much it goes with the jaw. The hinge is written down in the file
import bpy,numpy as np,json,struct,io,sys,trimesh
from PIL import Image; from trimesh.ray.ray_pyembree import RayMeshIntersector; from scipy.spatial import cKDTree
OUT='/home/claude/dragon/public/m/skull.glb'; WANT=14000; CE=1024; rng=np.random.default_rng(6)
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath='/home/claude/look/prep/wrathB.glb'); hi=[q for q in bpy.context.scene.objects if q.type=='MESH'][0]; bpy.context.view_layer.objects.active=hi; hi.select_set(True); bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
bpy.ops.object.duplicate(); o=bpy.context.view_layer.objects.active; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=.0002); bpy.ops.object.mode_set(mode='OBJECT')
m=o.modifiers.new('d','DECIMATE'); m.ratio=min(1,WANT/sum(len(p.vertices)-2 for p in o.data.polygons)); m.use_collapse_triangulate=True; bpy.ops.object.modifier_apply(modifier='d'); m=o.modifiers.new('t','TRIANGULATE'); bpy.ops.object.modifier_apply(modifier='t'); bpy.ops.object.shade_smooth()
while o.data.uv_layers: o.data.uv_layers.remove(o.data.uv_layers[0])
o.data.uv_layers.new(name='u'); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=np.radians(62),island_margin=.003,area_weight=.2,correct_aspect=False,scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT')
mats=[x for x in hi.data.materials if x]; 
for mt_ in mats:
    nt=mt_.node_tree; bs=[x for x in nt.nodes if x.type=='BSDF_PRINCIPLED'][0]
    for s_ in('Metallic','Roughness'):
        for l in list(bs.inputs[s_].links): nt.links.remove(l)
    bs.inputs['Metallic'].default_value=0
o.data.materials.clear(); mt=bpy.data.materials.new('low'); mt.use_nodes=True; o.data.materials.append(mt); sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.device='CPU'; sc.cycles.samples=2; bk=sc.render.bake; bk.use_selected_to_active=True; bk.cage_extrusion=.008; bk.max_ray_distance=.02; bk.margin=6; bk.use_pass_direct=bk.use_pass_indirect=False; bk.use_pass_color=True
for t in('NORMAL','DIFFUSE'):
    im=bpy.data.images.new(t,CE,CE,alpha=False); im.colorspace_settings.name='sRGB' if t=='DIFFUSE' else 'Non-Color'; tx=mt.node_tree.nodes.new('ShaderNodeTexImage'); tx.image=im; mt.node_tree.nodes.active=tx; bpy.ops.object.select_all(action='DESELECT'); hi.select_set(True); o.select_set(True); bpy.context.view_layer.objects.active=o; bpy.ops.object.bake(type=t)
def px(n): i=bpy.data.images[n]; a=np.empty(i.size[0]*i.size[1]*4,np.float32); i.pixels.foreach_get(a); return Image.fromarray((np.clip(a.reshape(i.size[1],i.size[0],4)[::-1,:,:3],0,1)*255).astype(np.uint8))
SC,SN=px('DIFFUSE'),px('NORMAL'); me=o.data; nv=len(me.vertices); co=np.empty(nv*3,np.float32); me.vertices.foreach_get('co',co); co=co.reshape(-1,3); nl=len(me.loops); li=np.empty(nl,np.int32); me.loops.foreach_get('vertex_index',li); uv=np.empty(nl*2,np.float32); me.uv_layers.active.data.foreach_get('uv',uv); uv=uv.reshape(-1,2); vn=np.empty(nv*3,np.float32); me.vertices.foreach_get('normal',vn); vn=vn.reshape(-1,3)
key=np.concatenate([li[:,None],np.round(uv*8192).astype(np.int32)],1); _,ix,F=np.unique(key,axis=0,return_index=True,return_inverse=True); F=F.reshape(-1,3); T=lambda a: a[:,[0,2,1]]*[1,1,-1]; V=T(co)[li[ix]]; N=T(vn)[li[ix]]; N/=np.linalg.norm(N,axis=1)[:,None]+1e-9; U=np.stack([uv[ix,0],1-uv[ix,1]],1); lo,hi_=V.min(0),V.max(0); print('box',lo.round(3),hi_.round(3))
# the jaw: everything under the line of the teeth, in front of the joint. No bone bends, so it is all or nothing, with a short soft place at the joint
H=np.array([0,-.115,.095]); d=V-H; th=np.degrees(np.arctan2(d[:,1],d[:,2])); front=d[:,2]>-.02; cut=-26.; w=np.where(front&(th<cut)&(np.abs(V[:,0])<.21),1.,0.); w*=np.clip((d[:,2]+.02)/.05,0,1)
R=RayMeshIntersector(trimesh.Trimesh(V,F,process=False)); D=rng.normal(size=(96,3)); D/=np.linalg.norm(D,axis=1)[:,None]; occ=np.zeros(len(V))
for q0 in D:
    q=np.tile(q0,(len(V),1)); sg=np.sign((q*N).sum(1)); sg[sg==0]=1; q=q*sg[:,None]; ww=(q*N).sum(1); l=np.full(len(V),9.); loc,ir,_=R.intersects_location(V+N*.003,q,multiple_hits=False); l[ir]=np.linalg.norm(loc-(V+N*.003)[ir],axis=1); occ+=ww*np.clip(1-l/.35,0,1)*2
ao=np.clip(1-occ/len(D),0,1); e=np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]); lap=np.zeros(len(V)); cnt=np.zeros(len(V)); dv=V[e[:,1]]-V[e[:,0]]; k=-(dv*N[e[:,0]]).sum(1)/(np.linalg.norm(dv,axis=1)+1e-9); np.add.at(lap,e[:,0],k); np.add.at(cnt,e[:,0],1); edge=np.clip(.5+lap/np.maximum(cnt,1)*1.1,0,1)
cavf=lambda a,g,b,w: np.stack([a*255,g*255,b*51,w*255],1).clip(0,255).astype(np.uint8)
meshes=[('skull',V,N,U,cavf(ao,edge,np.zeros(len(V)),w),F,dict(hinge=H.tolist()))]
# the pieces: every triangle goes to the nearest of 13 points, with a torn border. The broken edge is as thick as a hand
P0=V[rng.choice(len(V),1)]; 
while len(P0)<13: dd=cKDTree(P0).query(V)[0]; P0=np.concatenate([P0,V[[np.argmax(dd*rng.uniform(.75,1,len(V)))]]])
c=V[F].mean(1); j=np.stack([np.sin(c[:,1]*47+c[:,2]*31),np.sin(c[:,2]*41+c[:,0]*37),np.sin(c[:,0]*43+c[:,1]*29)],1)*.022; cell=cKDTree(P0).query(c+j)[1]; TH=.03
W=trimesh.Trimesh(V,F,process=False); wid=cKDTree(np.unique(V.round(4),axis=0)).query(V)[1]
for i in range(13):
    f=F[cell==i]
    if len(f)<30: continue
    us,inv=np.unique(f,return_inverse=True); f2=inv.reshape(-1,3); v,n,u=V[us],N[us],U[us]; a=ao[us]; g=edge[us]; m_=v.mean(0); vi=v-n*TH; b=np.concatenate([f2[:,[0,1]],f2[:,[1,2]],f2[:,[2,0]]]); kk=np.sort(wid[us][b],1); _,first,count=np.unique(kk,axis=0,return_index=True,return_counts=True); rim=b[first[count==1]]
    vv=[v]; nn=[n]; uu=[u]; cc=[cavf(a,g,np.zeros(len(v)),np.ones(len(v)))]; ff=[f2]; o_=len(v)
    A,B=rim[:,0],rim[:,1]; quad=np.stack([v[A],v[B],vi[B],vi[A]],1); qn=np.cross(quad[:,1]-quad[:,0],quad[:,3]-quad[:,0]); qn/=np.linalg.norm(qn,axis=1)[:,None]+1e-9; vv.append(quad.reshape(-1,3)); nn.append(np.repeat(qn,4,0)); uu.append(np.stack([u[A],u[B],u[B],u[A]],1).reshape(-1,2)); cc.append(cavf(np.full(len(rim)*4,.8),np.full(len(rim)*4,.6),np.ones(len(rim)*4),np.ones(len(rim)*4))); q=np.arange(len(rim))*4+o_; ff+= [np.stack([q,q+1,q+2],1),np.stack([q,q+2,q+3],1)]
    meshes.append((f'c{i}',np.concatenate(vv)-m_,np.concatenate(nn),np.concatenate(uu),np.concatenate(cc),np.concatenate(ff),dict(at=m_.tolist(),r=float(np.linalg.norm(v-m_,axis=1).max()))))
buf=bytearray(); J=dict(asset=dict(version='2.0',generator='wrath.py'),scene=0,extensionsUsed=['EXT_texture_webp'],nodes=[],meshes=[],accessors=[],bufferViews=[],materials=[],textures=[],images=[],samplers=[{}],scenes=[dict(nodes=[])])
def view(b,t=None):
    while len(buf)%4: buf.append(0)
    v=dict(buffer=0,byteOffset=len(buf),byteLength=len(b))
    if t: v['target']=t
    J['bufferViews'].append(v); buf.extend(b); return len(J['bufferViews'])-1
def acc(a,ty,ct,norm=False,t=34962,mm=False):
    x=dict(bufferView=view(a.tobytes(),t),componentType=ct,count=len(a) if ty!='SCALAR' else a.size,type=ty)
    if norm: x['normalized']=True
    if mm: x['min']=a.min(0).tolist(); x['max']=a.max(0).tolist()
    J['accessors'].append(x); return len(J['accessors'])-1
def image(im,q): f=io.BytesIO(); im.save(f,'WEBP',quality=q,method=6); J['images'].append(dict(bufferView=view(f.getvalue()),mimeType='image/webp')); J['textures'].append(dict(sampler=0,extensions=dict(EXT_texture_webp=dict(source=len(J['images'])-1)))); print('picture',len(f.getvalue())//1024,'kB'); return len(J['textures'])-1
J['materials']=[dict(name='bone',pbrMetallicRoughness=dict(baseColorTexture=dict(index=image(SC,84)),metallicFactor=0,roughnessFactor=.7),normalTexture=dict(index=image(SN,80)))]
for n,V_,N_,U_,C_,F_,x in meshes: J['meshes'].append(dict(name=n,primitives=[dict(attributes=dict(POSITION=acc(V_.astype(np.float32),'VEC3',5126,mm=True),NORMAL=acc(N_.astype(np.float32),'VEC3',5126),TEXCOORD_0=acc(U_.astype(np.float32),'VEC2',5126),_CAV=acc(C_,'VEC4',5121,True)),indices=acc(F_.astype(np.uint16).ravel(),'SCALAR',5123,t=34963),material=0)])); J['nodes'].append(dict(name=n,mesh=len(J['meshes'])-1,extras=x)); J['scenes'][0]['nodes'].append(len(J['nodes'])-1); print(n,len(F_),'tris')
while len(buf)%4: buf.append(0)
J['buffers']=[dict(byteLength=len(buf))]; j=json.dumps(J,separators=(',',':')).encode(); j+=b' '*(-len(j)%4); open(OUT,'wb').write(b'glTF'+struct.pack('<II',2,28+len(j)+len(buf))+struct.pack('<II',len(j),0x4E4F534A)+j+struct.pack('<II',len(buf),0x004E4942)+bytes(buf)); print('->',round((28+len(j)+len(buf))/1e6,2),'MB')
