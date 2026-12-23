import sys,json,math
exec(open('/home/claude/look/mh/base.py').read())
from mathutils import Matrix,Vector,Euler
who=sys.argv[-1]; D='/home/claude/look/mh/data/'
P={'neri':dict(macro=dict(gender=0.0,age=0.13,muscle=.4,weight=.5,height=.5,proportions=.6,cupsize=0.,firmness=.5,race=dict(asian=.4,caucasian=.35,african=.25)),skin='young_asian_female',hair='hair/bob01',clothes=['donitz_monk_robe','donitz_monk_robe_hood','punkduck_medieval_boots'],arms=(62,14),head=(-6,0,8)),
   'you':dict(macro=dict(gender=1.0,age=.5,muscle=.62,weight=.45,height=.6,proportions=.7,cupsize=.5,firmness=.5,race=dict(asian=.35,caucasian=.35,african=.3)),skin='young_caucasian_male',hair='hair/short02',clothes=['rehmanpolanski_viking_tunic','rehmanpolanski_viking_pants','rehmanpolanski_viking_boots','donitz_monk_robe_hood'],arms=(64,14),head=(-2,0,10))}[who]
b=HumanService.create_human(macro_detail_dict=P['macro'],feet_on_ground=True,scale=.1); print('made',b.dimensions[:])
import glob
from mpfb.services.materialservice import MaterialService
try: HumanService.set_character_skin(glob.glob(D+f"skins/{P['skin']}/*.mhmat")[0],b,skin_type='MAKESKIN')
except Exception as e: print('skin',e)
rig=HumanService.add_builtin_rig(b,'mixamo'); print('rig',rig)
HumanService.add_mhclo_asset(glob.glob(D+'eyes/low-poly/*.mhclo')[0],b,asset_type='Eyes',subdiv_levels=0)
for t,n in(('eyebrows','eyebrow001'),): HumanService.add_mhclo_asset(glob.glob(D+f'{t}/{n}/*.mhclo')[0],b,asset_type=t.capitalize(),subdiv_levels=0)
if 0: HumanService.add_mhclo_asset(glob.glob(D+P['hair']+'/*.mhclo')[0],b,asset_type='Hair',subdiv_levels=0)
for c in P['clothes']:
    o=HumanService.add_mhclo_asset(glob.glob(D+f'clothes/{c}/*.mhclo')[0],b,asset_type='Clothes',subdiv_levels=0); print(c,o,len(o.data.vertices),[m.name for m in o.data.materials])
print([o.name for o in bpy.data.objects]); print([x.name for x in rig.pose.bones][:70])
import pickle
# lower the arms: turn round the forward axis in world space
def turn(n,ax,deg):
    pb=[x for x in rig.pose.bones if x.name.replace('mixamorig:','')==n]
    if not pb: print('no bone',n); return
    pb=pb[0]; M=rig.matrix_world@pb.matrix; R=Matrix.Rotation(math.radians(deg),4,ax); h=M.translation.copy(); pb.matrix=rig.matrix_world.inverted()@(Matrix.Translation(h)@R@Matrix.Translation(-h)@M); bpy.context.view_layer.update()
def dirn(n): 
    pb=[x for x in rig.pose.bones if x.name.replace('mixamorig:','')==n][0]; return (rig.matrix_world@pb.tail-rig.matrix_world@pb.head).normalized()
for s,k in(('Left',1),('Right',-1)):
    d=dirn(s+'Arm'); now=math.degrees(math.atan2(-d.z,abs(d.x))); turn(s+'Arm','Y',k*(P['arms'][0]+18-now)); turn(s+'ForeArm','X',-P['arms'][1]); print(s,round(now,1))
# only face, neck and hands exist. Everything under the clothes is deleted, not hidden
import bmesh
KEEP={x.name for x in rig.pose.bones if any(k in x.name for k in('Head','Neck','Hand'))}; gi={g.index for g in b.vertex_groups if g.name in KEEP}; bi={g.index for g in b.vertex_groups if g.name in {x.name for x in rig.pose.bones}}
keepv=set()
for v in b.data.vertices:
    a=sum(g.weight for g in v.groups if g.group in gi); t=sum(g.weight for g in v.groups if g.group in bi)
    if t>0 and a/t>.35: keepv.add(v.index)
if b.data.shape_keys: bpy.context.view_layer.objects.active=b; b.shape_key_add(name='all',from_mix=True); 
if who=='neri':
    for x in rig.pose.bones:
        if x.name.endswith(':Head'): x.scale=(1.13,1.13,1.13)
    bpy.context.view_layer.update()
hx,hy,hz=P['head']; turn('Head','X',hx); turn('Head','Z',hz)
co=[None]*len(b.data.vertices)
if b.data.shape_keys:
    kb=b.data.shape_keys.key_blocks['all']; pts=[k.co.copy() for k in kb.data]; b.shape_key_clear()
    for v,p in zip(b.data.vertices,pts): v.co=p
bm=bmesh.new(); bm.from_mesh(b.data); bm.verts.ensure_lookup_table(); bmesh.ops.delete(bm,geom=[v for v in bm.verts if v.index not in keepv],context='VERTS'); bm.to_mesh(b.data); bm.free(); print('body left',len(b.data.vertices))
for m in bpy.data.materials:
    if not m.use_nodes: continue
    soft='eyebrow' in m.name
    for n in m.node_tree.nodes:
        if n.type=='BSDF_PRINCIPLED' and not soft:
            for l in list(n.inputs['Alpha'].links): m.node_tree.links.remove(l)
            n.inputs['Alpha'].default_value=1
bpy.context.view_layer.update(); dg=bpy.context.evaluated_depsgraph_get(); out=[]
for o in list(bpy.data.objects):
    if o.type!='MESH': continue
    e=o.evaluated_get(dg); me=bpy.data.meshes.new_from_object(e,preserve_all_data_layers=True,depsgraph=dg); me.transform(o.matrix_world);  q=bpy.data.objects.new('x_'+o.name,me); out.append(q); print(o.name,len(me.polygons),[m.type for m in o.modifiers])
for o in list(bpy.data.objects):
    if not o.name.startswith('x_'): bpy.data.objects.remove(o)
for q in out: bpy.context.collection.objects.link(q)
bpy.ops.object.select_all(action='SELECT'); bpy.ops.export_scene.gltf(filepath=f'/home/claude/look/dl/{who}.glb',export_format='GLB',use_selection=True,export_yup=True); print('saved')
