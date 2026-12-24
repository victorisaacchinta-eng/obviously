# The audience: three people from MakeHuman (CC0) in evening clothes, sitting, with their arms ready to clap. The face becomes a mask. -> /home/claude/look/lust/guest_<who>.pkl
import sys,json,math,glob,pickle
exec(open('/home/claude/look/mh/base.py').read())
import numpy as np, bmesh
from mathutils import Matrix,Vector
who=sys.argv[-1]; D='/home/claude/look/mh/data/'; TG=str(LocationService.get_mpfb_data('targets'))
P={'man':dict(macro=dict(gender=1.0,age=.55,muscle=.5,weight=.55,height=.55,proportions=.6,cupsize=.5,firmness=.5,race=dict(asian=.33,caucasian=.34,african=.33)),hair='hair/short02',clothes=['male_elegantsuit01','shoes04'],lean=4,up=0),
   'lady':dict(macro=dict(gender=0.0,age=.5,muscle=.45,weight=.45,height=.5,proportions=.7,cupsize=.35,firmness=.5,race=dict(asian=.33,caucasian=.34,african=.33)),hair='hair/bob02',clothes=['mindfront_f_dress_09','shoes03'],lean=2,up=3),
   'old':dict(macro=dict(gender=1.0,age=.95,muscle=.4,weight=.75,height=.4,proportions=.4,cupsize=.5,firmness=.5,race=dict(asian=.33,caucasian=.34,african=.33)),hair='hair/short04',clothes=['male_elegantsuit01','shoes04','fedora01'],lean=9,up=-3)}[who]
b=HumanService.create_human(macro_detail_dict=P['macro'],feet_on_ground=True,scale=.1)
for t,w in(('mouth-corner-puller',.9),('mouth-open',.12),('cheek-raiser',.0),('eye-left-closure',-.25),('eye-right-closure',-.25)):
    f=glob.glob(f'{TG}/expression/units/caucasian/{t}.target*')
    if f: TargetService.load_target(b,f[0],weight=w,name=t)
    else: print('no target',t)
rig=HumanService.add_builtin_rig(b,'mixamo')
HumanService.add_mhclo_asset(glob.glob(D+'eyes/low-poly/*.mhclo')[0],b,asset_type='Eyes',subdiv_levels=0); HumanService.add_mhclo_asset(glob.glob(D+P['hair']+'/*.mhclo')[0],b,asset_type='Hair',subdiv_levels=0)
for c in P['clothes']: HumanService.add_mhclo_asset(glob.glob(D+f'clothes/{c}/*.mhclo')[0],b,asset_type='Clothes',subdiv_levels=0)
bone=lambda n:[x for x in rig.pose.bones if x.name.replace('mixamorig:','')==n][0]
def aim(n,d): # point a bone along a direction in the world: x left of him, -y the way he looks, z up
    pb=bone(n); M=rig.matrix_world@pb.matrix; h=M.translation.copy(); now=(rig.matrix_world@pb.tail-rig.matrix_world@pb.head).normalized(); R=now.rotation_difference(Vector(d).normalized()).to_matrix().to_4x4(); pb.matrix=rig.matrix_world.inverted()@(Matrix.Translation(h)@R@Matrix.Translation(-h)@M); bpy.context.view_layer.update()
def turn(n,ax,deg):
    pb=bone(n); M=rig.matrix_world@pb.matrix; h=M.translation.copy(); pb.matrix=rig.matrix_world.inverted()@(Matrix.Translation(h)@Matrix.Rotation(math.radians(deg),4,ax)@Matrix.Translation(-h)@M); bpy.context.view_layer.update()
lean=math.radians(P['lean']); 
for s,k in(('Left',1),('Right',-1)):
    aim(s+'UpLeg',(k*.14,-1,-.06)); aim(s+'Leg',(k*.02,-.12 if s=='Left' else .06,-1)); aim(s+'Foot',(k*.12,-1,-.42))
