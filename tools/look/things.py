# what stands and lies on the way up: a cart that never got home, a sunken fence, stumps with an axe, ribs and back plates of something that lies under the snow. -> public/m/things.glb
src=open('/home/claude/look/room.py').read(); pre=src[:src.index('# ---- walls. Inside plaster')]; exec(pre.replace('n=(max(3,int(L/.22)),2,2)','n=(max(1,int(L/.6)),1,1)'))
i=src.index('def scan('); exec(src[i:src.index("ty=T['y']+.002")]); i=src.index('def atlas(S)'); exec(src[i:src.index('C,N=atlas(2048)')]); i=src.index('def merge(L)'); exec(src[i:src.index('A={k:merge')])
OUT='/home/claude/dragon/public/m/things.glb'; rng=np.random.default_rng(11); T_={}; H_={}
def begin(): 
    for k in list(M): del M[k]
    M.update({k:[] for k in('wood','props','bone','plate')})
def end(name): T_[name]={k:list(v) for k,v in M.items() if v}
def ring(c,r,w,t,n=26,ax='z',reg=0.): # an iron tyre and a wooden rim, piece by piece
    for i in range(n//2):
        a=i/(n//2)*2*np.pi; b=(i+1)/(n//2)*2*np.pi; m=(a+b)/2; p=lambda q,rr:np.array([c[0]+np.cos(q)*rr,c[1]+np.sin(q)*rr,c[2]]); beam(p(a+.012,r),p(b-.012,r),w,t,amp=.006,r=.014,reg=reg)
# ---- the cart: one wheel off, one shaft in the snow, a load that nobody fetched
begin(); L,W=2.5,1.25; y=.78
for i in range(6): z=-W/2+(i+.5)*W/6; beam((-L/2+rng.uniform(-.05,.05),y,z),(L/2+rng.uniform(-.06,.06),y+rng.uniform(-.01,.01),z),W/6-.018,.045,amp=.008)
for x in(-.95,0,.95): beam((x,y-.07,-W/2-.06),(x,y-.07,W/2+.06),.10,.09)
for s in(-1,1):
    beam((-L/2,y+.03,s*(W/2+.03)),(L/2,y+.03,s*(W/2+.03)),.06,.10); beam((-L/2+.05,y+.44,s*(W/2+.10)),(L/2-.04,y+.42,s*(W/2+.10)),.055,.085)
    for x in(-1.1,-.55,0,.55,1.1):
        if s>0 and x==.55: beam((x,y,W/2+.05),(x+.12,y+.30,W/2+.18),.05,.05); continue
        beam((x,y,s*(W/2+.03)),(x,y+.50,s*(W/2+.12)),.05,.05)
    beam((L/2-.3,y-.05,s*.33),(L/2+1.75,y-.42,s*.30),.085,.085,r=.03)
beam((-.15,.52,-W/2-.34),(-.15,.60,W/2+.30),.12,.12,r=.03)
def wheel(c,R,tilt=None):
    n0={k:len(v) for k,v in M.items()}; ring((0,0,0),R,.075,.085,28); 
    for i in range(10): a=i/10*2*np.pi+.1; beam((np.cos(a)*.09,np.sin(a)*.09,0),(np.cos(a)*(R-.03),np.sin(a)*(R-.03),0),.05,.055,r=.016)
    beam((0,0,-.13),(0,0,.13),.19,.19,r=.05); Q=np.eye(3) if tilt is None else tilt
    for k in M:
        for m in M[k][n0[k]:]: m['P']=m['P']@Q.T+np.array(c); m['N']=m['N']@Q.T
wheel((-.15,.56,-W/2-.24),.56); wheel((-1.9,.10,W/2+.55),.56,Rx(np.pi/2-.24)@Rz(.4))
for m in M['wood'][:-0 or None]: pass
place(scan('wine_barrel_01',1100,256,0),(-.72,y+.03,.08),.86,Rz(.05)@Ry(.8)); K_=scan('wooden_bucket_01',900,160,0); place(K_,(.15,y+.03,-.28),.72,Ry(1.)); 
def log2(p,a,L,r):
    n0=len(M['wood']); 
    beam((-L/2,0,0),(L/2,0,0),r*1.9,r*1.9,r=r*.8,amp=.012); 
    for m in M['wood'][n0:]: m['P']=m['P']@a.T+np.array(p); m['N']=m['N']@a.T
for i,(z,h) in enumerate(((-.42,0),(-.22,0),(-.02,0),(.18,0),(.40,0),(-.32,.17),(-.12,.17),(.09,.17),(.29,.17))): log2((.72+rng.uniform(-.04,.04),y+.12+h,z),Ry(rng.normal()*.05),.95,.09)
end('cart')
# ---- a small fire: logs that lean on each other, some of them black already
begin()
for i in range(7):
    a=i/7*2*np.pi+rng.normal()*.12; R0=.40+rng.uniform(0,.12); r=.045+rng.uniform(0,.018); n0=len(M['wood']); beam((np.cos(a)*R0,.03,np.sin(a)*R0),(np.cos(a+2.9)*.07,.33+rng.uniform(0,.1),np.sin(a+2.9)*.07),r*1.9,r*1.9,r=r*.8,amp=.014,reg=.2 if i%3 else 0.)
for i in range(4): a=i*1.7+.5; beam((np.cos(a)*.1,.03,np.sin(a)*.1),(np.cos(a+.4)*(.62+.1*i),.04,np.sin(a+.4)*(.62+.1*i)),.09,.085,r=.03,amp=.012,reg=.2 if i<3 else 0.)
end('camp')
# ---- a log to sit on
begin(); beam((-.75,.19,0),(.78,.19,.03),.36,.36,r=.15,amp=.02); beam((-.78,.19,0),(.81,.19,.03),.30,.30,r=.14,amp=.02,twist=.4); end('seat')
# ---- the fence, in three states
for n in range(3):
    begin(); top=[]
    for i in range(3): x=i*2.35-2.35; h=(1.05,.95,1.1)[i]*(1,.8,.62)[n]; l=rng.normal(size=2)*(.08,.16,.26)[n]; beam((x,-.6,0),(x+l[0],h,l[1]),.135,.135,amp=.014,r=.03); top.append((x+l[0]*.85,h*.85,l[1]*.85+.09))
    for i in range(2):
        p,q=np.array(top[i]),np.array(top[i+1])
        if not(n==2 and i==1): beam(p-[.18,0,0],q+[.15,0,0],.05,.11,amp=.008,r=.015)
        else: beam(p,(q[0]-.4,.02,q[2]+.55),.05,.11,amp=.008,r=.015)
        if n==0 or(n==1 and i==0): beam(p-[.1,.40,0],q+[.2,-.38,0],.05,.11,amp=.008,r=.015)
        elif n==1: beam((p[0],p[1]-.42,p[2]),(p[0]+1.4,-.05,p[2]+.3),.05,.11,amp=.008,r=.015)
    end(f'fence{n}')
# ---- stumps, and the axe that is still in one of them
AX=scan('wooden_axe_02',420,128,0)
for n,s in((0,'tree_stump_01'),(1,'tree_stump_02')):
    begin(); S=scan(s,1500,448,0); q=np.concatenate([p['P'] for p in S['parts']]); c=(q.max(0)+q.min(0))/2; k=1.5/max(np.ptp(q[:,0]),np.ptp(q[:,2])); print(s,np.ptp(q,axis=0).round(2)); place(S,(-c[0]*k,-q[:,1].min()*k-.06,-c[2]*k),k)
    if n==0: h=np.ptp(q[:,1])*k-.06; a=np.concatenate([p['P'] for p in AX['parts']]); print('axe',a.min(0).round(2),a.max(0).round(2)); place(AX,(.05,h+.36,.0),1.05,Rz(.62)@Rx(0)@Ry(.2)) 
    end(f'stump{n}')
# ---- ribs: long bent bones, thick at the root, cracked and worn at the end
def bone(K,rad,name,seg=30,n=10,flat=.62):
    begin(); K=np.array(K,float); t=np.linspace(0,1,seg+1)*(len(K)-1.001)
    def cr(t): i=int(t); f_=t-i; p0,p1,p2,p3=K[max(0,i-1)],K[i],K[min(len(K)-1,i+1)],K[min(len(K)-1,i+2)]; return .5*((2*p1)+(-p0+p2)*f_+(2*p0-5*p1+4*p2-p3)*f_**2+(-p0+3*p1-3*p2+p3)*f_**3)
    c=np.array([cr(x) for x in t]); d=np.gradient(c,axis=0); d/=np.linalg.norm(d,axis=1)[:,None]; s=np.cross(d,[0,0,1.]); s/=np.linalg.norm(s,axis=1)[:,None]+1e-9; b=np.cross(s,d); P=[];U=[]; sd=int(rng.integers(1e6)); Lc=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(c,axis=0),axis=1))])
    for i in range(seg+1):
        k=i/seg; r=rad*(1.25-.95*k**1.3)*(1+.05*np.sin(k*23))*(1 if i<seg else .35)
        for j in range(n+1): a=j/n*2*np.pi; groove=1-.20*np.exp(-((np.cos(a)-.95)/.12)**2)*(k<.85); P.append(c[i]+(s[i]*np.cos(a)*r*groove+b[i]*np.sin(a)*r*flat)); U.append([j/n*1.2,Lc[i]*.35])
    P=np.array(P); I=np.arange((seg+1)*(n+1)).reshape(seg+1,n+1); F=np.concatenate([np.stack([I[:-1,:-1],I[1:,1:],I[1:,:-1]],-1).reshape(-1,3),np.stack([I[:-1,:-1],I[:-1,1:],I[1:,1:]],-1).reshape(-1,3)]); cp=len(P); P=np.concatenate([P,c[-1:]+d[-1:]*rad*.12]); U.append([.5,Lc[-1]*.35]); F=np.concatenate([F,[[I[-1,j],cp,I[-1,j+1]] for j in range(n)]])
    key=np.unique(np.round(P*2e3).astype(int),axis=0,return_inverse=True)[1].reshape(-1); N=normals(P,F,key); q0=P[F[5]]; 
    if np.dot(np.cross(q0[1]-q0[0],q0[2]-q0[0]),q0.mean(0)-c[0])<0: F=F[:,::-1]; N=normals(P,F,key)
    P=P+N*(ns(P,2.6/max(.5,rad*3),sd)*rad*.10)[:,None]; N=normals(P,F,key); M['bone'].append(dict(P=P,N=N,U=np.array(U),F=F,reg=0.,tint=1.)); end(name)
