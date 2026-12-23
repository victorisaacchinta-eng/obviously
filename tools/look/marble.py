# Pride's place above the clouds: columns, steps that build themselves, a round court, plinths, statues of you, and the elder dragon in marble, whole and in pieces. All in metres. -> public/m/marble.glb
# _cav: r hidden, g edge, b part (0 stone, 1 eye, 3 broken face), a 1
import bpy,numpy as np,json,struct,io,sys,math,trimesh
from PIL import Image; from trimesh.ray.ray_pyembree import RayMeshIntersector; from scipy.spatial import cKDTree
OUT='/home/claude/dragon/public/m/marble.glb'; rng=np.random.default_rng(12); OUTM=[]; Dd=rng.normal(size=(72,3)); Dd/=np.linalg.norm(Dd,axis=1)[:,None]
def ns(p,s,seed):
    a=np.zeros(len(p)); r=np.random.default_rng(seed)
    for o in range(4): k=r.normal(size=(3,3))*s*(1.9**o); ph=r.uniform(0,6.28,3); a+=np.sin(p@k.T+ph).sum(1)/3/(1.7**o)
    return a/2
def normals(P,F,key=None):
    N=np.zeros_like(P); f=np.cross(P[F[:,1]]-P[F[:,0]],P[F[:,2]]-P[F[:,0]]); [np.add.at(N,F[:,i],f) for i in range(3)]
    if key is not None: S=np.zeros((key.max()+1,3)); np.add.at(S,key,N); N=S[key]
    return N/(np.linalg.norm(N,axis=1)[:,None]+1e-12)
def crease(P,F,deg=38):
    """split the points where the surface has a sharp edge: smooth on both sides, hard between them"""
    m=trimesh.Trimesh(P,F,process=False); m.merge_vertices(digits_vertex=5); P,F=np.array(m.vertices),np.array(m.faces); fn=np.cross(P[F[:,1]]-P[F[:,0]],P[F[:,2]]-P[F[:,0]]); ar=np.linalg.norm(fn,axis=1); ok=ar>1e-9; F,fn,ar=F[ok],fn[ok],ar[ok]; u=fn/ar[:,None]; by=[[] for _ in range(len(P))]
    for i,f in enumerate(F):
        for v in f: by[v].append(i)
    c=math.cos(math.radians(deg)); N=np.zeros((len(F),3,3))
    for i,f in enumerate(F):
        for k,v in enumerate(f): L=np.array(by[v]); g=u[L]@u[i]>c; N[i,k]=fn[L[g]].sum(0)
    N/=np.linalg.norm(N,axis=2)[:,:,None]+1e-12; q=np.concatenate([F.reshape(-1,1).astype(float),np.round(N.reshape(-1,3)*60)],1); _,ix,inv=np.unique(q,axis=0,return_index=True,return_inverse=True); inv=inv.reshape(-1); return P[F.reshape(-1)[ix]],N.reshape(-1,3)[ix],inv.reshape(-1,3)
def shade(P,N,F,reach,extra=None):
    """how hidden and how sharp every point is"""
    A=trimesh.Trimesh(P,F,process=False) if extra is None else trimesh.util.concatenate([trimesh.Trimesh(P,F,process=False),extra]); R=RayMeshIntersector(A); occ=np.zeros(len(P))
    for q0 in Dd:
        q=np.tile(q0,(len(P),1)); sg=np.sign((q*N).sum(1)); sg[sg==0]=1; q=q*sg[:,None]; w=(q*N).sum(1); l=np.full(len(P),1e9); o=P+N*reach*.012; loc,ir,_=R.intersects_location(o,q,multiple_hits=False); l[ir]=np.linalg.norm(loc-o[ir],axis=1); occ+=w*np.clip(1-l/reach,0,1)*2
    ao=np.clip(1-occ/len(Dd),0,1); k=np.unique(np.round(P,4),axis=0,return_inverse=True)[1].reshape(-1); e=np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]); dv=P[e[:,1]]-P[e[:,0]]; NN=np.zeros((k.max()+1,3)); np.add.at(NN,k,N); NN/=np.linalg.norm(NN,axis=1)[:,None]+1e-9; c=-(dv*NN[k[e[:,0]]]).sum(1)/(np.linalg.norm(dv,axis=1)+1e-9); L=np.zeros(k.max()+1); n=np.zeros(k.max()+1); np.add.at(L,k[e[:,0]],c); np.add.at(n,k[e[:,0]],1); return ao,np.clip(.5+(L/np.maximum(n,1))[k]*1.1,0,1)
