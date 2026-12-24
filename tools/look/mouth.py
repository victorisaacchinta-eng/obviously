# The cave that is a mouth: "Screaming Mouth Sculpt" by POLYCOSM (CC BY 4.0), 654,000 triangles down to 15,000, its fine shape kept as a picture. -> public/m/mouth.glb
# One unit wide, looking along +z, y=0 is the middle of the open mouth. _cav: r hidden, g edge, b part (0 skin, 1 teeth, 2 tongue), a how much it goes with the jaw
import bpy,numpy as np,json,struct,io,sys,trimesh
from PIL import Image; from trimesh.ray.ray_pyembree import RayMeshIntersector
OUT='/home/claude/dragon/public/m/mouth.glb'; HOLE_=(.125,-.028,.078,.30); rng=np.random.default_rng(2); CE=2048; K=1/205.6
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath='/home/claude/look/dl/ob/scream.glb'); ob=[q for q in bpy.context.scene.objects if q.type=='MESH']
bpy.ops.object.select_all(action='DESELECT')
for q in ob: q.select_set(True)
bpy.context.view_layer.objects.active=ob[0]
if len(ob)>1: bpy.ops.object.join()
o=bpy.context.view_layer.objects.active; bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM'); bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=.0005); bpy.ops.object.mode_set(mode='OBJECT')
me=o.data; co=np.empty(len(me.vertices)*3,np.float32); me.vertices.foreach_get('co',co); co=co.reshape(-1,3); print('size in blender',co.min(0),co.max(0)); q=205.6/np.ptp(co[:,0]); lo,hi=co.min(0)*q,co.max(0)*q
co=co*q-[0,0,0]; co[:,1]-=co[:,1].min(); co[:,1]-=132+3.5-3.559-0; co[:,2]+=17.; co*=K; me.vertices.foreach_set('co',co.astype(np.float32).ravel()); me.update()
hi=o; bpy.ops.object.duplicate(); lo_=bpy.context.view_layer.objects.active; bpy.ops.mesh.separate(type='LOOSE'); parts=[q for q in bpy.context.selected_objects]; keep=[]
for p in parts:
    n=sum(len(f.vertices)-2 for f in p.data.polygons)
    if n<100: bpy.data.objects.remove(p); continue
    
    c0=np.array([v.co for v in p.data.vertices])
    if n<60000 and abs(c0[:,0].mean())<.045: # the front teeth lie in each other in the sculpt: a closed, round one for each
        for sd in(-1,1):
            q=c0[c0[:,0]*sd>-.0015]; h=trimesh.convex.convex_hull(q) if abs(c0[:,0].mean())<.004 else trimesh.convex.convex_hull(c0)
            if abs(c0[:,0].mean())>=.004 and sd<0: continue
            mm=bpy.data.meshes.new('tooth'); mm.from_pydata(h.vertices.tolist(),[],h.faces.tolist()); mm.update(); t=bpy.data.objects.new('tooth',mm); bpy.context.scene.collection.objects.link(t); bpy.ops.object.select_all(action='DESELECT'); t.select_set(True); bpy.context.view_layer.objects.active=t
            for k,kw in(('REMESH',dict(mode='VOXEL',voxel_size=.0028)),('SMOOTH',dict(iterations=6,factor=.5)),('DECIMATE',dict(ratio=.12))):
                md=t.modifiers.new('m',k); [setattr(md,a,b) for a,b in kw.items()]; bpy.ops.object.modifier_apply(modifier='m')
            up=h.vertices[:,2].mean()>0; a=t.data.attributes.new('kind','FLOAT','POINT'); a.data.foreach_set('value',np.full(len(t.data.vertices),1+(0 if up else .5),np.float32)); print('front tooth',len(t.data.polygons)); keep.append(t)
        bpy.data.objects.remove(p); continue
    c=np.array([v.co for v in p.data.vertices]); n0=n; n=sum(len(f.vertices)-2 for f in p.data.polygons); kind=0 if n0>200000 else 2 if n0>60000 else 1; up=c[:,2].mean()>0; want={0:9500,1:300,2:2200}[kind]; bpy.context.view_layer.objects.active=p; m=p.modifiers.new('d','DECIMATE'); m.ratio=min(1,want/n); m.use_collapse_triangulate=True; bpy.ops.object.modifier_apply(modifier='d'); a=p.data.attributes.new('kind','FLOAT','POINT'); a.data.foreach_set('value',np.full(len(p.data.vertices),kind+(.5 if (kind==1 and not up) else 0),np.float32)); keep.append(p)
