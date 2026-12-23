# the house: hewn wood, stones set one by one, rough plaster, and everything that lies around in it. All in metres, in the place where it stands in the game.
# -> public/m/room.glb with the meshes wood, plaster, slate, stone, floor (tiled surfaces) and props (one 2K sheet), each with corner data
import sys,json,struct,io,os,glob,math,numpy as np,bpy,trimesh
from PIL import Image,ImageDraw,ImageFilter
from trimesh.ray.ray_pyembree import RayMeshIntersector
rng=np.random.default_rng(7); OUT='/home/claude/dragon/public/m/room.glb'; PH='/home/claude/look/ph/model/'
D=dict(x=-.4,w=2.7,h=2.62); X0,X1,Z1,HT,WALL=-3.5,4.3,7.4,3.5,.45
M={k:[] for k in('wood','plaster','slate','stone','floor','snow','props')}
def ns(p,s,seed):
    """cheap smooth noise"""
    a=np.zeros(len(p)); r=np.random.default_rng(seed)
    for o in range(4): k=r.normal(size=(3,3))*s*(1.9**o); ph=r.uniform(0,6.28,3); a+=np.sin(p@k.T+ph).sum(1)/3/(1.7**o)
    return a/2
def Ry(a): c,s=math.cos(a),math.sin(a); return np.array([[c,0,s],[0,1,0],[-s,0,c]])
def Rx(a): c,s=math.cos(a),math.sin(a); return np.array([[1,0,0],[0,c,-s],[0,s,c]])
def Rz(a): c,s=math.cos(a),math.sin(a); return np.array([[c,-s,0],[s,c,0],[0,0,1]])
def normals(P,F,key=None):
    N=np.zeros_like(P); f=np.cross(P[F[:,1]]-P[F[:,0]],P[F[:,2]]-P[F[:,0]]); [np.add.at(N,F[:,i],f) for i in range(3)]
    if key is not None: S=np.zeros((key.max()+1,3)); np.add.at(S,key,N); N=S[key]
    return N/(np.linalg.norm(N,axis=1)[:,None]+1e-12)
def block(w,h,d,r=.02,n=(6,3,3),amp=.006,sc=9,seed=None,uv='tile',scale=1.0,row=None):
    """a box with round, uneven edges. uv 'tile': metres; row: one plank of the wood sheet along the longest side"""
    seed=int(rng.integers(1e6)) if seed is None else seed; H=np.array([w,h,d])/2; V=[];U=[];F=[];K=[]; off=np.random.default_rng(seed).uniform(0,1,2); ax=int(np.argmax(H))
    for a in range(3):
        for sg in(-1,1):
            b,c=(a+1)%3,(a+2)%3; nb,nc=n[b],n[c]
            tb=np.concatenate([[-1],np.linspace(-1+min(.9,2*r/H[b]/1.4),1-min(.9,2*r/H[b]/1.4),nb+1),[1]]); tc=np.concatenate([[-1],np.linspace(-1+min(.9,2*r/H[c]/1.4),1-min(.9,2*r/H[c]/1.4),nc+1),[1]]); B,C=np.meshgrid(tb,tc,indexing='ij'); P=np.zeros(B.shape+(3,)); P[...,a]=sg*H[a]; P[...,b]=B*H[b]; P[...,c]=C*H[c]; q=P.reshape(-1,3)
            i0=sum(len(v) for v in V); m,k=len(tb),len(tc); I=np.arange(m*k).reshape(m,k)+i0; f=np.concatenate([np.stack([I[:-1,:-1],I[1:,:-1],I[1:,1:]],-1).reshape(-1,3),np.stack([I[:-1,:-1],I[1:,1:],I[:-1,1:]],-1).reshape(-1,3)]); F.append(f if sg>0 else f[:,::-1])
            if row is not None:
                L=q[:,ax]/2.0+off[0]*3; oth=[x for x in range(3) if x not in(a,ax)]; T=(q[:,oth[0]]/H[oth[0]]*.5+.5) if a!=ax else (q[:,b]/H[b]*.5+.5); v0,v1=row; U.append(np.stack([L if a!=ax else q[:,c]/2+off[1],1-(v0+(v1-v0)*T)],1))
            else: U.append(np.stack([q[:,c if a==0 else b if a==2 else c],q[:,b if a==0 else c if a==2 else b]],1)[:,[0,1]]*scale+off*7)
            V.append(q)
    V=np.concatenate(V); U=np.concatenate(U); F=np.concatenate(F); core=np.clip(V,-(H-r),H-r); dv=V-core; l=np.linalg.norm(dv,axis=1); V=np.where(l[:,None]>1e-9,core+dv/np.maximum(l,1e-9)[:,None]*np.minimum(l,r)[:,None],V)
    k=np.round(V*2e4).astype(int); _,key=np.unique(k,axis=0,return_inverse=True); key=key.reshape(-1); N=normals(V,F,key); V=V+N*(ns(V,sc,seed)*amp)[:,None]; N=normals(V,F,key); return dict(P=V,N=N,U=U,F=F)
def put(kind,m,pos=(0,0,0),R=None,reg=0.,tint=1.):
    R=np.eye(3) if R is None else R; M[kind].append(dict(P=m['P']@R.T+np.array(pos),N=m['N']@R.T,U=m['U'],F=m['F'],reg=reg,tint=tint))
ROWS=[(.072,.203),(.217,.328),(.348,.483),(.497,.633),(.647,.788),(.802,.913)]
def beam(p0,p1,w,h,kind='wood',amp=.010,r=.022,twist=0.,row=None,reg=0.):
    """hewn wood from one point to another"""
    p0,p1=np.array(p0,float),np.array(p1,float); L=np.linalg.norm(p1-p0); x=(p1-p0)/L; up=np.array([0,1,0.]) if abs(x[1])<.9 else np.array([0,0,1.]); z=np.cross(x,up); z/=np.linalg.norm(z); y=np.cross(z,x); R=np.stack([x,y,z],1)@Rx(twist); m=block(L,h,w,r=r,n=(max(3,int(L/.22)),2,2),amp=amp,sc=5,row=row or ROWS[rng.integers(6)]); put(kind,m,(p0+p1)/2,R,reg)
