# the six other heads as they stand on the horizon: about 3,000 triangles each. Colour and fine bumps are baked from the full model
# onto one shared picture, and each neck gets the scales of the crocodile. -> public/m/heads.glb. One unit high, standing on 0, looking along +z
import bpy,numpy as np,json,struct,io,os,sys,trimesh; sys.path.insert(0,'/home/claude/look/eye')
from PIL import Image; from trimesh.ray.ray_pyembree import RayMeshIntersector; from scipy import ndimage as nd
OUT='/home/claude/dragon/public/m/heads.glb'; CE=512; rng=np.random.default_rng(4)
#        file      name       size  middle height  throat(own units)   neck start (y,z)  radius
H=dict(Greed=('greedB',.46,.74,(0,-.02,.18),(-.10,-.10),.085),Wrath=('wrathB',.50,.75,(0,-.06,.14),(-.09,-.12),.075),Envy=('envyB',.52,.73,(0,-.04,.20),(-.02,-.20),.085),Pride=('elder',.52,.74,(0,.24,.38),(-.17,-.17),.10),Gluttony=('glutA',1.0,.50,(0,.18,.25),None,0),Lust=('arachne',1.0,.50,(0,.30,.03),None,0))
from view import sees
h,C=sees((0,1,.12),(1,0,0),(0,0,.17),.20,.20,CE); bad=np.isnan(h); h=np.where(bad,np.nanmedian(h),h); hp=np.clip(h-nd.gaussian_filter(h,CE*.09),-.012,.014); gy,gx=np.gradient(nd.gaussian_filter(hp,.8)*CE/.2*.55); nn=np.stack([-gx,gy,np.ones_like(gx)],-1); nn/=np.linalg.norm(nn,axis=-1)[...,None]; scN=(nn*127.5+127.5).clip(0,255).astype(np.uint8); scC=np.clip(C/(np.stack([nd.gaussian_filter(C[...,i],CE*.12) for i in range(3)],-1)+8)*[88,84,74],0,255).astype(np.uint8)
SC=Image.new('RGB',(CE*4,CE*2),(80,76,70)); SN=Image.new('RGB',(CE*4,CE*2),(128,128,255)); SC.paste(Image.fromarray(scC),(CE*3,CE)); SN.paste(Image.fromarray(scN),(CE*3,CE)); parts=[]
def px(i): a=np.empty(i.size[0]*i.size[1]*4,np.float32); i.pixels.foreach_get(a); return Image.fromarray((np.clip(a.reshape(i.size[1],i.size[0],4)[::-1,:,:3],0,1)*255).astype(np.uint8))
for k,(name,(f,S,cy,th,ns,rad)) in enumerate(H.items()):
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=f'/home/claude/look/prep/{f}.glb'); hi=[q for q in bpy.context.scene.objects if q.type=='MESH'][0]; bpy.context.view_layer.objects.active=hi; hi.select_set(True); bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
    nt=hi.data.materials[0].node_tree; bs=[x for x in nt.nodes if x.type=='BSDF_PRINCIPLED'][0]; has=bool(bs.inputs['Base Color'].links); 
    for s_ in('Metallic','Roughness'):
        for l in list(bs.inputs[s_].links): nt.links.remove(l)
    bs.inputs['Metallic'].default_value=0
    bpy.ops.object.duplicate(); o=bpy.context.view_layer.objects.active; n0=sum(len(p.vertices)-2 for p in o.data.polygons); want=2700 if ns else 7000 if name=='Lust' else 3400
    # one skin: points that lie on each other become one, so the simplifier keeps the shape closed
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=.0006 if name!='Lust' else .0001); bpy.ops.object.mode_set(mode='OBJECT')
    n0=sum(len(p.vertices)-2 for p in o.data.polygons); m=o.modifiers.new('d','DECIMATE'); m.ratio=min(1,want/n0); m.use_collapse_triangulate=True; bpy.ops.object.modifier_apply(modifier='d'); m=o.modifiers.new('t','TRIANGULATE'); bpy.ops.object.modifier_apply(modifier='t'); bpy.ops.object.shade_smooth()
    while o.data.uv_layers: o.data.uv_layers.remove(o.data.uv_layers[0])
    o.data.uv_layers.new(name='u'); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=np.radians(66),island_margin=.006,area_weight=.3,correct_aspect=False,scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT')
    o.data.materials.clear(); mt=bpy.data.materials.new('low'); mt.use_nodes=True; o.data.materials.append(mt); I={}
    sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.device='CPU'; sc.cycles.samples=4; bk=sc.render.bake; bk.use_selected_to_active=True; bk.cage_extrusion=.02; bk.max_ray_distance=.05; bk.margin=8; bk.use_pass_direct=bk.use_pass_indirect=False; bk.use_pass_color=True
    for t in('NORMAL','DIFFUSE') if has else('NORMAL',):
        im=bpy.data.images.new(t,CE,CE,alpha=False); im.colorspace_settings.name='sRGB' if t=='DIFFUSE' else 'Non-Color'; tx=mt.node_tree.nodes.new('ShaderNodeTexImage'); tx.image=im; mt.node_tree.nodes.active=tx; bpy.ops.object.select_all(action='DESELECT'); hi.select_set(True); o.select_set(True); bpy.context.view_layer.objects.active=o; bpy.ops.object.bake(type=t); I[t]=px(im)
    cx,cy_=(k%4)*CE,(k//4)*CE; SN.paste(I['NORMAL'],(cx,cy_)); SC.paste(I['DIFFUSE'] if has else (150,146,140),(cx,cy_,cx+CE,cy_+CE))
    me=o.data; nv=len(me.vertices); co=np.empty(nv*3,np.float32); me.vertices.foreach_get('co',co); co=co.reshape(-1,3)[:,[0,2,1]]*[1,1,-1]; nl=len(me.loops); li=np.empty(nl,np.int32); me.loops.foreach_get('vertex_index',li); uv=np.empty(nl*2,np.float32); me.uv_layers.active.data.foreach_get('uv',uv); uv=np.clip(uv.reshape(-1,2),.004,.996); P=co*S+[0,cy,0]
    key=np.concatenate([li[:,None],np.round(uv*4096).astype(np.int32)],1); _,ix,inv=np.unique(key,axis=0,return_index=True,return_inverse=True); inv=inv.reshape(-1,3); V=P[li[ix]]; U=np.stack([(cx+uv[ix,0]*CE)/(CE*4),(cy_+(1-uv[ix,1])*CE)/(CE*2)],1); reg=np.zeros(len(V)); vn=np.empty(nv*3,np.float32); me.vertices.foreach_get('normal',vn); N=vn.reshape(-1,3)[:,[0,2,1]]*[1,1,-1]; N=N[li[ix]]
    if ns: # the neck: out of the back of the head, down behind the hills
        a=np.array([0,cy+ns[0],ns[1]]); sd=rng.choice([-1,1]); K=np.array([a+[0,.02,.05],a,a+[sd*.03,-.10,-.13],[sd*.10,.36,-.33],[sd*.05,.08,-.40],[-sd*.02,-.25,-.42]]); t=np.linspace(0,1,45)*(len(K)-1.001); jag=rng.random((60,20))
        def cr(t): i=int(t); f_=t-i; p0,p1,p2,p3=K[max(0,i-1)],K[i],K[min(len(K)-1,i+1)],K[min(len(K)-1,i+2)]; return .5*((2*p1)+(-p0+p2)*f_+(2*p0-5*p1+4*p2-p3)*f_**2+(-p0+3*p1-3*p2+p3)*f_**3)
        c=np.array([cr(x) for x in t]); T=np.gradient(c,axis=0); T/=np.linalg.norm(T,axis=1)[:,None]; side=np.cross(T,[0,0,1.]); side/=np.linalg.norm(side,axis=1)[:,None]+1e-9; up=np.cross(side,T); n=14; tv=[];tu=[];tn=[]
        for i in range(len(c)):
            q_=i/len(c); f=(i/4.)%1; r=rad*(.74+1.05*q_)*(.90+.24*f**.7+.05*np.sin(i*.9))   # skin that lies in folds, one over the other
            for j in range(n+1):
                an=j/n*2*np.pi; jj=j%n; spike=1+(.05*np.sin(an*3+i*.7)+.10*(jag[i,jj]-.5)); fwd=0.
                if j==n//4 and i%3==1 and i>3: spike+=.62-.25*q_                                         # the ridge on the back
                if jj in(n//4-2,n//4+2) and i%4==3 and i>3: spike+=.26
                if i in(1,2,3): spike=[0,1.12,1.5,1.2][i]+(.55*(jj%2)*(.6+.8*jag[0,jj]) if i==2 else 0); fwd=(rad*(.25+.75*(jj%2)*(.5+jag[1,jj])) if i==2 else 0)   # a ruff of horns hides where the head ends
                d=side[i]*np.cos(an)+up[i]*np.sin(an); tv.append(c[i]+d*r*spike-T[i]*fwd); tn.append(d); u=abs(((j/3)%2)-1); w=abs(((i/2.)%2)-1); tu.append([(CE*3+3+u*(CE-6))/(CE*4),(CE+3+w*(CE-6))/(CE*2)])
        J_=np.arange(len(c)*(n+1)).reshape(len(c),n+1); G=np.concatenate([np.stack([J_[:-1,:-1],J_[1:,1:],J_[:-1,1:]],-1).reshape(-1,3),np.stack([J_[:-1,:-1],J_[1:,:-1],J_[1:,1:]],-1).reshape(-1,3)]); q=np.array(tv); q0=q[G[40]]; 
        if np.dot(np.cross(q0[1]-q0[0],q0[2]-q0[0]),np.array(tn)[G[40,0]])<0: G=G[:,::-1]
        inv=np.concatenate([inv,G+len(V)]); V=np.concatenate([V,q]); N=np.concatenate([N,np.array(tn)]); U=np.concatenate([U,tu]); reg=np.concatenate([reg,np.full(len(q),.2)])
    fn=np.cross(V[inv[:,1]]-V[inv[:,0]],V[inv[:,2]]-V[inv[:,0]]); fs=np.zeros_like(V); [np.add.at(fs,inv[:,i],fn) for i in range(3)]; fl=np.linalg.norm(fs,axis=1)[:,None]; fs=np.where(fl>1e-12,fs/np.maximum(fl,1e-12),[0,1,0]); bad_=np.linalg.norm(N,axis=1)<.9; N[bad_]=fs[bad_] # a point without a direction would be a hole
    N=N/(np.linalg.norm(N,axis=1)[:,None]+1e-9); R=RayMeshIntersector(trimesh.Trimesh(V,inv,process=False)); D=rng.normal(size=(64,3)); D/=np.linalg.norm(D,axis=1)[:,None]; occ=np.zeros(len(V))
    for d in D: q=np.tile(d,(len(V),1)); s=np.sign((q*N).sum(1)); s[s==0]=1; q=q*s[:,None]; ww=(q*N).sum(1); l=np.full(len(V),9.); loc,ir,_=R.intersects_location(V+N*.004,q,multiple_hits=False); l[ir]=np.linalg.norm(loc-(V+N*.004)[ir],axis=1); occ+=ww*np.clip(1-l/.16,0,1)*2
    parts.append((name,V,N,U,inv,np.clip(1-occ/len(D),0,1),reg,np.array(th)*S+[0,cy,0])); print(name,len(inv),'tris','colour' if has else 'plain','top',round(V[:,1].max(),2),'width',round(np.ptp(V[:,0]),2),flush=True)
buf=bytearray(); J=dict(asset=dict(version='2.0',generator='farheads.py'),scene=0,extensionsUsed=['EXT_texture_webp'],nodes=[],meshes=[],accessors=[],bufferViews=[],materials=[],textures=[],images=[],samplers=[{}],scenes=[dict(nodes=[])])
def view_(b,t=None):
    while len(buf)%4: buf.append(0)
    v=dict(buffer=0,byteOffset=len(buf),byteLength=len(b))
    if t: v['target']=t
    J['bufferViews'].append(v); buf.extend(b); return len(J['bufferViews'])-1
def acc(a,ty,ct,norm=False,t=34962,mm=False):
    x=dict(bufferView=view_(a.tobytes(),t),componentType=ct,count=len(a),type=ty)
    if norm: x['normalized']=True
    if mm: x['min']=a.min(0).tolist(); x['max']=a.max(0).tolist()
    J['accessors'].append(x); return len(J['accessors'])-1
def image(im,q): o=io.BytesIO(); im.save(o,'WEBP',quality=q,method=6); J['images'].append(dict(bufferView=view_(o.getvalue()),mimeType='image/webp')); J['textures'].append(dict(sampler=0,extensions=dict(EXT_texture_webp=dict(source=len(J['images'])-1)))); return len(J['textures'])-1
J['materials']=[dict(name='heads',pbrMetallicRoughness=dict(baseColorTexture=dict(index=image(SC,80)),metallicFactor=0,roughnessFactor=.8),normalTexture=dict(index=image(SN,80)))]
for name,V,N,U,F,ao,reg,th in parts:
    cav=np.stack([ao*255,np.full(len(ao),128.),reg*255,np.full(len(ao),255.)],1).astype(np.uint8); J['meshes'].append(dict(name=name,primitives=[dict(attributes=dict(POSITION=acc(V.astype(np.float32),'VEC3',5126,mm=True),NORMAL=acc(N.astype(np.float32),'VEC3',5126),TEXCOORD_0=acc(U.astype(np.float32),'VEC2',5126),_CAV=acc(cav,'VEC4',5121,True)),indices=acc(F.astype(np.uint16).ravel(),'SCALAR',5123,t=34963),material=0)])); J['nodes'].append(dict(name=name,mesh=len(J['meshes'])-1,extras=dict(throat=[round(float(x),4) for x in th]))); J['scenes'][0]['nodes'].append(len(J['nodes'])-1)
while len(buf)%4: buf.append(0)
J['buffers']=[dict(byteLength=len(buf))]; j=json.dumps(J,separators=(',',':')).encode(); j+=b' '*(-len(j)%4); open(OUT,'wb').write(b'glTF'+struct.pack('<II',2,28+len(j)+len(buf))+struct.pack('<II',len(j),0x4E4F534A)+j+struct.pack('<II',len(buf),0x004E4942)+bytes(buf)); print(round(os.path.getsize(OUT)/1e6,2),'MB'); SC.save('/tmp/hs.png'); SN.save('/tmp/hn.png')
