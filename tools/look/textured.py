# textured model -> one mesh, one 2K set (colour, normal, orm, glow). usage: textured.py name in rotY tris [size] [drop regex on material/object] [crop expr on x,y,z 0..1 after turning]
import sys,time,re,os,numpy as np,bpy
name,src,rot,tris=sys.argv[1],sys.argv[2],float(sys.argv[3]),int(sys.argv[4]); size=int(sys.argv[5]) if len(sys.argv)>5 else 2048; drop=sys.argv[6] if len(sys.argv)>6 else ''; crop=sys.argv[7] if len(sys.argv)>7 else ''; frame=float(os.environ.get('FRAME','0'))
t0=time.time(); log=lambda *a:print(name,round(time.time()-t0,1),*a,flush=True)
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=src); sc=bpy.context.scene; sc.frame_set(int(frame)); dg=bpy.context.evaluated_depsgraph_get()
obs=[]
for o in list(bpy.context.scene.objects):
    if o.type!='MESH' or o.name.startswith('Icosphere'): continue
    if drop and re.search(drop,o.name+' '+' '.join(m.name for m in o.data.materials if m)): log('dropped',o.name); continue
    e=o.evaluated_get(dg); me=bpy.data.meshes.new_from_object(e,preserve_all_data_layers=True,depsgraph=dg); me.transform(o.matrix_world); q=bpy.data.objects.new('h_'+o.name,me); obs.append(q)
for o in list(bpy.context.scene.objects): bpy.data.objects.remove(o)
for q in obs: bpy.context.collection.objects.link(q); q.select_set(True)
bpy.context.view_layer.objects.active=obs[0]
if len(obs)>1: bpy.ops.object.join()
hi=bpy.context.view_layer.objects.active; hi.name='hi'; me=hi.data
n=len(me.vertices); co=np.empty(n*3,np.float32); me.vertices.foreach_get('co',co); co=co.reshape(-1,3); a=np.radians(rot); 
P=np.stack([co[:,0],co[:,2],-co[:,1]],1); R=np.array([[np.cos(a),0,np.sin(a)],[0,1,0],[-np.sin(a),0,np.cos(a)]]); P=P@R.T
import bmesh
if crop:
    lo,hh=P.min(0),P.max(0); x,y,z=((P-lo)/(hh-lo)).T; keep=eval(crop); bm=bmesh.new(); bm.from_mesh(me); bm.verts.ensure_lookup_table(); bmesh.ops.delete(bm,geom=[bm.verts[i] for i in np.nonzero(~keep)[0]],context='VERTS'); bm.to_mesh(me); bm.free(); P=P[keep]
c=(P.max(0)+P.min(0))/2; P=(P-c)/(P.max(0)-P.min(0)).max(); me.vertices.foreach_set('co',np.stack([P[:,0],-P[:,2],P[:,1]],1).astype(np.float32).ravel()); me.update()
nt=sum(len(p.vertices)-2 for p in me.polygons); log('high',n,nt,(P.max(0)-P.min(0)).round(3),[m.name for m in me.materials])
low=hi.copy(); low.data=me.copy(); low.name=name; bpy.context.collection.objects.link(low); bpy.ops.object.select_all(action='DESELECT'); low.select_set(True); bpy.context.view_layer.objects.active=low
low.data.materials.clear()
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=1e-5); bpy.ops.mesh.customdata_custom_splitnormals_clear() if low.data.has_custom_normals else None; bpy.ops.object.mode_set(mode='OBJECT')
if nt>tris: d=low.modifiers.new('d','DECIMATE'); d.ratio=tris/nt; d.use_collapse_triangulate=True; bpy.ops.object.modifier_apply(modifier='d')
low.data.polygons.foreach_set('use_smooth',np.ones(len(low.data.polygons),bool)); log('low',sum(len(p.vertices)-2 for p in low.data.polygons))
while low.data.uv_layers: low.data.uv_layers.remove(low.data.uv_layers[0])
low.data.uv_layers.new(name='UVMap'); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=np.radians(62),island_margin=.002,area_weight=.2,scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT'); log('uv')
mt=bpy.data.materials.new(name); mt.use_nodes=True; low.data.materials.append(mt); N=mt.node_tree; T={}
def slot(k,sz,data): i=bpy.data.images.new(name+'_'+k,sz,sz,alpha=False); i.colorspace_settings.name='Non-Color' if data else 'sRGB'; t=N.nodes.new('ShaderNodeTexImage'); t.image=i; T[k]=t; return i
sc.render.engine='CYCLES'; sc.cycles.device='CPU'; sc.cycles.samples=2; sc.render.threads_mode='FIXED'; sc.render.threads=2; bk=sc.render.bake; bk.use_selected_to_active=True; bk.cage_extrusion=.006; bk.max_ray_distance=.02; bk.margin=6; bk.use_pass_direct=bk.use_pass_indirect=False; bk.use_pass_color=True
hi.select_set(True); low.select_set(True); bpy.context.view_layer.objects.active=low
def bake(k,typ,sz,data): slot(k,sz,data); N.nodes.active=T[k]; bpy.ops.object.bake(type=typ); log('baked',k)
bake('n','NORMAL',size,True)
B=[]
for m in hi.data.materials:
    if not m or not m.use_nodes: continue
    b=[x for x in m.node_tree.nodes if x.type=='BSDF_PRINCIPLED']; o=[x for x in m.node_tree.nodes if x.type=='OUTPUT_MATERIAL']
    if b: B.append((m.node_tree,b[0],o[0]))
    else: log('no principled',m.name,[x.type for x in m.node_tree.nodes])