def sheet(o,u,v,W,H,step,kind,scale,amp=.02,sc=2.2,hole=None,seed=3,flip=False):
    """a big uneven surface: o corner, u and v directions"""
    nu,nv=max(2,int(W/step)),max(2,int(H/step)); a,b=np.meshgrid(np.linspace(0,W,nu+1),np.linspace(0,H,nv+1),indexing='ij'); o,u,v=(np.array(q,float) for q in(o,u,v)); P=o+a[...,None]*u+b[...,None]*v; P=P.reshape(-1,3); I=np.arange((nu+1)*(nv+1)).reshape(nu+1,nv+1); F=np.concatenate([np.stack([I[:-1,:-1],I[1:,:-1],I[1:,1:]],-1).reshape(-1,3),np.stack([I[:-1,:-1],I[1:,1:],I[:-1,1:]],-1).reshape(-1,3)])
    if hole is not None: F=F[~np.stack([hole(P[F[:,i]]) for i in range(3)],1).any(1)]
    n=np.cross(u,v)*(1 if not flip else -1); 
    if flip: F=F[:,::-1]
    if abs(np.cross(u,v)[2])>.9 and H>HT+1.5: c=P[F].mean(1); F=F[c[:,1]<HT-.17+2.85*(1-np.abs(c[:,0]-(X0+X1)/2)/((X1-X0)/2+.85))+.02]
    e=np.minimum(np.minimum(a,W-a),np.minimum(b,H-b)).reshape(-1); P=P+n*(ns(P,sc,seed)*amp*np.clip(e/.15,0,1))[:,None]; U=np.stack([a.reshape(-1),b.reshape(-1)],1)*scale; put(kind,dict(P=P,N=normals(P,F),U=U,F=F))
# ---- walls. Inside plaster, outside slate
spring=D['h']-.72; a0,b0=D['x']-D['w']/2,D['x']+D['w']/2
def arch(x): # height of the door opening at x
    t=np.abs(x-D['x'])/(D['w']/2); return np.where(t<1,spring+.72*(1-np.clip(t,0,1)**2.6)**(1/2.2),-9)
hole=lambda c:(c[:,1]<arch(np.clip(c[:,0],a0+.03,b0-.03))+.03)&(c[:,0]>a0-.03)&(c[:,0]<b0+.03)
sheet((X0,0,0),(1,0,0),(0,1,0),X1-X0,HT+2.6,.13,'plaster',.45,.03,hole=hole)
sheet((X0-.4,-.7,-WALL),(1,0,0),(0,1,0),X1-X0+.8,HT+3.4,.16,'slate',.40,.03,hole=lambda c:hole(c),flip=True)
sheet((X0,0,Z1),(0,0,-1),(0,1,0),Z1,HT+.4,.24,'plaster',.45,.035,seed=5); sheet((X1,0,0),(0,0,1),(0,1,0),Z1,HT+.4,.2,'plaster',.45,.035,seed=6); sheet((X1,0,Z1),(-1,0,0),(0,1,0),X1-X0,HT+2.6,.3,'plaster',.45,.03,seed=8)
sheet((X0-.4,-.7,-WALL),(0,0,1),(0,1,0),Z1+.8,HT+.9,.3,'slate',.40,.03,seed=9); sheet((X1+.4,-.7,Z1+.4),(0,0,-1),(0,1,0),Z1+.9,HT+.9,.3,'slate',.40,.03,seed=10); sheet((X1+.4,-.7,Z1+.4),(-1,0,0),(0,1,0),X1-X0+.8,HT+3.4,.4,'slate',.40,.03,seed=11,flip=True)
sheet((X0,0,Z1),(1,0,0),(0,0,-1),X1-X0,Z1+WALL,.14,'floor',.385,.016,sc=3.2,seed=12)
# ---- stones round the door, one by one
def stone(w,h,d,pos,R=None,amp=.018,r=.035):
    m=block(w,h,d,r=r*rng.uniform(.6,1.5),n=(4,4,4),amp=amp*1.25,sc=8,scale=.55); H=np.array([w,h,d])/2; q=m['P']/H; k=rng.normal(size=(3,3))*.035; k[range(3),range(3)]=0
    P=m['P']+np.stack([(q*k[i]).sum(1)*H[i]*2 for i in range(3)],1)*np.array([1,.6,1])
    for _ in range(3): # a corner or an edge that broke off long ago
        n=np.sign(rng.normal(size=3))*rng.uniform(.5,1,3)*np.where(rng.random(3)<.35,0,1); 
        if np.abs(n).sum()<.6: continue
        n/=np.linalg.norm(n); t=(np.abs(n)*H).sum()*rng.uniform(.80,.95); e=(P@n)-t; P=P-np.maximum(e,0)[:,None]*n*.9
    m['P']=P; m['N']=normals(P,m['F'],np.unique(np.round(P*2e4).astype(int),axis=0,return_inverse=True)[1].reshape(-1)); put('stone',m,pos,R,reg=rng.integers(5)/5)
for sx,x in((-1,a0),(1,b0)):
    y=0
    while y<spring-.02: h=min(rng.uniform(.24,.40),max(.2,spring-y)); w=rng.uniform(.26,.46); stone(w,h-.012,WALL+.16,(x+sx*(w/2-.015),y+h/2,-WALL/2+.01),Ry(rng.normal()*.02)); y+=h
