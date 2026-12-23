# the wooden chapel on the hill (Karelian Orthodox Chapel by andrea.notarstefano, CC BY 4.0) made ready for the game: turned round, 19 m high,
# the tower top is its own piece (it breaks off), a beam for the bell, panes with light behind them, and a light version for far away. -> public/m/church.glb
import bpy,numpy as np,json,struct,io,os,trimesh
from PIL import Image; from trimesh.ray.ray_pyembree import RayMeshIntersector
OUT='/home/claude/dragon/public/m/church.glb'; H=19.; rng=np.random.default_rng(2); SRC='/home/claude/look/prep/chapel.glb'
def load(want):
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=SRC); o=[q for q in bpy.context.scene.objects if q.type=='MESH'][0]; bpy.context.view_layer.objects.active=o; o.select_set(True); bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
    n=sum(len(p.vertices)-2 for p in o.data.polygons)
    if want<n: m=o.modifiers.new('d','DECIMATE'); m.ratio=want/n; m.use_collapse_triangulate=True; bpy.ops.object.modifier_apply(modifier='d')
    m=o.modifiers.new('t','TRIANGULATE'); bpy.ops.object.modifier_apply(modifier='t'); me=o.data; nl=len(me.loops); co=np.empty(len(me.vertices)*3,np.float32); me.vertices.foreach_get('co',co); co=co.reshape(-1,3); li=np.empty(nl,np.int32); me.loops.foreach_get('vertex_index',li); uv=np.empty(nl*2,np.float32); me.uv_layers.active.data.foreach_get('uv',uv); no=np.empty(nl*3,np.float32); me.corner_normals.foreach_get('vector',no); im={x.image.name:x.image for x in o.data.materials[0].node_tree.nodes if x.type=='TEX_IMAGE'}
    T=lambda a:np.stack([-a[:,0],a[:,2],a[:,1]],1) # Blender to the game, and turned round: the tower looks at the valley
    P=T(co)[li]; P=(P+[0,.5,0])*H; P=P*[1,1,1]; N=T(no.reshape(-1,3)); uv=uv.reshape(-1,2); return P.reshape(-1,3,3),N.reshape(-1,3,3),np.stack([uv[:,0],1-uv[:,1]],1).reshape(-1,3,2),im
def pack(P,N,U,occl):
    k=np.concatenate([np.round(P.reshape(-1,3)*500),np.round(N.reshape(-1,3)*20),np.round(U.reshape(-1,2)*4096)],1).astype(np.int32); _,ix,inv=np.unique(k,axis=0,return_index=True,return_inverse=True); V=P.reshape(-1,3)[ix]; n=N.reshape(-1,3)[ix]; u=U.reshape(-1,2)[ix]; F=inv.reshape(-1,3); ln=np.linalg.norm(n,axis=1)[:,None]; n=np.where(ln>.5,n/np.maximum(ln,1e-9),[0,1,0])
    D=rng.normal(size=(72,3)); D/=np.linalg.norm(D,axis=1)[:,None]; oc=np.zeros(len(V)); 
    for d in D: q=np.tile(d,(len(V),1)); s=np.sign((q*n).sum(1)); s[s==0]=1; q=q*s[:,None]; w=(q*n).sum(1); l=np.full(len(V),99.); lo,ir,_=occl.intersects_location(V+n*.03,q,multiple_hits=False); l[ir]=np.linalg.norm(lo-(V+n*.03)[ir],axis=1); oc+=w*np.clip(1-l/2.6,0,1)*2
    # the ground hides light too
    oc=oc/len(D); ao=np.clip(1-oc,0,1); cav=np.stack([ao*255,np.full(len(V),128.),np.zeros(len(V)),np.full(len(V),255.)],1).astype(np.uint8); return V.astype(np.float32),n.astype(np.float32),u.astype(np.float32),F.astype(np.uint32),cav