def emit(k,inp,sz,data):
    ks=[]
    for t,b,o in B:
        e=t.nodes.new('ShaderNodeEmission'); s=b.inputs[inp]; l=[x for x in t.links if x.to_socket==s]
        if l: t.links.new(l[0].from_socket,e.inputs['Color'])
        else: v=s.default_value; e.inputs['Color'].default_value=tuple(v) if hasattr(v,'__len__') else (v,v,v,1)
        if inp=='Emission Color' and not l and b.inputs['Emission Strength'].default_value==0: e.inputs['Strength'].default_value=0
        t.links.new(e.outputs[0],o.inputs['Surface']); ks.append((t,b,o,e))
    bake(k,'EMIT',sz,data)
    for t,b,o,e in ks: t.links.new(b.outputs[0],o.inputs['Surface']); t.nodes.remove(e)
emit('c','Base Color',size,False); emit('r','Roughness',size//2,True); emit('m','Metallic',size//2,True); emit('e','Emission Color',size//2,False)
px=lambda k:(lambda i:(lambda q:(i.pixels.foreach_get(q),q.reshape(i.size[1],i.size[0],4))[1])(np.empty(i.size[0]*i.size[1]*4,np.float32)))(T[k].image)
r,m,e=px('r'),px('m'),px('e'); glow=e[...,:3].max()>.08; log('glow',float(e[...,:3].max()))
im=bpy.data.images.new(name+'_orm',size//2,size//2); im.colorspace_settings.name='Non-Color'; q=np.ones_like(r); q[...,1]=r[...,0]; q[...,2]=m[...,0]; im.pixels.foreach_set(q.ravel()); im.update(); im.pack()
to=N.nodes.new('ShaderNodeTexImage'); to.image=im; bs=[x for x in N.nodes if x.type=='BSDF_PRINCIPLED'][0]; sp=N.nodes.new('ShaderNodeSeparateColor'); nm=N.nodes.new('ShaderNodeNormalMap'); L=N.links
L.new(T['c'].outputs[0],bs.inputs['Base Color']); L.new(to.outputs[0],sp.inputs[0]); L.new(sp.outputs[1],bs.inputs['Roughness']); L.new(sp.outputs[2],bs.inputs['Metallic']); L.new(T['n'].outputs[0],nm.inputs[1]); L.new(nm.outputs[0],bs.inputs['Normal'])
if glow: L.new(T['e'].outputs[0],bs.inputs['Emission Color']); bs.inputs['Emission Strength'].default_value=1
for k in T: T[k].image.pack()
bpy.data.objects.remove(hi); low.select_set(True); f=f'/home/claude/look/prep/{name}.glb'; bpy.ops.export_scene.gltf(filepath=f,export_format='GLB',use_selection=True,export_image_format='WEBP',export_image_quality=86,export_yup=True); log('done',round(os.path.getsize(f)/1e6,2),'MB')