bpy.ops.object.select_all(action='DESELECT')
for p in keep: p.select_set(True)
bpy.context.view_layer.objects.active=keep[0]; bpy.ops.object.join(); o=bpy.context.view_layer.objects.active; m=o.modifiers.new('t','TRIANGULATE'); bpy.ops.object.modifier_apply(modifier='t'); bpy.ops.object.shade_smooth()
while o.data.uv_layers: o.data.uv_layers.remove(o.data.uv_layers[0])
o.data.uv_layers.new(name='u'); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=np.radians(66),island_margin=.002,area_weight=.3,correct_aspect=False,scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT')
o.data.materials.clear(); mt=bpy.data.materials.new('low'); mt.use_nodes=True; o.data.materials.append(mt); sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.device='CPU'; sc.cycles.samples=2; bk=sc.render.bake; bk.use_selected_to_active=True; bk.cage_extrusion=.012; bk.max_ray_distance=.03; bk.margin=6; bk.use_pass_direct=bk.use_pass_indirect=False; bk.use_pass_color=True
for t in('NORMAL',):
    im=bpy.data.images.new(t,CE,CE,alpha=False); im.colorspace_settings.name='sRGB' if t=='DIFFUSE' else 'Non-Color'; tx=mt.node_tree.nodes.new('ShaderNodeTexImage'); tx.image=im; mt.node_tree.nodes.active=tx; bpy.ops.object.select_all(action='DESELECT'); hi.select_set(True); o.select_set(True); bpy.context.view_layer.objects.active=o; bpy.ops.object.bake(type=t)
def px(n): i=bpy.data.images[n]; a=np.empty(i.size[0]*i.size[1]*4,np.float32); i.pixels.foreach_get(a); return Image.fromarray((np.clip(a.reshape(i.size[1],i.size[0],4)[::-1,:,:3],0,1)*255).astype(np.uint8))
SN=px('NORMAL'); me=o.data; nv=len(me.vertices); co=np.empty(nv*3,np.float32); me.vertices.foreach_get('co',co); co=co.reshape(-1,3); nl=len(me.loops); li=np.empty(nl,np.int32); me.loops.foreach_get('vertex_index',li); uv=np.empty(nl*2,np.float32); me.uv_layers.active.data.foreach_get('uv',uv); uv=uv.reshape(-1,2)
vn=np.empty(nv*3,np.float32); me.vertices.foreach_get('normal',vn); vn=vn.reshape(-1,3)
kd=np.empty(nv,np.float32); me.attributes['kind'].data.foreach_get('value',kd); key=np.concatenate([li[:,None],np.round(uv*8192).astype(np.int32)],1); _,ix,F=np.unique(key,axis=0,return_index=True,return_inverse=True); F=F.reshape(-1,3); T=lambda a: a[:,[0,2,1]]*[1,1,-1]
V=T(co)[li[ix]]; N=T(vn)[li[ix]]; U=np.stack([uv[ix,0],1-uv[ix,1]],1); kd=kd[li[ix]]