bone([[0,-1.2,0],[.55,.6,0],[.95,2.8,.05],[.75,4.9,.1],[-.15,6.6,.1],[-1.55,7.6,.05]],.34,'rib0'); bone([[0,-1.2,0],[.45,.6,0],[.75,2.4,-.05],[.5,4.0,-.1],[-.3,5.3,-.1]],.30,'rib1'); bone([[0,-1,0],[.3,.5,0],[.5,1.8,.05],[.42,2.7,.08]],.31,'rib2',18)
# ---- plates from its back: a keel, growth rings, a chipped edge
for n in range(3):
    begin(); nu,nv=16,14; a,b=np.meshgrid(np.linspace(-1,1,nu+1),np.linspace(0,1,nv+1),indexing='ij'); a=a.reshape(-1); b=b.reshape(-1); wd=(.80,.62,.95)[n]*np.sin(np.clip(b*.93+.07,0,1)*np.pi)**.62*(1-.25*b)+.02; hgt=(1.5,1.9,1.15)[n]; x=a*wd*.62; yy=b*hgt; keel=np.exp(-np.abs(a)*3.2)*(.26-.12*b); rings=.012*np.sin((np.hypot(a*.8,(b-.12)*1.4))*42)*(1-np.exp(-np.abs(a)*6)); back=-.55*b**2*(.6,.35,.8)[n]
    f=np.stack([x,yy,.12+keel+rings+back-.10*a*a],1); r=np.stack([x*.97,yy*.985,-.10+back+.05*a*a],1); e=rng.normal(size=len(f)); edge=(np.abs(a)>.99)|(b>.99); 
    for q in(f,r): q[edge,0]*=1+.05*np.sin(b[edge]*40+n); q[edge,1]+=.03*np.sin(a[edge]*17+n)
    I=np.arange((nu+1)*(nv+1)).reshape(nu+1,nv+1); G=np.concatenate([np.stack([I[:-1,:-1],I[1:,:-1],I[1:,1:]],-1).reshape(-1,3),np.stack([I[:-1,:-1],I[1:,1:],I[:-1,1:]],-1).reshape(-1,3)]); o=len(f); bd=list(I[:,0])+list(I[-1,1:])+list(I[::-1,-1][1:])+list(I[0,::-1][1:-1]); sd=[[bd[i],bd[(i+1)%len(bd)]] for i in range(len(bd))]; F=np.concatenate([G,G[:,::-1]+o,np.array([[p,p+o,q] for p,q in sd]),np.array([[q,p+o,q+o] for p,q in sd])]); P=np.concatenate([f,r]); key=np.arange(len(P)); N=normals(P,F,key); P=P+N*(ns(P,5,40+n)*.02)[:,None]; N=normals(P,F,key); M['plate'].append(dict(P=P,N=N,U=np.stack([P[:,0],P[:,1]],1),F=F,reg=0.,tint=1.)); end(f'plate{n}')