P,N,U,im=load(15500); full=trimesh.Trimesh(P.reshape(-1,3),np.arange(len(P)*3).reshape(-1,3),process=False); R=RayMeshIntersector(full)
tx,tz=-.0385*H,.2396*H; top=lambda P:(P[...,1].min(1)>.541*H)&(np.abs(P[...,0]-tx).max(1)<.2*H)&(np.abs(P[...,2]-tz).max(1)<.2*H); s=top(P); print('tris',len(P),'tower top',s.sum(),'pivot',tx,tz)
def hit(o,d):
    lo,ir,it=R.intersects_location(np.array([o],float),np.array([d],float),multiple_hits=False); i=it[0]; b=trimesh.triangles.points_to_barycentric(P[i][None],lo)[0]; return lo[0],(U[i]*b[:,None]).sum(0)
# the panes: a little in front of the glass
wins=[]; 
for x,y in ((-.056,.23),(-.022,.23)): p,_=hit((x*H,y*H,12),(0,0,-1)); wins.append(('z',p,.0125*H,.018*H))
for z,y in ((-.261,.236),(.001,.21)): p,_=hit((-12,y*H,z*H),(1,0,0)); wins.append(('x',p,.0115*H,.018*H))
pv=[];pu=[];pf=[]
for ax,p,a,b in wins:
    i=len(pv); print('pane',ax,p.round(2)); 
    for sx,sy in((-1,-1),(1,-1),(1,1),(-1,1)): pv.append([p[0]+sx*a,p[1]+sy*b,p[2]+.012] if ax=='z' else [p[0]-.012,p[1]+sy*b,p[2]+sx*a]); pu.append([(sx+1)/2,(sy+1)/2])
    pf+=[[i,i+1,i+2],[i,i+2,i+3]]
# the beam for the bell, out of the same logs as the wall
p0,u0=hit((-.12*H,.14*H,12),(0,0,-1)); p1,u1=hit((.03*H,.14*H,12),(0,0,-1)); _,u2=hit((-.12*H,.150*H,12),(0,0,-1)); du=u1-u0; dv=(u2-u0); print('log',u0,u1,u2,p0.round(2))
bp=[];bn=[];bu=[]
def stick(a,b,r,k=10):
    a,b=np.array(a,float),np.array(b,float); d=b-a; L=np.linalg.norm(d); d/=L; s_=np.cross(d,[0,1.,0]) if abs(d[1])<.9 else np.cross(d,[1.,0,0]); s_/=np.linalg.norm(s_); t=np.cross(s_,d); seg=6; ring=[]
    for i in range(seg+1): c=a+d*L*i/seg; rr=r*(1+.05*np.sin(i*2.3)); ring.append([(c+(s_*np.cos(q)+t*np.sin(q))*rr*(1+.03*np.sin(3*q+i)),s_*np.cos(q)+t*np.sin(q),u0+du*(.04+.92*i/seg)*min(1,L/2.8)+dv*(abs(((j/k*2)%2)-1)-.5)*.9) for j,q in enumerate(np.linspace(0,2*np.pi,k+1))])
    for i in range(seg):
        for j in range(k):
            A,B,C,D_=ring[i][j],ring[i+1][j],ring[i+1][j+1],ring[i][j+1]
            for t3 in((A,B,C),(A,C,D_)): 
                fn=np.cross(t3[1][0]-t3[0][0],t3[2][0]-t3[0][0]); t3=t3 if np.dot(fn,t3[0][1])>0 else (t3[0],t3[2],t3[1]); bp.append([q[0] for q in t3]); bn.append([q[1] for q in t3]); bu.append([q[2] for q in t3])
    for e,sg in((0,-1),(seg,1)):
        c=a+d*L*e/seg
        for j in range(k):
            t3=[(c,d*sg,u0+du*.5),(ring[e][j][0],d*sg,ring[e][j][2]),(ring[e][j+1][0],d*sg,ring[e][j+1][2])]; fn=np.cross(t3[1][0]-t3[0][0],t3[2][0]-t3[0][0]); t3=t3 if np.dot(fn,d*sg)>0 else [t3[0],t3[2],t3[1]]; bp.append([q[0] for q in t3]); bn.append([q[1] for q in t3]); bu.append([q[2] for q in t3])