xs=np.linspace(D['x']-D['w']/2,D['x']+D['w']/2,400); pts=np.stack([xs,arch(xs)],1); pts[0,1]=pts[-1,1]=spring; seg=np.r_[0,np.cumsum(np.linalg.norm(np.diff(pts,axis=0),axis=1))]; n=13
for i in range(n):
    s=(i+.5)/n*seg[-1]; p=np.array([np.interp(s,seg,pts[:,0]),np.interp(s,seg,pts[:,1])]); q=np.array([np.interp(min(seg[-1],s+.08),seg,pts[:,0]),np.interp(min(seg[-1],s+.08),seg,pts[:,1])]); t=q-p; an=math.atan2(t[1],t[0]); hh=rng.uniform(.34,.44)+(.10 if i==n//2 else 0); nrm=np.array([-math.sin(an),math.cos(an)]); stone(seg[-1]/n-.010,hh,WALL+.18,(p[0]+nrm[0]*(hh/2-.02),p[1]+nrm[1]*(hh/2-.02),-WALL/2+.01),Rz(an))
stone(D['w']+.1,.20,WALL+.34,(D['x'],-.075,-WALL/2-.08),amp=.012); # threshold
for w,y,z,d in((3.4,-.42,-1.13,1.35),(2.75,-.60,-1.98,.75)): 
    k=3; [stone(w/k-.015,.5,d,(D['x']+(i-(k-1)/2)*w/k,y+.01*rng.normal(),z),Ry(rng.normal()*.015),amp=.014) for i in range(k)]
# ---- mortar behind the stones of the door, so that no light comes through the joints
def ribbon(pts,off0,off1,z0,z1,kind='plaster',scale=.45):
    pts=np.array(pts,float); t=np.gradient(pts,axis=0); t/=np.linalg.norm(t,axis=1)[:,None]+1e-9; n=np.stack([-t[:,1],t[:,0]],1); mid_=np.array([D['x'],1.2]); n*=np.sign(((pts-mid_)*n).sum(1))[:,None]; a=pts+n*off0; b=pts+n*off1; L=np.r_[0,np.cumsum(np.linalg.norm(np.diff(pts,axis=0),axis=1))]
    P=np.concatenate([np.column_stack([a,np.full(len(a),z0)]),np.column_stack([b,np.full(len(b),z1)])]); U=np.concatenate([np.column_stack([L,np.zeros(len(a))]),np.column_stack([L,np.full(len(b),abs(z1-z0)+abs(off1-off0))])])*scale; k=len(a); I=np.arange(2*k).reshape(2,k); F=np.concatenate([np.stack([I[0,:-1],I[0,1:],I[1,1:]],-1),np.stack([I[0,:-1],I[1,1:],I[1,:-1]],-1)]); put(kind,dict(P=P,N=normals(P,F),U=U,F=F))
ys=np.linspace(-.1,spring,24); xs_=np.linspace(a0,b0,60); way=np.concatenate([np.stack([np.full(24,a0),ys],1),np.stack([xs_,np.maximum(arch(np.clip(xs_,a0+1e-4,b0-1e-4)),spring)],1)[1:-1],np.stack([np.full(24,b0),ys[::-1]],1)])
ribbon(way,.055,.055,-WALL-.03,.045); ribbon(way,.05,.27,.045,.045); ribbon(way,.05,.27,-WALL-.035,-WALL-.035)
# ---- big stones on the corners of the house. They break the straight line
for cx,sx in((X0-.4,-1),(X1+.4,1)):
    y=-.62
    k=0
    while y<HT+.55: h=rng.uniform(.30,.46); lo=rng.uniform(.62,.86); sh=rng.uniform(.34,.46); w,d=(lo,sh) if k%2 else (sh,lo); stone(w,h-.012,d,(cx-sx*(w/2-.055),y+h/2,-WALL+d/2-.06),Ry(rng.normal()*.015),amp=.022); y+=h; k+=1
# ---- two heavy doors, open to the outside
for sd,hx_ in((-1,a0-.10),(1,b0+.10)):
    an=(math.pi/2+.62)*-sd; R_=Ry(an); W=D['w']/2; k=5
    for i in range(k):
        x0,x1=i*W/k,(i+1)*W/k; xm=(x0+x1)/2; top=float(arch(np.array([D['x']+sd*(W-xm)*.995]))[0])-.03; m=block(top,W/k-.008,.058,r=.008,n=(8,2,1),amp=.004,sc=6,row=ROWS[rng.integers(6)]); Q=R_@Rz(math.pi/2); put('wood',m,np.array([hx_,.03+top/2,-WALL-.10])+R_@np.array([-sd*xm,0,0]),Q)
    for y in(.42,1.35): m=block(W*.93,.07,.014,r=.004,n=(6,1,1),amp=.002,scale=.55); put('stone',m,np.array([hx_,y,-WALL-.10])+R_@np.array([-sd*W*.47,0,.036]),R_,reg=1.); m2=block(W*.93,.07,.014,r=.004,n=(6,1,1),amp=.002,scale=.55); put('stone',m2,np.array([hx_,y,-WALL-.10])+R_@np.array([-sd*W*.47,0,-.036]),R_,reg=1.)
    beam(np.array([hx_,.92,-WALL-.10])+R_@np.array([-sd*W*.05,-.38,.045]),np.array([hx_,.92,-WALL-.10])+R_@np.array([-sd*W*.92,.36,.045]),.05,.11,amp=.004,r=.01)
# ---- the frame of the house
for i,z in enumerate((1.05,2.95,4.85,6.7)): beam((X0-.05,HT-.24,z),(X1+.05,HT-.24+rng.normal()*.02,z),.24,.27,amp=.016)
beam((X0,HT-.05,.16),(X1,HT-.03,.16),.2,.2); 
for x in(X0+.12,X1-.12): beam((x,0,.13),(x,HT,.13),.2,.2)
mid=(X0+X1)/2; ridge=HT+2.55
for z in(.3,2.0,3.9,5.8): [beam((mid+s*((X1-X0)/2+.55),HT-.22,z),(mid,ridge,z),.14,.18) for s in(-1,1)]
beam((mid,ridge-.02,-.9),(mid,ridge-.02,Z1+.8),.18,.2)
for s in(-1,1): # planks of the roof, seen from below, and shingles of snow come later
    L=math.hypot((X1-X0)/2+.85,2.85); d=np.array([mid-(mid+s*((X1-X0)/2+.85)),2.85,0])/L; k=int(L/.30)
    for i in range(k): p=np.array([mid+s*((X1-X0)/2+.85),HT-.17,0])+d*(i+.5)*.30; m=block(Z1+1.7,.045,.29,r=.01,n=(10,1,1),amp=.006,row=ROWS[rng.integers(6)]); R=np.stack([[0,0,1.],np.cross([0,0,1.],-d*1.)*1.,-d],1); R[:,1]=np.cross(R[:,2],R[:,0]); put('wood',m,p+np.array([0,0,Z1/2-.05]),R)
# ---- winter: snow on the roof, thick and round at the edges, and blown against the walls
def blanket(P0,du,dv,nu,nv,thick,seed):
    a,b=np.meshgrid(np.linspace(0,1,nu),np.linspace(0,1,nv),indexing='ij'); P=np.array(P0,float)+a[...,None]*np.array(du,float)+b[...,None]*np.array(dv,float); n=np.cross(dv,du).astype(float); n/=np.linalg.norm(n); n*=np.sign(n[1]); P=P.reshape(-1,3); Lu,Lv=np.linalg.norm(du),np.linalg.norm(dv); e=np.minimum(a*Lu,np.minimum(b,1-b)*Lv).reshape(-1); t=thick*np.sqrt(np.clip(1-(1-np.clip(e/.22,0,1))**2,0,1))*(1+.35*ns(P,.9,seed)+.12*ns(P,3,seed+1)); P=P+n*t[:,None]; I=np.arange(nu*nv).reshape(nu,nv); F=np.concatenate([np.stack([I[:-1,:-1],I[1:,:-1],I[1:,1:]],-1).reshape(-1,3),np.stack([I[:-1,:-1],I[1:,1:],I[:-1,1:]],-1).reshape(-1,3)]); N=normals(P,F)
    if N[:,1].mean()<0: F=F[:,::-1]; N=-N
    put('snow',dict(P=P,N=N,U=P[:,[0,2]]*.4,F=F))
for s in(-1,1): w=(X1-X0)/2+.90; blanket((mid+s*w,HT-.20,-1.0),(-s*w,2.88,0),(0,0,Z1+1.9),30,48,.40,40+s)
def bank(p0,p1,out,h,seed):
    p0,p1,out=np.array(p0,float),np.array(p1,float),np.array(out,float); L=np.linalg.norm(p1-p0); nu=max(4,int(L/.16)); nv=12; a,b=np.meshgrid(np.linspace(0,1,nu),np.linspace(0,1,nv),indexing='ij'); P=(p0+a[...,None]*(p1-p0)+b[...,None]*out).reshape(-1,3); aa,bb=a.reshape(-1),b.reshape(-1); e=np.clip(np.minimum(aa,1-aa)*L/.7,0,1); y=h*(1+.5*ns(P,.8,seed))*(1-bb)**1.7*(.25+.75*np.sqrt(e))+.03*ns(P,3,seed+3)*(1-bb); P[:,1]+=y-.10*bb; I=np.arange(nu*nv).reshape(nu,nv); F=np.concatenate([np.stack([I[:-1,:-1],I[1:,:-1],I[1:,1:]],-1).reshape(-1,3),np.stack([I[:-1,:-1],I[1:,1:],I[:-1,1:]],-1).reshape(-1,3)]); N=normals(P,F)
    if N[:,1].mean()<0: F=F[:,::-1]; N=-N
    put('snow',dict(P=P,N=N,U=P[:,[0,2]]*.4,F=F))
for s in(-1,1): # icicles under the edge of the roof
    for z in np.arange(-.9,Z1+.8,.21): 
        if rng.random()<.45: continue
        l=rng.uniform(.10,.46)*(1.5 if rng.random()<.2 else 1); r0=.014+l*.035; t=np.linspace(0,6.283,7); x=mid+s*((X1-X0)/2+.86); y0=HT-.20; q=[]; lv=np.linspace(0,1,5)
        for v in lv: rr=r0*(1-v)**.8+.002; q.append(np.stack([x+np.cos(t)*rr,np.full(7,y0-v*l),z+np.sin(t)*rr],1))
        P=np.concatenate(q); I=np.arange(35).reshape(5,7); F=np.concatenate([np.stack([I[:-1,:-1],I[:-1,1:],I[1:,1:]],-1).reshape(-1,3),np.stack([I[:-1,:-1],I[1:,1:],I[1:,:-1]],-1).reshape(-1,3)]); put('snow',dict(P=P,N=normals(P,F),U=P[:,[0,1]],F=F))
gy=-.44; W_=-WALL-.04
bank((X0-.75,gy,W_),(a0-.30,gy,W_),(0,0,-1.5),.55,61); bank((b0+.42,gy,W_),(X1+.75,gy,W_),(0,0,-1.7),.78,62); bank((X0-.42,gy,-.8),(X0-.42,gy,Z1+.9),(-1.7,0,0),.9,63); bank((X1+.42,gy,-.8),(X1+.42,gy,Z1+.9),(1.5,0,0),.7,64); bank((X0-.75,gy,Z1+.42),(X1+.75,gy,Z1+.42),(0,0,1.6),.8,65)
# ---- the hearth, left of the door. It has burnt down to embers
hx,hz=-2.72,.52
for sx in(-1,1):
    y=0
    for h in(.26,.22,.25,.21): stone(.25+rng.uniform(-.02,.03),h-.01,.95,(hx+sx*.60,y+h/2,hz),amp=.02); y+=h
stone(1.62,.15,1.25,(hx,.03,hz+.12),amp=.014)
for i in range(4): stone(.33,.30,.22,(hx-.5+i*.335,.32+.0*i,.10),amp=.02); stone(.33,.32,.22,(hx-.5+i*.335,.66,.10),amp=.02)
for i in range(6): # the chimney above the roof
    y=4.15+i*.27; o=i%2
    for q in range(4): an=q*np.pi/2; d_=.34; stone(.50 if (q+o)%2 else .34,.262,.24,(hx+math.cos(an)*d_*(.72 if (q+o)%2 else .8),y,.45+math.sin(an)*d_*(.72 if (q+o)%2 else .8)),Ry(-an+np.pi/2),amp=.016)
stone(.96,.09,.96,(hx,5.72,.45),amp=.012)
beam((hx-.86,1.06,hz+.30),(hx+.86,1.07,hz+.30),.30,.20,amp=.014) # the beam above it
def hood():
    n=9; V=[];F=[];U=[]; lv=[(1.14,.80,.52),(1.7,.68,.45),(2.4,.52,.36),(3.6,.44,.30)]
    ys=np.linspace(1.14,3.6,22); w=np.interp(ys,[l[0] for l in lv],[l[1] for l in lv]); d=np.interp(ys,[l[0] for l in lv],[l[2] for l in lv]); prof=lambda W,Q:np.concatenate([np.stack([np.full(n,-W),np.linspace(0,2*Q,n)],1),np.stack([np.linspace(-W,W,16),np.full(16,2*Q)],1)[1:-1],np.stack([np.full(n,W),np.linspace(2*Q,0,n)],1)])
    for y,W,Q in zip(ys,w,d): q=prof(W,Q); V.append(np.stack([hx+q[:,0],np.full(len(q),y),q[:,1]],1)); U.append(np.stack([np.r_[0,np.cumsum(np.linalg.norm(np.diff(q,axis=0),axis=1))]*.45,np.full(len(q),y*.45)],1))
    m=len(V[0]); V=np.concatenate(V); U=np.concatenate(U); I=np.arange(len(V)).reshape(-1,m); F=np.concatenate([np.stack([I[:-1,:-1],I[1:,1:],I[1:,:-1]],-1).reshape(-1,3),np.stack([I[:-1,:-1],I[:-1,1:],I[1:,1:]],-1).reshape(-1,3)]); f=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]); c=V[F].mean(1)-np.array([hx,0,0.2]); 
    if (f*c)[:,[0,2]].sum()<0: F=F[:,::-1]
    N=normals(V,F); V=V+N*(ns(V,3,21)*.02)[:,None]; put('plaster',dict(P=V,N=normals(V,F),U=U,F=F))