turn('Spine','X',P['lean'])
for s,k in(('Left',1),('Right',-1)):
    aim(s+'Shoulder',(k,-.10,.02)); aim(s+'Arm',(k*.30,-.42,-.86)); aim(s+'ForeArm',(-k*.10,-.80,.60+P['up']*.02)); aim(s+'Hand',(-k*.03,-.74,.68))
    # the palm looks at the other palm
    pb=bone(s+'Hand'); M=rig.matrix_world@pb.matrix; th=bone(s+'HandThumb1') if any(x.name.endswith(s+'HandThumb1') for x in rig.pose.bones) else None
    if th:
        ax=(rig.matrix_world@pb.tail-rig.matrix_world@pb.head).normalized(); v=(rig.matrix_world@th.tail-rig.matrix_world@pb.head); v-=ax*v.dot(ax); t=Vector((0,.55,.83)); t-=ax*t.dot(ax); a=v.angle(t); a*=1 if v.cross(t).dot(ax)>0 else -1; h=M.translation.copy(); pb.matrix=rig.matrix_world.inverted()@(Matrix.Translation(h)@Matrix.Rotation(a,4,ax)@Matrix.Translation(-h)@M); bpy.context.view_layer.update()
turn('Head','X',-P['lean']+2)
elb={s:(rig.matrix_world@bone(s+'ForeArm').head)[:] for s in('Left','Right')}; neck=(rig.matrix_world@bone('Head').head)[:]; waist=(rig.matrix_world@bone('Spine').head)[:]; hip=(rig.matrix_world@bone('Hips').head)[:]; hand={s:(rig.matrix_world@bone(s+'Hand').tail)[:] for s in('Left','Right')}
print('elbows',elb,'neck',neck,'hip',hip,'hands',hand)
GR=dict(head=('Head','Neck','HeadTop_End'),armL=('LeftForeArm','LeftHand'),armR=('RightForeArm','RightHand'),up=('Spine','Spine1','Spine2','Neck','Head','LeftShoulder','RightShoulder','LeftArm','RightArm','LeftForeArm','RightForeArm','LeftHand','RightHand'))
bpy.context.view_layer.update(); dg=bpy.context.evaluated_depsgraph_get(); out=[]
for o in list(bpy.data.objects):
    if o.type!='MESH': continue
    for m in o.modifiers:
        if m.type=='SUBSURF': m.show_viewport=False
    bpy.context.view_layer.update(); dg=bpy.context.evaluated_depsgraph_get(); e=o.evaluated_get(dg); me=bpy.data.meshes.new_from_object(e,preserve_all_data_layers=True,depsgraph=dg); me.transform(o.matrix_world); names={g.index:g.name.replace('mixamorig:','') for g in o.vertex_groups}; bones={x.name.replace('mixamorig:','') for x in rig.pose.bones}
    nv=len(me.vertices); co=np.array([v.co for v in me.vertices]); W=np.zeros((nv,4)); T=np.zeros(nv); H=np.zeros(nv); base=np.array([v.co for v in o.data.vertices])
    for v in me.vertices:
        for g in v.groups:
            n=names.get(g.group,'')
            if n not in bones: continue
            T[v.index]+=g.weight; h='Hand' in n; H[v.index]+=g.weight*h
            for i,k in enumerate(('head','armL','armR','up')):
                q=GR[k]; W[v.index,i]+=g.weight*(n in q or (h and i==1 and n.startswith('Left')) or (h and i==2 and n.startswith('Right')) or (h and i==3))
    W/=np.maximum(T,1e-6)[:,None]; H/=np.maximum(T,1e-6); img=None
    for m in me.materials:
        if m and m.node_tree:
            for x in m.node_tree.nodes:
                if x.type=='TEX_IMAGE' and x.image and ('diff' in x.image.name.lower() or img is None): img=bpy.path.abspath(x.image.filepath)
    F=[];L=[]; me.calc_loop_triangles(); uv=np.array([d.uv for d in me.uv_layers.active.data]) if me.uv_layers else np.zeros((len(me.loops),2))
    F=np.array([t.vertices[:] for t in me.loop_triangles]); L=np.array([t.loops[:] for t in me.loop_triangles]); n=np.array([v.normal for v in me.vertices]); out.append(dict(name=o.name,co=co,N=n,F=F,UV=uv[L],W=W,H=H,img=img)); print(o.name,nv,len(F),img,co.min(0).round(2),co.max(0).round(2))
pickle.dump(dict(parts=out,elb=elb,neck=neck,waist=waist,hip=hip,hand=hand),open(f'/home/claude/look/lust/guest_{who}.pkl','wb')); print('saved',who)