# without the flat cuts at the top and at the back
n_=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]); n_/=np.linalg.norm(n_,axis=1)[:,None]+1e-12; c=V[F].mean(1); cut=((n_[:,1]>.97)&(c[:,1]>V[:,1].max()-.004))|((n_[:,2]<-.97)&(c[:,2]<V[:,2].min()+.004)); hole=(kd[F].max(1)<.5)&(np.hypot(c[:,0]/HOLE_[0],(c[:,1]-HOLE_[1])/HOLE_[2])<1)&(c[:,2]<HOLE_[3]); print('hole',hole.sum()); F=F[~(cut|hole)]; us,inv=np.unique(F,return_inverse=True); F=inv.reshape(-1,3); V,N,U,kd=V[us],N[us],U[us],kd[us]
ss=lambda a,b,x: (lambda t: t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1)); H=np.array([0,.02,-.52]); d=V-H; th=np.degrees(np.arctan2(d[:,1],d[:,2])); fr=d[:,2]
w=ss(7,-9,th+np.abs(V[:,0])*6)*ss(.02,.22,fr); kind=np.floor(kd).astype(int); w=np.where(kind==1,(kd%1>.25).astype(float),w); w=np.where(kind==2,ss(.05,-.04,V[:,1])*.9,w); reg=kind
# the tongue lies flat: it is the floor you walk in on
q=kind==2; V[q,1]=-.071+(V[q,1]+.136)*.075; V[q,2]=V[q,2]*1.22+.01; N[q]=N[q]*[1,3.2,1]; N[q]/=np.linalg.norm(N[q],axis=1)[:,None]
print('points per part',np.bincount(reg,minlength=3),'jaw',(w>.5).sum())
R=RayMeshIntersector(trimesh.Trimesh(V,F,process=False)); D=rng.normal(size=(96,3)); D/=np.linalg.norm(D,axis=1)[:,None]; occ=np.zeros(len(V)); Nn=N/(np.linalg.norm(N,axis=1)[:,None]+1e-9)
for q0 in D:
    q=np.tile(q0,(len(V),1)); sg=np.sign((q*Nn).sum(1)); sg[sg==0]=1; q=q*sg[:,None]; ww=(q*Nn).sum(1); l=np.full(len(V),9.); loc,ir,_=R.intersects_location(V+Nn*.003,q,multiple_hits=False); l[ir]=np.linalg.norm(loc-(V+Nn*.003)[ir],axis=1); occ+=ww*np.clip(1-l/.35,0,1)*2
ao=np.clip(1-occ/len(D),0,1); ao=np.where(kind==1,.34+.26*ao,ao); e=np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]); lap=np.zeros(len(V)); cnt=np.zeros(len(V)); dv=V[e[:,1]]-V[e[:,0]]; k=-(dv*Nn[e[:,0]]).sum(1)/(np.linalg.norm(dv,axis=1)+1e-9); np.add.at(lap,e[:,0],k); np.add.at(cnt,e[:,0],1); edge=np.clip(.5+lap/np.maximum(cnt,1)*1.1,0,1)
cav=np.stack([ao*255,edge*255,reg*51,w*255],1).clip(0,255).astype(np.uint8)
buf=bytearray(); J=dict(asset=dict(version='2.0',generator='mouth.py'),scene=0,extensionsUsed=['EXT_texture_webp'],nodes=[dict(name='mouth',mesh=0,extras=dict(hinge=H.tolist()))],meshes=[],accessors=[],bufferViews=[],materials=[],textures=[],images=[],samplers=[{}],scenes=[dict(nodes=[0])])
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
J['materials']=[dict(name='mouth',pbrMetallicRoughness=dict(metallicFactor=0,roughnessFactor=.7),normalTexture=dict(index=image(SN,72)))]
J['meshes']=[dict(name='mouth',primitives=[dict(attributes=dict(POSITION=acc(V.astype(np.float32),'VEC3',5126,mm=True),NORMAL=acc(Nn.astype(np.float32),'VEC3',5126),TEXCOORD_0=acc(U.astype(np.float32),'VEC2',5126),_CAV=acc(cav,'VEC4',5121,True)),indices=acc(F.astype(np.uint16 if len(V)<65535 else np.uint32).ravel(),'SCALAR',5123 if len(V)<65535 else 5125,t=34963),material=0)])]
while len(buf)%4: buf.append(0)
J['buffers']=[dict(byteLength=len(buf))]; j=json.dumps(J,separators=(',',':')).encode(); j+=b' '*(-len(j)%4); open(OUT,'wb').write(b'glTF'+struct.pack('<II',2,28+len(j)+len(buf))+struct.pack('<II',len(j),0x4E4F534A)+j+struct.pack('<II',len(buf),0x004E4942)+bytes(buf)); print(len(F),'tris',len(V),'points',V.min(0).round(2),V.max(0).round(2),'->',round((28+len(j)+len(buf))/1e6,2),'MB')