hood()
# ---- the table and what stands on it
T=dict(x=1.34,z=2.2,y=.74)
for i in range(3): beam((T['x']-.80+rng.normal()*.012,T['y']-.030,T['z']+(i-1)*.275),(T['x']+.80+rng.normal()*.012,T['y']-.030,T['z']+(i-1)*.275),.268,.056,amp=.004,r=.012)
for x in(-.66,.66):
    for z in(-.30,.30): beam((T['x']+x,0,T['z']+z*1.05),(T['x']+x*.97,T['y']-.06,T['z']+z*.92),.085,.085,amp=.006,r=.014)
    beam((T['x']+x,.60,T['z']-.36),(T['x']+x,.60,T['z']+.36),.05,.08,amp=.005,r=.01)
beam((T['x']-.66,.22,T['z']),(T['x']+.66,.22,T['z']),.05,.08,amp=.005,r=.01)
# hooks and rail for the coats, shelf over the hearth side, firewood
beam((1.18,1.86,.075),(2.92,1.87,.075),.05,.12,amp=.004,r=.010)
for x in(1.45,1.95,2.5): beam((x,1.85,.09),(x,1.89,.21),.028,.03,amp=.002,r=.008)
def log(p,a,L,r):
    k=14; t=np.linspace(0,2*np.pi,k+1); zz=np.linspace(-L/2,L/2,7); V=[];U=[];F=[]; sd=int(rng.integers(1e6)); row=ROWS[rng.integers(6)]
    for z in zz: rr=r*(1+.12*np.sin(t*3+sd)+.06*np.sin(t*7+z*9)); V.append(np.stack([np.full(k+1,z),np.cos(t)*rr,np.sin(t)*rr],1)); U.append(np.stack([np.full(k+1,z/2+sd%7),1-(row[0]+(row[1]-row[0])*np.abs(((t/np.pi)%2)-1))],1))
    I=np.arange(7*(k+1)).reshape(7,-1); F=[np.stack([I[:-1,:-1],I[1:,:-1],I[1:,1:]],-1).reshape(-1,3),np.stack([I[:-1,:-1],I[1:,1:],I[:-1,1:]],-1).reshape(-1,3)]; V=np.concatenate(V);U=np.concatenate(U); b=len(V)
    for e,sg in((0,-1),(6,1)): ring=V[I[e]]; c=ring[:-1].mean(0); i0=len(V); V=np.concatenate([V,[c],ring]); U=np.concatenate([U,[[.5,1-.27]],np.stack([.5+(ring[:,1])/2,1-.27+ring[:,2]*.4],1)]); f=np.stack([np.full(k,i0),np.arange(k)+i0+1,np.arange(k)+i0+2],1); F.append(f if sg>0 else f[:,::-1])
    F=np.concatenate(F); n=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]); 
    if (n[:20]*(V[F[:20]].mean(1)*[0,1,1])).sum()<0: F=F[:,::-1]
    put('wood',dict(P=V,N=normals(V,F),U=U,F=F),p,a,reg=.4)