def put(name,P,F,reach=1.,deg=38,part=None,extra=None,N=None,x=None,smooth=False):
    if N is None: P,N,F=crease(P,F,deg)
    ao,ed=shade(P,N,F,reach,extra); p=np.zeros(len(P)) if part is None else (part(P,N) if callable(part) else part); OUTM.append((name,P,N,None,np.stack([ao*255,ed*255,p*51,np.full(len(P),255.)],1).clip(0,255).astype(np.uint8),F,x or {})); print(name,len(F),'tris',len(P),'points',P.min(0).round(2),P.max(0).round(2),'ao',ao.mean().round(2),flush=True)
def grid(P,flip=False,closeu=False):
    n,m=P.shape[:2]; I=np.arange(n*m).reshape(n,m); 
    F=np.concatenate([np.stack([I[:-1,:-1],I[1:,:-1],I[1:,1:]],-1).reshape(-1,3),np.stack([I[:-1,:-1],I[1:,1:],I[:-1,1:]],-1).reshape(-1,3)]); return P.reshape(-1,3),(F[:,::-1] if flip else F)
def join(L):
    P=[];F=[];o=0
    for p,f in L: P.append(p); F.append(f+o); o+=len(p)
    return np.concatenate(P),np.concatenate(F)
def lathe(prof,n=48,flute=None):
    """prof: (radius, height) from the bottom up. flute(a, y): how much is cut away"""
    a=np.linspace(0,2*np.pi,n+1); P=np.zeros((len(prof),n+1,3))
    for i,(r,y) in enumerate(prof): q=r-(flute(a,y) if flute else 0); P[i,:,0]=np.cos(a)*q; P[i,:,2]=np.sin(a)*q; P[i,:,1]=y
    P[:,-1]=P[:,0]; return grid(P,flip=False)
def box(c,h,n=(2,2,2),r=.02,amp=.006,sc=6,seed=0):
    """a cut stone: round edges, a chip here and there"""
    L=[]; h=np.array(h)/2.
    for a in range(3):
        b,q=(a+1)%3,(a+2)%3; tb=np.concatenate([[-1],np.linspace(-1+r/h[b],1-r/h[b],n[b]+1),[1]]); tq=np.concatenate([[-1],np.linspace(-1+r/h[q],1-r/h[q],n[q]+1),[1]]); B,Q=np.meshgrid(tb,tq,indexing='ij')
        for s in(-1,1): P=np.zeros(B.shape+(3,)); P[...,a]=s*h[a]; P[...,b]=B*h[b]; P[...,q]=Q*h[q]; L.append(grid(P,flip=s<0))
    P,F=join(L); I=np.clip(P,-(h-r),h-r); d=P-I; l=np.linalg.norm(d,axis=1); P=I+d/np.maximum(l,1e-9)[:,None]*np.minimum(r,l)[:,None]
    e=(np.abs(P)>h-r*1.6).sum(1)>=2; k=ns(P,sc,seed+5); P=P-np.sign(P)*(e*np.clip(k-.25,0,1)*(r*2.4+.02))[:,None]*np.array([1,.8,1]); P+=np.stack([ns(P,sc,seed+i) for i in range(3)],1)*amp; return P+np.array(c),F
