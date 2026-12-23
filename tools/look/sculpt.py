# big sculpt -> 70k triangles with the lost detail in a 2K normal map. usage: sculpt.py name in rotY(deg) tris [size] [crop expr]
import sys,time,numpy as np,trimesh,fast_simplification as fs
name,src,rot,tris=sys.argv[1],sys.argv[2],float(sys.argv[3]),int(sys.argv[4]); size=int(sys.argv[5]) if len(sys.argv)>5 else 2048; crop=sys.argv[6] if len(sys.argv)>6 else ''
t0=time.time(); log=lambda *a:print(name,round(time.time()-t0,1),*a,flush=True)
s=trimesh.load(src,process=False,force='scene'); ms=[m for m in s.dump() if hasattr(m,'faces')]; V=np.concatenate([m.vertices for m in ms]); o=np.cumsum([0]+[len(m.vertices) for m in ms]); F=np.concatenate([m.faces+o[i] for i,m in enumerate(ms)]); del s
m=trimesh.Trimesh(V,F,process=False); 
# weld by place
lo=V.min(0); d=(V.max(0)-lo).max(); k=np.round((V-lo)/d*2**20).astype(np.int64); k=k[:,0]*(1<<42)+k[:,1]*(1<<21)+k[:,2]; _,ix,inv=np.unique(k,return_index=True,return_inverse=True); V=V[ix]; F=inv.reshape(-1)[F]; F=F[(F[:,0]!=F[:,1])&(F[:,1]!=F[:,2])&(F[:,0]!=F[:,2])]
a=np.radians(rot); R=np.array([[np.cos(a),0,np.sin(a)],[0,1,0],[-np.sin(a),0,np.cos(a)]]); V=V@R.T
if crop:
    c=V[F].mean(1); lo,hi=V.min(0),V.max(0); x,y,z=((c-lo)/(hi-lo)).T; F=F[eval(crop)]; u,i=np.unique(F,return_inverse=True); V=V[u]; F=i.reshape(-1,3)
import os
if os.environ.get('DROPC'):
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components as cc
    l=cc(coo_matrix((np.ones(len(F)*2,np.int8),(np.r_[F[:,0],F[:,1]],np.r_[F[:,1],F[:,2]])),(len(V),)*2),False)[1]; bad=np.isin(l,[int(q) for q in os.environ['DROPC'].split(',')]); F=F[~bad[F[:,0]]]; u,i=np.unique(F,return_inverse=True); V=V[u]; F=i.reshape(-1,3); log('dropped',bad.sum())
c=(V.max(0)+V.min(0))/2; V=(V-c)/(V.max(0)-V.min(0)).max(); log('high',len(V),len(F),(V.max(0)-V.min(0)).round(3))
lv,lf=fs.simplify(V.astype(np.float32),F.astype(np.int32),target_count=tris,agg=5); log('low',len(lv),len(lf))
np.savez(f'/home/claude/look/prep/{name}_hl.npz',hv=V.astype(np.float32),hf=F.astype(np.int32),lv=lv,lf=lf)
import bpy
bpy.ops.wm.read_factory_settings(use_empty=True)
def mk(n,v,f):
    me=bpy.data.meshes.new(n); me.vertices.add(len(v)); me.vertices.foreach_set('co',np.ascontiguousarray(v,np.float32).ravel()); me.loops.add(len(f)*3); me.loops.foreach_set('vertex_index',np.ascontiguousarray(f,np.int32).ravel()); me.polygons.add(len(f)); me.polygons.foreach_set('loop_start',np.arange(0,len(f)*3,3,dtype=np.int32)); me.update(calc_edges=True); me.validate(); me.polygons.foreach_set('use_smooth',np.ones(len(me.polygons),bool)); ob=bpy.data.objects.new(n,me); bpy.context.collection.objects.link(ob); return ob
T=lambda v:np.stack([v[:,0],-v[:,2],v[:,1]],1)
hi=mk('hi',T(V),F); low=mk(name,T(lv),lf); log('meshes in')
bpy.context.view_layer.objects.active=low; low.select_set(True); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=np.radians(62),island_margin=.002,area_weight=.2,correct_aspect=False,scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT'); log('uv')
img=bpy.data.images.new('n',size,size,alpha=False,float_buffer=False); img.colorspace_settings.name='Non-Color'
mt=bpy.data.materials.new(name); mt.use_nodes=True; nt=mt.node_tree; tx=nt.nodes.new('ShaderNodeTexImage'); tx.image=img; nt.nodes.active=tx; low.data.materials.append(mt); hm=bpy.data.materials.new('h'); hi.data.materials.append(hm)
sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.device='CPU'; sc.cycles.samples=2; sc.render.threads_mode='FIXED'; sc.render.threads=2
bk=sc.render.bake; bk.use_selected_to_active=True; bk.cage_extrusion=.008; bk.max_ray_distance=.02; bk.margin=6; bk.normal_space='TANGENT'
hi.select_set(True); low.select_set(True); bpy.context.view_layer.objects.active=low; bpy.ops.object.bake(type='NORMAL'); log('baked')
nm=nt.nodes.new('ShaderNodeNormalMap'); bs=[n for n in nt.nodes if n.type=='BSDF_PRINCIPLED'][0]; nt.links.new(tx.outputs[0],nm.inputs[1]); nt.links.new(nm.outputs[0],bs.inputs['Normal'])
img.filepath_raw=f'/home/claude/look/prep/{name}_n.png'; img.file_format='PNG'; img.save(); hi.select_set(False)
bpy.data.objects.remove(hi); bpy.ops.export_scene.gltf(filepath=f'/home/claude/look/prep/{name}.glb',export_format='GLB',use_selection=True,export_image_format='WEBP',export_image_quality=88,export_tangents=False,export_yup=True); import os; log('done',round(os.path.getsize(f'/home/claude/look/prep/{name}.glb')/1e6,2),'MB')