for i,(x,y) in enumerate(((-3.30,.09),(-3.13,.08),(-3.24,.22),(-3.08,.21),(-3.18,.33),(-3.33,.31))): log((x,y,2.05+rng.normal()*.03),Ry(np.pi/2+rng.normal()*.06),.46,.068+rng.uniform(-.01,.015))
def post(x,z,h,lean): beam((x,gy-.4,z),(x+lean[0]*h,gy+h,z+lean[1]*h),.13,.13,amp=.014,r=.03); t=np.array([x+lean[0]*h,gy+h,z+lean[1]*h]); bl=block(.19,.09,.19,r=.045,n=(4,4,4),amp=.012); put('snow',bl,t+np.array([0,.035,0]))
F_=[(-3.9,-5.2),(-4.3,-7.3),(-4.6,-9.6),(-5.2,-11.8),(-5.9,-14.1),(-6.2,-16.6),(-6.9,-19.0)]; top_=[]
for i,(x,z) in enumerate(F_): h=rng.uniform(.75,1.05)*(.6 if i==3 else 1); l=rng.normal(size=2)*.10; post(x,z,h,l); top_.append((x+l[0]*h*.8,gy+h*.8,z+l[1]*h*.8,h))
for i in range(len(F_)-1):
    if i in(2,): p,q=top_[i],top_[i+1]; beam(p[:3],(q[0]-.2,gy+.02,q[2]+.5),.05,.10,amp=.008,r=.015); continue
    p,q=top_[i],top_[i+1]; beam(p[:3],q[:3],.05,.10,amp=.008,r=.015); beam((p[0],p[1]-.36,p[2]),(q[0],q[1]-.36,q[2]),.05,.10,amp=.008,r=.015)