tilt=lambda P,a,ax: P@{'x':np.array([[1,0,0],[0,math.cos(a),math.sin(a)],[0,-math.sin(a),math.cos(a)]]),'z':np.array([[math.cos(a),math.sin(a),0],[-math.sin(a),math.cos(a),0],[0,0,1]]),'y':np.array([[math.cos(a),0,-math.sin(a)],[0,1,0],[math.sin(a),0,math.cos(a)]])}[ax]
# ---- the columns: seven metres, twenty flutes, a torus at the foot, a cushion and a square plate on top
H,R0,R1=7.,.52,.43
def shaft(y0,y1,rows=14,top=None,seed=1):
    a=np.linspace(0,2*np.pi,20*4+1); ys=np.linspace(y0,y1,rows); P=np.zeros((rows,len(a),3)); 
    for i,y in enumerate(ys):
        k=y/H; r=R0+(R1-R0)*k**1.7; f=.052*np.abs(np.sin(a*10))**.55*min(1,(y-y0)*4+.0)*(1 if top else min(1,(y1-y)*4)); yy=np.full(len(a),y); 
        if top is not None: yy=np.minimum(yy,top(a)); 
        q=r-f; P[i,:,0]=np.cos(a)*q; P[i,:,2]=np.sin(a)*q; P[i,:,1]=yy
    p,F=grid(P); w=ns(p,2.2,seed); p[:,[0,2]]*=(1-.10*np.clip(w-.42,0,1))[:,None]; return p,F
base=lambda: join([box((0,.09,0),(1.42,.18,1.42),(4,1,4),.02,.006,4,3),lathe([(.70,.18),(.735,.22),(.735,.29),(.69,.335),(.61,.35),(.60,.385),(.65,.42),(.655,.46),(.62,.495),(.55,.51),(.535,.56)],40)])
cap=lambda: join([lathe([(.415,6.42),(.46,6.43),(.46,6.47),(.425,6.48),(.43,6.55),(.50,6.62),(.585,6.70),(.62,6.75),(.61,6.79)],40),box((0,6.89,0),(1.36,.21,1.36),(4,1,4),.02,.008,4,9)])
P,F=join([base(),shaft(.54,6.44),cap()]); put('col0',P,F,1.2,40)
def top(a): # steps and slants, like a stick that was snapped
    k=(a/(2*np.pi)*7)%7; j=np.floor(k).astype(int)%7; h=np.array([4.1,3.55,3.75,2.9,3.1,3.45,3.95]); g=np.array([.35,-.3,.25,.4,-.25,.3,-.35]); return h[j]+g[j]*(k-np.floor(k)-.5)+.035*np.sin(a*23)+.03*np.sin(a*37)
def snapped(rim,up,seed,flat=.10):
    """where stone has broken: planes that meet in hard edges, no soft folds. rim: the last ring of the shaft"""
    r_=np.random.default_rng(seed); n=len(rim); c=rim.mean(0); K=(1,.86,.70,.54,.38,.22,.08,0); T=np.zeros((len(K),n,3)); pts=r_.uniform(-.55,.55,(9,2)); nn=r_.normal(size=(9,2))*.42; h0=r_.normal(size=9)*flat
    for i,k in enumerate(K):
        q=c+(rim-c)*[k,1,k]; e=(q[:,None,[0,2]]-pts[None]); d=np.linalg.norm(e,axis=2); m=d.argmin(1); f=h0[m]+(e[np.arange(n),m]*nn[m]).sum(1); mix=1-k**3; T[i]=q; T[i,:,1]=rim[:,1]*(1-mix)+(c[1]+f*up)*mix+(r_.normal(size=n-1)*.012 if 0 else np.concatenate([r_.normal(size=n-1)*.014,[0]]))*(0<k<1)
    T[:,-1]=T[:,0]; return T
def broken(top,seed):
    p,F=shaft(.54,4.4,12,top,seed); return join([(p,F),grid(snapped(p.reshape(12,81,3)[-1],1,seed,.16))])
P,F=join([base(),broken(top,4)]); put('col1',P,F,1.2,28,part=lambda P,N:(N[:,1]>.45)*(P[:,1]>2.3)*3.)
# ---- the same column with few triangles, for the ones that stick out of its neck far away
def thin():
    a=np.linspace(0,2*np.pi,41); L=[]; ys=[.5,3.4,6.45]; P=np.zeros((3,41,3))
    for i,y in enumerate(ys): r=R0+(R1-R0)*(y/H)**1.7-.05*(np.arange(41)%2); P[i,:,0]=np.cos(a)*r; P[i,:,2]=np.sin(a)*r; P[i,:,1]=y
    L.append(grid(P)); L.append(lathe([(.70,.18),(.73,.27),(.60,.36),(.64,.45),(.53,.56)],16)); L.append(lathe([(.42,6.42),(.60,6.72),(.60,6.79)],16)); L.append(box((0,.09,0),(1.42,.18,1.42),(1,1,1),.02,0,4,3)); L.append(box((0,6.89,0),(1.36,.21,1.36),(1,1,1),.02,0,4,9)); return join(L)