bz=.375*H; by=.395*H; stick((tx,by,bz-1.5),(tx,by,bz+2.75),.17); stick((tx,by-1.75,bz-.25),(tx,by-.1,bz+1.75),.11,8)
stick((tx-.5,by+.1,bz+2.1),(tx+.5,by+.1,bz+2.1),.07,8)
Pn=np.concatenate([P[~s],np.array(bp)]); Nn=np.concatenate([N[~s],np.array(bn)]); Un=np.concatenate([U[~s],np.array(bu)]); piv=np.array([tx,.552*H,tz])
parts=[('church',pack(Pn,Nn,Un,R),None),('spire',pack(P[s],N[s],U[s],R),piv)]
P2,N2,U2,im=load(2600); R2=RayMeshIntersector(trimesh.Trimesh(P2.reshape(-1,3),np.arange(len(P2)*3).reshape(-1,3),process=False)); s2=top(P2); parts+=[('church_far',pack(P2[~s2],N2[~s2],U2[~s2],R2),None),('spire_far',pack(P2[s2],N2[s2],U2[s2],R2),piv)]
def px(i,sz): a=np.empty(i.size[0]*i.size[1]*4,np.float32); i.pixels.foreach_get(a); return Image.fromarray((np.clip(a.reshape(i.size[1],i.size[0],4)[::-1,:,:3],0,1)*255).astype(np.uint8)).resize((sz,sz),Image.LANCZOS)
I={k.split('_')[-1].split('.')[0]:px(v,1024 if k.endswith(('_c','_n')) or '_c' in k or '_n' in k else 512) for k,v in im.items()}; print(list(I))
buf=bytearray(); J=dict(asset=dict(version='2.0',generator='church.py'),scene=0,extensionsUsed=['EXT_texture_webp'],nodes=[],meshes=[],accessors=[],bufferViews=[],materials=[],textures=[],images=[],samplers=[{}],scenes=[dict(nodes=[])])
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
orm=image(I['orm'],70); J['materials']=[dict(name='church',pbrMetallicRoughness=dict(baseColorTexture=dict(index=image(I['c'],80)),metallicRoughnessTexture=dict(index=orm),metallicFactor=0,roughnessFactor=1),normalTexture=dict(index=image(I['n'],76)),doubleSided=True)]
for name,(V,n,u,F,cav),pv_ in parts:
    if pv_ is not None: V=(V-pv_).astype(np.float32)
    big=len(V)>65535; J['meshes'].append(dict(name=name,primitives=[dict(attributes=dict(POSITION=acc(V,'VEC3',5126,mm=True),NORMAL=acc(n,'VEC3',5126),TEXCOORD_0=acc(u,'VEC2',5126),_CAV=acc(cav,'VEC4',5121,True)),indices=acc((F if big else F.astype(np.uint16)).ravel(),'SCALAR',5125 if big else 5123,t=34963),material=0)])); nd=dict(name=name,mesh=len(J['meshes'])-1); 
    if pv_ is not None: nd['translation']=pv_.tolist()
    J['nodes'].append(nd); J['scenes'][0]['nodes'].append(len(J['nodes'])-1); print(name,len(F),'tris',len(V),'points')
V=np.array(pv,np.float32); J['meshes'].append(dict(name='panes',primitives=[dict(attributes=dict(POSITION=acc(V,'VEC3',5126,mm=True),TEXCOORD_0=acc(np.array(pu,np.float32),'VEC2',5126)),indices=acc(np.array(pf,np.uint16).ravel(),'SCALAR',5123,t=34963),material=0)])); J['nodes'].append(dict(name='panes',mesh=len(J['meshes'])-1)); J['scenes'][0]['nodes'].append(len(J['nodes'])-1)
while len(buf)%4: buf.append(0)
J['buffers']=[dict(byteLength=len(buf))]; j=json.dumps(J,separators=(',',':')).encode(); j+=b' '*(-len(j)%4); open(OUT,'wb').write(b'glTF'+struct.pack('<II',2,28+len(j)+len(buf))+struct.pack('<II',len(j),0x4E4F534A)+j+struct.pack('<II',len(buf),0x004E4942)+bytes(buf)); print(round(os.path.getsize(OUT)/1e6,2),'MB'); print('BELL',tx,by,bz+2.1)