log((3.9,gy+.20,-3.1),Rz(np.pi/2),.55,.24)
for i in range(3):
    for j in range(7-i): log((3.35+j*.21+i*.105+rng.normal()*.01,gy+.10+i*.175,-1.02+rng.normal()*.03),Ry(np.pi/2+rng.normal()*.04),.62,.095+rng.uniform(-.012,.012))
put('snow',block(1.7,.12,.6,r=.06,n=(10,3,5),amp=.03,sc=4),(3.98,gy+.60,-1.02))
for p,a,l in(((hx-.05,.18,hz+.02),Ry(.35)@Rz(.06),.62),((hx+.07,.19,hz+.10),Ry(-.5)@Rz(-.05),.55),((hx,.27,hz+.05),Ry(.1)@Rz(.12),.5)): log(p,a,l,.055)
# ---- scans
def scan(name,tris,size,pos,s=1.,R=None,drop=None,reg=0.,tint=1.,parts=None,src=None):
    import re
    bpy.ops.wm.read_factory_settings(use_empty=True)
    if src: bpy.ops.wm.open_mainfile(filepath=src)
    else: bpy.ops.import_scene.gltf(filepath=f'{PH}{name}/{name}.gltf')
    obs=[o for o in bpy.context.scene.objects if o.type=='MESH' and (not parts or re.search(parts,o.name))]; res=[]; tot=sum(len(p.vertices)-2 for o in obs for p in o.data.polygons)
    for o in obs:
        img=nim=None
        for m in o.data.materials:
            if not m or not m.node_tree: continue
            for x in m.node_tree.nodes:
                if x.type=='TEX_IMAGE' and x.image:
                    k=x.image.name.lower()+(bpy.path.abspath(x.image.filepath) or '').lower()
                    if re.search('nor|normal',k): nim=x.image
                    elif re.search('arm|rough|metal|spec',k): pass
                    elif img is None or 'diff' in k: img=x.image
        n0=sum(len(p.vertices)-2 for p in o.data.polygons); bpy.context.view_layer.objects.active=o; o.select_set(True); bpy.ops.object.transform_apply(location=True,rotation=True,scale=True) if not src else None
        want=max(60,int(tris*n0/tot)); 
        if n0>want: d=o.modifiers.new('d','DECIMATE'); d.ratio=want/n0; d.use_collapse_triangulate=True; bpy.ops.object.modifier_apply(modifier='d')
        o.modifiers.new('t','TRIANGULATE'); bpy.ops.object.modifier_apply(modifier='t'); me=o.data; nv=len(me.vertices); co=np.empty(nv*3,np.float32); me.vertices.foreach_get('co',co); co=co.reshape(-1,3); nl=len(me.loops); li=np.empty(nl,np.int32); me.loops.foreach_get('vertex_index',li); uv=np.empty(nl*2,np.float32); me.uv_layers.active.data.foreach_get('uv',uv); uv=uv.reshape(-1,2); no=np.empty(nl*3,np.float32); me.loops.foreach_get('normal',no) if hasattr(me.loops[0],'normal') else None; no=no.reshape(-1,3)
        key=np.concatenate([li[:,None],np.round(uv*4096).astype(np.int32),np.round(no*24).astype(np.int32)],1); _,ix,inv=np.unique(key,axis=0,return_index=True,return_inverse=True); inv=inv.reshape(-1); y=lambda a:np.stack([a[:,0],a[:,2],-a[:,1]],1)
        def px(i):
            f=bpy.path.abspath(i.filepath)
            if f and os.path.exists(f): return Image.open(f).convert('RGB').copy()
            a=np.empty(i.size[0]*i.size[1]*4,np.float32); i.pixels.foreach_get(a); return Image.fromarray((np.clip(a.reshape(i.size[1],i.size[0],4)[::-1,:,:3],0,1)*255).astype(np.uint8))
        res.append(dict(P=y(co)[li[ix]].astype(float),N=y(no)[ix].astype(float),U=uv[ix].astype(float),F=inv.reshape(-1,3),d=px(img),n=px(nim) if nim else None))
    A=dict(size=size,name=name,reg=reg,tint=tint,parts=res); return A
def place(A,pos,s=1.,R=None,tint=None,f=None):
    R=np.eye(3) if R is None else R; s=np.array([s]*3 if np.isscalar(s) else s,float)
    for q in A['parts']:
        P=q['P'].copy()
        if f: P=f(P)
        N=q['N']/s; N/=np.linalg.norm(N,axis=1)[:,None]+1e-9; M['props'].append(dict(P=(P*s)@R.T+np.array(pos),N=N@R.T,U=q['U'],F=q['F'],reg=A['reg'],src=(A['name'],id(q)),q=q,size=A['size'],tint=tint or A['tint']))