P,F=thin(); put('colN',P,F,1.2,40)
# ---- a piece of the same shaft that lies on the floor
def drum(l,seed):
    p,F=shaft(1.,1.+l,6,None,seed); q=p.reshape(6,81,3); P,F=join([(p,F),grid(snapped(q[-1],1,seed+1,.07)),grid(snapped(q[0],-1,seed+2,.05),flip=True)]); P[:,1]-=1.+l/2; return tilt(P,np.pi/2,'z'),F
P,F=drum(1.5,8); put('drum',P,F,1.2,26)
# ---- three stones for the steps, 1.47 wide, .2 high, .56 deep, with a nose
for i in range(3): P,F=box((0,-.13,0),(1.47-.012,.26,.60),(7,1,3),.022,.007,5,20+i); P[:,2]+=np.clip(P[:,1]+.05,0,1)*.35; put(f'step{i}',P,F,.6,36)
# ---- the court: rings of stones with joints, a broken rim, a round plate in the middle
R=15.; L=[]; ring=[(0,1.55,1),(1.6,3.9,10),(3.95,6.6,16),(6.65,9.5,22),(9.55,12.4,28),(12.45,15.,34)]
for q,(r0,r1,n) in enumerate(ring):
    for i in range(n):
        g=.018; a0=i/n*2*np.pi+q*.37; a1=a0+2*np.pi/n; m=max(2,int(np.ceil((a1-a0)*r1/1.1))) if n>1 else 40; ra=np.linspace(r0,r1,3 if n>1 else 3); dy=rng.normal()*.014; tx,tz=rng.normal(size=2)*.004; out=r1
        if q==5:
            k=rng.random(); th=(a0+a1)/2; north=np.cos(th-(-np.pi/2))>.86
            if k<.22 and not north: continue
            if k<.5 and not north: out=r0+(r1-r0)*rng.uniform(.45,.8)
        ra=np.linspace(r0,out,3); aa=np.linspace(a0+(g/max(r1,1) if n>1 else 0),a1-(g/max(r1,1) if n>1 else 0),m+1); T=np.zeros((len(ra)+4,len(aa),3)); rr=[ra[0]+.0,*([ra[0]+.03] if r0>0 else [.001]),*ra[1:-1],ra[-1]-.03,ra[-1],ra[-1]]; yy=[-.34,0,*([0]*(len(ra)-2)),0,-.03,-.34]; T=np.zeros((len(rr),len(aa),3))
        for j,(r_,y_) in enumerate(zip(rr,yy)): jag=(.10*np.sin(aa*31+i)+.07*np.sin(aa*67+i*2))*(q==5)*(j>=len(rr)-3) ; T[j,:,0]=np.cos(aa)*(r_+jag); T[j,:,2]=np.sin(aa)*(r_+jag); T[j,:,1]=y_+(dy+tx*T[j,:,0]+tz*T[j,:,2] if y_>-.2 else 0)
        P,F=grid(T,flip=True); L.append((P,F))
        if n>1:
            for s,j in((1,0),(-1,-1)): # the two sides of the joint
                e=T[:,j]; B=np.stack([e,np.stack([e[:,0],np.full(len(e),-.34),e[:,2]],1)],1); L.append(grid(B,flip=s<0))