# ---- one sheet for the scans of all things
for k in list(M): del M[k]
M['props']=[m for t in T_.values() for m in t.get('props',[])]; C,N_=atlas(1024)
buf=bytearray(); J=dict(asset=dict(version='2.0',generator='things.py'),scene=0,extensionsUsed=['EXT_texture_webp'],nodes=[],meshes=[],accessors=[],bufferViews=[],materials=[],textures=[],images=[],samplers=[{}],scenes=[dict(nodes=[])])
i=src.index('def view(b,t=None)'); exec(src[i:src.index('tc,tn=image')]); tc,tn=image(C,84),image(N_,80); mats={}
Dd=rng.normal(size=(56,3)); Dd/=np.linalg.norm(Dd,axis=1)[:,None]
for name,t in T_.items():
    A={k:merge(v) for k,v in t.items()}; allP=np.concatenate([a['P'] for a in A.values()]); o=0; allF=[]
    for a in A.values(): allF.append(a['F']+o); o+=len(a['P'])
    g=np.array([[-30,0,-30],[30,0,-30],[30,0,30],[-30,0,30]],float); ground=name.startswith(('cart','fence','stump','camp','seat')); V=np.concatenate([allP,g]) if ground else allP; Fq=np.concatenate(allF+([np.array([[0,2,1],[0,3,2]])+len(allP)] if ground else [])); RT=RayMeshIntersector(trimesh.Trimesh(V,Fq,process=False))
    for k,a in A.items():
        P,NN=a['P'],a['N']; occ=np.zeros(len(P)); reach=.6
        for d in Dd: q=np.tile(d,(len(P),1)); s=np.sign((q*NN).sum(1)); s[s==0]=1; q=q*s[:,None]; w=(q*NN).sum(1); l=np.full(len(P),9.); loc,ir,_=RT.intersects_location(P+NN*.008,q,multiple_hits=False); l[ir]=np.linalg.norm(loc-(P+NN*.008)[ir],axis=1); occ+=w*np.clip(1-l/reach,0,1)**.7*2
        ao=np.clip(1-occ/len(Dd),0,1); E=np.concatenate([a['F'][:,[0,1]],a['F'][:,[1,2]],a['F'][:,[2,0]]]); e=P[E[:,1]]-P[E[:,0]]; L_=np.linalg.norm(e,axis=1)+1e-9; c=np.zeros(len(P)); n_=np.zeros(len(P)); np.add.at(c,E[:,0],-(e*NN[E[:,0]]).sum(1)/L_); np.add.at(c,E[:,1],(e*NN[E[:,1]]).sum(1)/L_); np.add.at(n_,E[:,0],1); np.add.at(n_,E[:,1],1); sh=np.clip(.5+c/(n_+1e-9)*1.6,0,1)
        if k not in mats: mats[k]=len(J['materials']); J['materials'].append(dict(name=k,**({'pbrMetallicRoughness':dict(baseColorTexture=dict(index=tc),metallicFactor=0,roughnessFactor=.8),'normalTexture':dict(index=tn)} if k=='props' else {})))
        cav=np.stack([ao*255,sh*255,a['R']*255,np.full(len(P),255)],1).astype(np.uint8); J['meshes'].append(dict(name=name+'_'+k,primitives=[dict(attributes=dict(POSITION=acc(P.astype(np.float32),'VEC3',5126,mm=True),NORMAL=acc(NN.astype(np.float32),'VEC3',5126),TEXCOORD_0=acc(a['U'].astype(np.float32),'VEC2',5126),_CAV=acc(cav,'VEC4',5121,True)),indices=acc(a['F'].astype(np.uint16).ravel(),'SCALAR',5123,t=34963),material=mats[k])])); J['nodes'].append(dict(name=name+'_'+k,mesh=len(J['meshes'])-1)); J['scenes'][0]['nodes'].append(len(J['nodes'])-1); print(name,k,len(a['F']),'tris',P.min(0).round(2),P.max(0).round(2),flush=True)
while len(buf)%4: buf.append(0)
J['buffers']=[dict(byteLength=len(buf))]; j=json.dumps(J,separators=(',',':')).encode(); j+=b' '*(-len(j)%4); open(OUT,'wb').write(b'glTF'+struct.pack('<II',2,28+len(j)+len(buf))+struct.pack('<II',len(j),0x4E4F534A)+j+struct.pack('<II',len(buf),0x004E4942)+bytes(buf)); C.save('/tmp/sheet.jpg'); print(round(os.path.getsize(OUT)/1e6,2),'MB')