ty=T['y']+.002
A=scan('wooden_stool_02',1300,320,0); place(A,(1.94,0,3.0),(2.0,2.42,2.1),Ry(.62+np.pi/2*0)); place(scan('wooden_stool_01',1500,320,0),(1.42,0,1.36),.98,Ry(.4))
B=scan('wooden_bowl_02',900,256,0); place(B,(1.60,ty,2.42),1.45,Ry(.3)); place(B,(1.40,ty,1.94),1.25,Ry(2.1)); S=scan('wooden_spoon',420,128,0); place(S,(1.80,ty+.014,2.30),.8,Ry(.8)); place(S,(1.22,ty+.014,1.90),.7,Ry(-2.0))
place(scan('wooden_cutting_board',300,256,0),(1.86,ty,1.98),.8,Ry(.35)); L=scan('hamburger_buns',1500,256,0); L['parts']=L['parts'][:1]; c0=(L['parts'][0]['P'].max(0)+L['parts'][0]['P'].min(0))/2; y0=L['parts'][0]['P'][:,1].min(); L['parts'][0]['P']-=[c0[0],y0,c0[2]]; ex=np.ptp(L['parts'][0]['P'],axis=0); place(L,(1.86,ty+.030,1.98),(.30/max(ex[0],ex[2]),.13/ex[1],.19/min(ex[0],ex[2])),Ry(.5),tint=.62)
place(scan('wooden_candlestick',1100,192,0),(1.02,ty,2.40),1.0); place(scan('brass_pot_01',900,192,0),(hx+.52,1.165,hz+.28),.62,Ry(.5)); 
K=scan('wicker_basket_01',2600,320,0); place(K,(.98,0.0,.42),(1.15,1.7,1.15),Ry(.12)); O=scan('yellow_onion',320,128,0); Q=scan('sweet_potato',260,128,0)
for i in range(9): a=rng.uniform(0,6.28); r=rng.uniform(0,.13); place(O if i%3 else Q,(.98+r*math.cos(a)*1.2,.10+.05*rng.uniform(),.42+r*math.sin(a)),1.15,Ry(a)@Rx(rng.uniform(-1,1)))
for i in range(5): place(O,(2.95+.05*rng.normal(),HT-.62-.085*i,1.07+.04*rng.normal()),1.1,Ry(i*2.)@Rx(rng.uniform(-.5,.5)))
place(scan('wicker_basket_02',2200,320,0),(-3.12,.02,2.75),1.7,Ry(1.0)); place(scan('wine_barrel_01',1700,384,0),(3.72,0,.62),.92,Ry(.6)); place(scan('wooden_bucket_02',1300,256,0),(-1.62+.0,0,.44),.62,Ry(1.2))
place(scan('wooden_crate_01',1500,384,0),(3.35,0,2.0),1.0,Ry(-1.45)); place(scan('carved_wooden_elephant',900,192,0),(1.10,ty,2.03),1.0,Ry(2.4)); place(scan('spinning_wheel_01',5200,384,0),(3.2,0,4.4),1.05,Ry(-.9))
place(scan('wooden_broom',1300,192,0),(-1.93,.12,.17),1.0,Ry(.05)@Rx(-.10)); AX=scan('wooden_axe_02',500,192,0); place(AX,(-2.98,.47,2.42),1.0,Rx(-.32)@Ry(1.2)); place(AX,(3.95,gy+.62,-3.08),1.0,Rz(.5)@Rx(-.2)@Ry(.4))
G=scan('painted_wooden_shelves',420,320,0); place(G,(-3.46,1.35,3.0),(1.0,.72,.9),Ry(np.pi/2)); place(B,(-3.29,1.47,2.87),1.1,Ry(1.)); place(B,(-3.29,1.78,3.1),1.2,Ry(2.))
C_=scan('coat',3600,448,0,parts='robe',src='/home/claude/look/mh/coat.blend',reg=.2); top=1.53
def hang(sq): # cloth without shoulders in it: it falls together and gets folds
    def f(P):
        P=P.copy(); t=np.clip((top-P[:,1])/1.4,0,1); w=.50+.30*t; a=np.arctan2(P[:,0],P[:,2]); fold=.030*np.sin(a*5+sq+P[:,1]*1.6)*np.clip(t*3,0,1)+.016*np.sin(a*9-sq*2+P[:,1]*2.6)*np.clip(t*4,0,1); r=np.hypot(P[:,0],P[:,2])+1e-6; x=P[:,0]*w; z=P[:,2]*(.50+.16*t); P[:,0]=x+P[:,0]/r*fold*1.2+.02*np.sin(P[:,1]*3+sq); P[:,2]=z+P[:,2]/r*fold; P[:,1]=P[:,1]-.16*np.clip(np.abs(x)/.24,0,1)**1.4*np.clip(1-t*1.2,0,1); return P
    return f
place(C_,(1.95,.31,.19),(1.0,1.0,.9),None,tint=(.95,.86,.74),f=hang(1.)); place(C_,(2.55,.27+.62,.17),(.66,.62,.72),None,tint=(1.7,.50,.36),f=hang(4.))
BT=scan('boots_you',1700,256,0,parts='viking_boots',src='/home/claude/look/mh/coat.blend',reg=.2); BN=scan('boots_neri',900,192,0,parts='medieval_boots',src='/home/claude/look/mh/coat.blend',reg=.2)
def pair(k):
    def f(P): P=P.copy(); P[:,0]*=1; P[:,0]-=np.sign(P[:,0])*k; return P
    return f