P,F=join(L); P+=np.stack([np.zeros(len(P)),ns(P,1.3,31)*.012,np.zeros(len(P))],1); under=trimesh.Trimesh(*lathe([(15.5,-.36),(.01,-.355)],30)); put('court',P,F,.7,30,extra=under)
# ---- what carries it: a cornice with teeth, a drum with half columns, down into the clouds
n=144; a=np.linspace(0,2*np.pi,n+1); prof=[(15.05,-.36),(15.35,-.40),(15.42,-.62),(15.1,-.78),(14.75,-.86),(14.70,-1.3),(14.35,-1.42),(14.30,-1.9),(14.05,-2.0),(14.0,-5),(14.0,-9),(14.0,-16)]; T=np.zeros((len(prof),n+1,3))
for i,(r,y) in enumerate(prof): q=r-(.30*(np.arange(n+1)%4>1) if 4<=i<=5 else 0)+(.42*np.clip(np.cos(a*24),0,1)**.5 if i>=8 else 0); T[i,:,0]=np.cos(a)*q; T[i,:,2]=np.sin(a)*q; T[i,:,1]=y
T[:,-1]=T[:,0]; P,F=grid(T,flip=True); fl=lathe([(14.9,-.35),(.01,-.349)],36); P,F=join([(P,F),(fl[0],fl[1])]); P+=np.stack([ns(P,.8,50+i) for i in range(3)],1)*[.05,.02,.05]; put('skirt',P,F,2.2,34)
# ---- a plinth that grows: a moulded top, and a shaft that goes down a long way
P,F=join([box((0,-.10,0),(1.62,.20,1.62),(5,1,5),.03,.006,4,61),box((0,-.27,0),(1.42,.14,1.42),(4,1,4),.03,.005,4,62),box((0,-3.4,0),(1.16,6.2,1.16),(3,7,3),.03,.008,3,63)]); put('plinth',P,F,.8,36)
# ---- and one that stands: for the statues
P,F=join([box((0,.10,0),(1.5,.20,1.5),(4,1,4),.03,.006,4,71),box((0,.58,0),(1.16,.78,1.16),(3,3,3),.02,.006,4,72),box((0,1.04,0),(1.42,.16,1.42),(4,1,4),.03,.006,4,73)]); put('foot',P,F,.8,36)
# ---- you, in marble
def statue(name,out,want):
    d=np.load(f'/home/claude/look/pose/{name}.npz',allow_pickle=True); L=[]
    for i,k in enumerate(d['names']): L.append((d[f'v{i}'].astype(float),d[f'i{i}'].astype(int)))
    bpy.ops.wm.read_factory_settings(use_empty=True); P,F=join(L); me=bpy.data.meshes.new('s'); me.from_pydata(P.tolist(),[],F.tolist()); o=bpy.data.objects.new('s',me); bpy.context.collection.objects.link(o); bpy.context.view_layer.objects.active=o; o.select_set(True); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=.0006); bpy.ops.object.mode_set(mode='OBJECT'); m=o.modifiers.new('d','DECIMATE'); m.ratio=want/len(o.data.polygons); m.use_collapse_triangulate=True; bpy.ops.object.modifier_apply(modifier='d')
    P=np.array([v.co for v in o.data.vertices]); F=np.array([list(p.vertices) for p in o.data.polygons]); N=normals(P,F); put(out,P,F,.5,N=N)
statue('kneel','youK',7000); statue('stance','youS',6500); statue('wave','youW',6500); statue('lunge','youL',6500)
# ---- the head
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath='/home/claude/look/prep/elder.glb'); hi=[q for q in bpy.context.scene.objects if q.type=='MESH'][0]; bpy.context.view_layer.objects.active=hi; hi.select_set(True); bpy.ops.object.transform_apply(location=True,rotation=True,scale=True); at=[a.name for a in hi.data.attributes]; print(at)
s=trimesh.load('/home/claude/look/prep/elder.glb',process=False,force='mesh'); b=open('/home/claude/look/prep/elder.glb','rb').read(); n=struct.unpack('<I',b[12:16])[0]; J0=json.loads(b[20:20+n]); pr=J0['meshes'][0]['primitives'][0]['attributes']; ac=J0['accessors'][pr['_CAV']]; bv=J0['bufferViews'][ac['bufferView']]; reg0=np.frombuffer(b,np.uint8,ac['count']*4,28+n+bv.get('byteOffset',0)).reshape(-1,4)[:,2]/255.
bpy.ops.object.duplicate(); o=bpy.context.view_layer.objects.active; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=.0002); bpy.ops.object.mode_set(mode='OBJECT'); WANT=19000; CE=1024
m=o.modifiers.new('d','DECIMATE'); m.ratio=min(1,WANT/sum(len(p.vertices)-2 for p in o.data.polygons)); m.use_collapse_triangulate=True; bpy.ops.object.modifier_apply(modifier='d'); m=o.modifiers.new('t','TRIANGULATE'); bpy.ops.object.modifier_apply(modifier='t'); bpy.ops.object.shade_smooth()
while o.data.uv_layers: o.data.uv_layers.remove(o.data.uv_layers[0])
o.data.uv_layers.new(name='u'); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=np.radians(62),island_margin=.003,area_weight=.2,correct_aspect=False,scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT')
o.data.materials.clear(); mt=bpy.data.materials.new('low'); mt.use_nodes=True; o.data.materials.append(mt); sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.device='CPU'; sc.cycles.samples=2; bk=sc.render.bake; bk.use_selected_to_active=True; bk.cage_extrusion=.008; bk.max_ray_distance=.02; bk.margin=6
im=bpy.data.images.new('N',CE,CE,alpha=False); im.colorspace_settings.name='Non-Color'; tx=mt.node_tree.nodes.new('ShaderNodeTexImage'); tx.image=im; mt.node_tree.nodes.active=tx; bpy.ops.object.select_all(action='DESELECT'); hi.select_set(True); o.select_set(True); bpy.context.view_layer.objects.active=o; bpy.ops.object.bake(type='NORMAL')
a_=np.empty(CE*CE*4,np.float32); im.pixels.foreach_get(a_); SN=Image.fromarray((np.clip(a_.reshape(CE,CE,4)[::-1,:,:3],0,1)*255).astype(np.uint8)); me=o.data; nv=len(me.vertices); co=np.empty(nv*3,np.float32); me.vertices.foreach_get('co',co); co=co.reshape(-1,3); nl=len(me.loops); li=np.empty(nl,np.int32); me.loops.foreach_get('vertex_index',li); uv=np.empty(nl*2,np.float32); me.uv_layers.active.data.foreach_get('uv',uv); uv=uv.reshape(-1,2); vn=np.empty(nv*3,np.float32); me.vertices.foreach_get('normal',vn); vn=vn.reshape(-1,3)
key=np.concatenate([li[:,None],np.round(uv*8192).astype(np.int32)],1); _,ix,F=np.unique(key,axis=0,return_index=True,return_inverse=True); F=F.reshape(-1,3); T_=lambda a: a[:,[0,2,1]]*[1,1,-1]; V=T_(co)[li[ix]]; N=T_(vn)[li[ix]]; N/=np.linalg.norm(N,axis=1)[:,None]+1e-9; U=np.stack([uv[ix,0],1-uv[ix,1]],1); ao,ed=shade(V,N,F,.16); reg=reg0[cKDTree(np.array(s.vertices)).query(V)[1]]; part=np.where(reg>.8,1.,np.where(reg>.3,2.,0.)); print('head',len(F),V.min(0).round(3),V.max(0).round(3),'eyes',V[part==1].mean(0).round(3) if (part==1).any() else None, [V[(part==1)&(V[:,0]*q>0)].mean(0).round(3).tolist() for q in(-1,1)])
cavf=lambda a,g,b: np.stack([a*255,g*255,b*51,np.full(len(a),255.)],1).clip(0,255).astype(np.uint8); OUTM.append(('head',V,N,U,cavf(ao,ed,part),F,dict(eyes=[V[(part==1)&(V[:,0]*q>0)].mean(0).tolist() for q in(-1,1)])))
# in pieces as thick as a hand
P0=V[rng.choice(len(V),1)]
while len(P0)<14: dd=cKDTree(P0).query(V)[0]; P0=np.concatenate([P0,V[[np.argmax(dd*rng.uniform(.75,1,len(V)))]]])
c=V[F].mean(1); j=np.stack([np.sin(c[:,1]*47+c[:,2]*31),np.sin(c[:,2]*41+c[:,0]*37),np.sin(c[:,0]*43+c[:,1]*29)],1)*.022; cell=cKDTree(P0).query(c+j)[1]; TH=.05; wid=cKDTree(np.unique(V.round(4),axis=0)).query(V)[1]
for i in range(14):
    f=F[cell==i]
    if len(f)<30: continue
    us,inv=np.unique(f,return_inverse=True); f2=inv.reshape(-1,3); v,n,u=V[us],N[us],U[us]; m_=v.mean(0); vi=v-n*TH; b=np.concatenate([f2[:,[0,1]],f2[:,[1,2]],f2[:,[2,0]]]); kk=np.sort(wid[us][b],1); _,first,count=np.unique(kk,axis=0,return_index=True,return_counts=True); rim=b[first[count==1]]; A,B=rim[:,0],rim[:,1]; quad=np.stack([v[A],v[B],vi[B],vi[A]],1); qn=np.cross(quad[:,1]-quad[:,0],quad[:,3]-quad[:,0]); qn/=np.linalg.norm(qn,axis=1)[:,None]+1e-9; q=np.arange(len(rim))*4+len(v); e4=np.full(len(rim)*4,1.)
    OUTM.append((f'h{i}',np.concatenate([v,quad.reshape(-1,3)])-m_,np.concatenate([n,np.repeat(qn,4,0)]),np.concatenate([u,np.stack([u[A],u[B],u[B],u[A]],1).reshape(-1,2)]),np.concatenate([cavf(ao[us],ed[us],part[us]),cavf(e4*.8,e4*.6,e4*3)]),np.concatenate([f2,np.stack([q,q+1,q+2],1),np.stack([q,q+2,q+3],1)]),dict(at=m_.tolist(),r=float(np.linalg.norm(v-m_,axis=1).max()))))