place(BT,(2.02,.0,.30),(1,.86,1),Ry(.15),f=pair(.045)); place(BN,(2.62,.0,.28),(.62,.62,.62),Ry(-.25),f=pair(.03))
# ---- one sheet for all the small things
def atlas(S):
    uq={}
    for m in M['props']: uq.setdefault(m['src'],m)
    C=Image.new('RGB',(S,S),(40,30,22)); N=Image.new('RGB',(S,S),(128,128,255)); G_=np.zeros((S//32,S//32),bool); at={}
    for k,m in sorted(uq.items(),key=lambda a:-a[1]['size']):
        s=m['size']; c=-(-s//32); spot=next(((i,j) for j in range(S//32-c+1) for i in range(S//32-c+1) if not G_[j:j+c,i:i+c].any()),None); assert spot,('full',k)
        G_[spot[1]:spot[1]+c,spot[0]:spot[0]+c]=True; x,y=spot[0]*32,spot[1]*32; u=m['U']-np.floor(m['U'].min(0)+1e-4); lo,hi=u.min(0),u.max(0); sp=(hi-lo).max()*1.004+1e-6; pad=3
        for img,T_ in((m['q']['d'],C),(m['q']['n'],N)):
            if img is None: continue
            w,h=img.size; box=[lo[0]*w,(1-lo[1]-sp)*h,(lo[0]+sp)*w,(1-lo[1])*h]; q=pad*sp/(s-2*pad); box=[box[0]-q*w,box[1]-q*h,box[2]+q*w,box[3]+q*h]; big=Image.new('RGB',(w*3,h*3)); [big.paste(img,(i*w,j*h)) for i in range(3) for j in range(3)]; box=[box[0]+w,box[1]+h,box[2]+w,box[3]+h]; T_.paste(big.resize((s,s),Image.LANCZOS,box=tuple(np.clip(box,0,3*w))),(x,y))
        at[k]=(x,y,s,lo,sp)
    for m in M['props']: x,y,s,lo,sp=at[m['src']]; u=m['U']-np.floor(m['U'].min(0)+1e-4); e=s-6; m['U']=np.stack([(x+3+(u[:,0]-lo[0])/sp*e)/S,(y+3+(1-(u[:,1]-lo[1])/sp)*e)/S],1)
    print('sheet used',G_.mean().round(2),len(uq)); return C,N
C,N=atlas(2048)
# ---- merge, corners, file
def merge(L):
    o=0;F=[]
    for a in L: F.append(a['F']+o); o+=len(a['P'])
    c=lambda k:np.concatenate([a[k] for a in L]); t=np.concatenate([np.tile(np.array(a['tint'] if not np.isscalar(a['tint']) else [a['tint']]*3,float),(len(a['P']),1)) for a in L]); return dict(P=c('P'),N=c('N'),U=c('U'),F=np.concatenate(F),R=np.concatenate([np.full(len(a['P']),a['reg']) for a in L]),T=t)
A={k:merge(v) for k,v in M.items() if v}; allP=np.concatenate([a['P'] for a in A.values()]); o=0; allF=[]
for a in A.values(): allF.append(a['F']+o); o+=len(a['P'])
allF=np.concatenate(allF); print('all',len(allF),'tris',{k:len(a['F']) for k,a in A.items()}); RT=RayMeshIntersector(trimesh.Trimesh(allP,allF,process=False)); Dd=rng.normal(size=(56,3)); Dd/=np.linalg.norm(Dd,axis=1)[:,None]
for k,a in A.items():
    P,NN=a['P'],a['N']; occ=np.zeros(len(P)); reach=.55 if k!='props' else .3
    for d in Dd:
        q=np.tile(d,(len(P),1)); s=np.sign((q*NN).sum(1)); s[s==0]=1; q=q*s[:,None]; w=(q*NN).sum(1); l=np.full(len(P),9.); loc,ir,_=RT.intersects_location(P+NN*.006,q,multiple_hits=False); l[ir]=np.linalg.norm(loc-(P+NN*.006)[ir],axis=1); occ+=w*np.clip(1-l/reach,0,1)**.7*2
    a['ao']=np.clip(1-occ/len(Dd),0,1); E=np.concatenate([a['F'][:,[0,1]],a['F'][:,[1,2]],a['F'][:,[2,0]]]); e=P[E[:,1]]-P[E[:,0]]; L_=np.linalg.norm(e,axis=1)+1e-9; c=np.zeros(len(P)); n_=np.zeros(len(P)); np.add.at(c,E[:,0],-(e*NN[E[:,0]]).sum(1)/L_); np.add.at(c,E[:,1],(e*NN[E[:,1]]).sum(1)/L_); np.add.at(n_,E[:,0],1); np.add.at(n_,E[:,1],1); a['sh']=np.clip(.5+c/(n_+1e-9)*1.6,0,1); print(k,'ao',a['ao'].mean().round(2),flush=True)
buf=bytearray(); J=dict(asset=dict(version='2.0',generator='room.py'),scene=0,extensionsUsed=['EXT_texture_webp'],nodes=[],meshes=[],accessors=[],bufferViews=[],materials=[],textures=[],images=[],samplers=[{}],scenes=[dict(nodes=[])])
def view(b,t=None):
    while len(buf)%4: buf.append(0)
    v=dict(buffer=0,byteOffset=len(buf),byteLength=len(b)); 
    if t: v['target']=t
    J['bufferViews'].append(v); buf.extend(b); return len(J['bufferViews'])-1
def acc(a,ty_,ct,norm=False,t=34962,mm=False):
    x=dict(bufferView=view(a.tobytes(),t),componentType=ct,count=len(a),type=ty_)
    if norm: x['normalized']=True
    if mm: x['min']=a.min(0).tolist(); x['max']=a.max(0).tolist()
    J['accessors'].append(x); return len(J['accessors'])-1
def image(im,q): b=io.BytesIO(); im.save(b,'WEBP',quality=q,method=6); J['images'].append(dict(bufferView=view(b.getvalue()),mimeType='image/webp')); J['textures'].append(dict(sampler=0,extensions=dict(EXT_texture_webp=dict(source=len(J['images'])-1)))); return len(J['textures'])-1
tc,tn=image(C,86),image(N,84)
for k,a in A.items():
    J['materials'].append(dict(name=k,**({'pbrMetallicRoughness':dict(baseColorTexture=dict(index=tc),metallicFactor=0,roughnessFactor=.8),'normalTexture':dict(index=tn)} if k=='props' else {}))); n8=np.zeros((len(a['P']),4),np.int8); n8[:,:3]=np.clip(np.round(a['N']*127),-127,127); cav=np.stack([a['ao']*255,a['sh']*255,a['R']*255,np.full(len(a['P']),255)],1).astype(np.uint8)
    at=dict(POSITION=acc(a['P'].astype(np.float32),'VEC3',5126,mm=True),NORMAL=acc(n8,'VEC4',5120,True) if 0 else acc(a['N'].astype(np.float32),'VEC3',5126),TEXCOORD_0=acc(a['U'].astype(np.float32),'VEC2',5126),_CAV=acc(cav,'VEC4',5121,True))
    if k=='props': at['COLOR_0']=acc(np.concatenate([np.clip(a['T']/2*255,0,255),np.full((len(a['P']),1),255)],1).astype(np.uint8),'VEC4',5121,True)
    big=len(a['P'])>65535; J['meshes'].append(dict(name=k,primitives=[dict(attributes=at,indices=acc(a['F'].astype(np.uint32 if big else np.uint16).ravel(),'SCALAR',5125 if big else 5123,t=34963),material=len(J['materials'])-1)])); J['nodes'].append(dict(name=k,mesh=len(J['meshes'])-1)); J['scenes'][0]['nodes'].append(len(J['nodes'])-1)
while len(buf)%4: buf.append(0)
J['buffers']=[dict(byteLength=len(buf))]; j=json.dumps(J,separators=(',',':')).encode(); j+=b' '*(-len(j)%4); open(OUT,'wb').write(b'glTF'+struct.pack('<II',2,28+len(j)+len(buf))+struct.pack('<II',len(j),0x4E4F534A)+j+struct.pack('<II',len(buf),0x004E4942)+bytes(buf)); C.resize((1024,1024)).save('/tmp/sheet.jpg'); print(OUT,round(os.path.getsize(OUT)/1e6,2),'MB')