# ---- the file
buf=bytearray(); J=dict(asset=dict(version='2.0',generator='marble.py'),scene=0,extensionsUsed=['EXT_texture_webp'],nodes=[],meshes=[],accessors=[],bufferViews=[],materials=[],textures=[],images=[],samplers=[{}],scenes=[dict(nodes=[])])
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
f_=io.BytesIO(); SN.save(f_,'WEBP',quality=80,method=6); J['images'].append(dict(bufferView=view(f_.getvalue()),mimeType='image/webp')); J['textures'].append(dict(sampler=0,extensions=dict(EXT_texture_webp=dict(source=0)))); J['materials']=[dict(name='stone',pbrMetallicRoughness=dict(metallicFactor=0,roughnessFactor=.5)),dict(name='head',pbrMetallicRoughness=dict(metallicFactor=0,roughnessFactor=.5),normalTexture=dict(index=0))]; print('picture',len(f_.getvalue())//1024,'kB')
for n,V_,N_,U_,C_,F_,x in OUTM:
    at=dict(POSITION=acc(V_.astype(np.float32),'VEC3',5126,mm=True),NORMAL=acc(N_.astype(np.float32),'VEC3',5126),_CAV=acc(C_,'VEC4',5121,True)); 
    if U_ is not None: at['TEXCOORD_0']=acc(U_.astype(np.float32),'VEC2',5126)
    big=len(V_)>65535; J['meshes'].append(dict(name=n,primitives=[dict(attributes=at,indices=acc(F_.astype(np.uint32 if big else np.uint16).ravel(),'SCALAR',5125 if big else 5123,t=34963),material=1 if U_ is not None else 0)])); J['nodes'].append(dict(name=n,mesh=len(J['meshes'])-1,extras=x)); J['scenes'][0]['nodes'].append(len(J['nodes'])-1)
while len(buf)%4: buf.append(0)
J['buffers']=[dict(byteLength=len(buf))]; j=json.dumps(J,separators=(',',':')).encode(); j+=b' '*(-len(j)%4); open(OUT,'wb').write(b'glTF'+struct.pack('<II',2,28+len(j)+len(buf))+struct.pack('<II',len(j),0x4E4F534A)+j+struct.pack('<II',len(buf),0x004E4942)+bytes(buf)); print('->',round((28+len(j)+len(buf))/1e6,2),'MB')
