# The theatre of Lust: guests in their chairs, the chandelier, the frame round the stage, the boxes, the lamps. Scans from Poly Haven and people from MakeHuman, made light, on one sheet. -> public/m/house.glb
# _cav: r hidden, g edge, b part (0 cloth, 1 red velvet, 2 gold, 3 porcelain, 4 hair, 5 black glass). _sk for the guests: how much a point goes with the head, the left arm, the right arm, the upper body
import pickle
src=open('/home/claude/look/room.py').read(); exec(src[:src.index('# ---- walls. Inside plaster')]); i=src.index('def scan('); exec(src[i:src.index("ty=T['y']+.002")])
from scipy.spatial import cKDTree
OUT='/home/claude/dragon/public/m/house.glb'; rng=np.random.default_rng(5); T_={}; X_={}; S=2048
gray=lambda im: np.asarray(im.convert('L')).astype(float)/255
def norm(im,mean,gain=1.,lo=.0): a=gray(im); a=np.clip((a/a.mean()-1)*gain+1,lo,2.2)*mean; return Image.fromarray((np.clip(a,0,1)*255).astype(np.uint8)).convert('RGB')
def tex_at(im,U): a=np.asarray(im.convert('RGB')).astype(float)/255; h,w=a.shape[:2]; return a[np.clip(((1-U[:,1]%1)*h).astype(int),0,h-1),np.clip((U[:,0]%1*w).astype(int),0,w-1)]
def part(P,N,U,F,d,n=None,R=0,size=128,name='x',SK=None): 
    v=len(P); return dict(P=P,N=N,U=U,F=F,d=d,n=n,R=np.full(v,R) if np.isscalar(R) else R,size=size,name=name,SK=np.zeros((v,4)) if SK is None else SK)
def fix(p): f=np.cross(p['P'][p['F'][:,1]]-p['P'][p['F'][:,0]],p['P'][p['F'][:,2]]-p['P'][p['F'][:,0]]); return p
def pieces(f,tris,size,reg,drop=None):
    A=scan(f,tris,size,0); o=[]
    for j,q in enumerate(A['parts']): o.append(part(q['P'],q['N'],q['U'],q['F'],q['d'],q['n'],0,size,f'{f}{j}'))
    return o
def bounds(L): P=np.concatenate([q['P'] for q in L]); return P.min(0),P.max(0)
# ---- the chair: green cloth becomes velvet, brown wood becomes gold
def chair(tris):
    L=pieces('GreenChair_01',tris,512,0)
    for q in L:
        c=tex_at(q['d'],q['U']); lum=c.mean(1); green=(c[:,1]>c[:,0]*1.01)&(lum>.16); 
        # one part for a whole face, so that the border is clean
        f=green[q['F']].sum(1)>=2; w=np.zeros(len(q['P'])); np.add.at(w,q['F'].ravel(),np.repeat(f*2.-1,3)); q['R']=np.where(w>0,1,2); a=np.asarray(q['d'].convert('RGB')).astype(float)/255; g=(a[...,1]>a[...,0]*1.01)&(a.mean(2)>.16); l=a.mean(2); l=np.where(g,l/l[g].mean()*.62,np.clip(l/l[~g].mean()*.55,.12,1)); q['d']=Image.fromarray((np.clip(l,0,1)*255).astype(np.uint8)).convert('RGB'); q['src']='chair'
    return L
C0,C1,C2,C3=chair(2000),chair(620),chair(220),chair(90); lo,hi=bounds(C0); print('chair',lo.round(2),hi.round(2)); 
for L in(C0,C1,C2,C3):
    for q in L: q['d'],q['n']=C0[0]['d'],C0[0]['n']; q['name']='chair'
# ---- the guests
def deci(P,U3,F,want):
    """fewer triangles, with their picture. U3: per corner"""
    n0=len(F)
    me=bpy.data.meshes.new('q'); me.from_pydata(P.tolist(),[],F.tolist()); me.update(); uv=me.uv_layers.new(name='u'); uv.data.foreach_set('uv',U3.reshape(-1,2).astype(np.float32).ravel()); o=bpy.data.objects.new('q',me); bpy.context.scene.collection.objects.link(o); bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active=o
    if n0>want: d=o.modifiers.new('d','DECIMATE'); d.ratio=want/n0; d.use_collapse_triangulate=True; bpy.ops.object.modifier_apply(modifier='d')
    o.modifiers.new('t','TRIANGULATE'); bpy.ops.object.modifier_apply(modifier='t'); bpy.ops.object.shade_smooth(); me=o.data; nv=len(me.vertices); co=np.empty(nv*3,np.float32); me.vertices.foreach_get('co',co); co=co.reshape(-1,3); no=np.empty(nv*3,np.float32); me.vertices.foreach_get('normal',no); no=no.reshape(-1,3); nl=len(me.loops); li=np.empty(nl,np.int32); me.loops.foreach_get('vertex_index',li); u=np.empty(nl*2,np.float32); me.uv_layers.active.data.foreach_get('uv',u); u=u.reshape(-1,2)
    key=np.concatenate([li[:,None],np.round(u*2048).astype(np.int32)],1); _,ix,inv=np.unique(key,axis=0,return_index=True,return_inverse=True); bpy.data.objects.remove(o); v=li[ix]; return co[v].astype(float),no[v].astype(float),u[ix].astype(float),inv.reshape(-1,3)
DARK=Image.new('RGB',(64,64),(17,16,17)); WHITE=Image.fromarray((np.clip(.80+.05*rng.normal(size=(64,64)),0,1)*255).astype(np.uint8)).resize((128,128),Image.BICUBIC).convert('RGB'); GOLD=Image.fromarray((np.clip(.60+.05*rng.normal(size=(64,64)),0,1)*255).astype(np.uint8)).resize((128,128),Image.BICUBIC).convert('RGB')
def guest(who,tot):
    G=pickle.load(open(f'/home/claude/look/lust/guest_{who}.pkl','rb')); L=[]; Y=lambda a: np.stack([a[:,0],a[:,2],-a[:,1]],1); hip=np.array(G['hip']); hip=np.array([hip[0],hip[2],-hip[1]]); allc=np.concatenate([p['co'] for p in G['parts'] if 'suit' in p['name'] or 'dress' in p['name']]); a=Y(allc)-hip; seat=a[(np.abs(a[:,2]-.06)<.10)&(np.abs(a[:,0])<.2)][:,1].min(); off=-hip+[0,.465-seat,-.10]
    for p in G['parts']:
        P,F,U3,W=p['co'],p['F'],p['UV'],p['W']; nm=p['name'].split('.')[-1]; share=dict(bob02=.13,Human=.34 if tot>2000 else .42,male_elegantsuit01=.44,mindfront_f_dress_09=.46,shoes04=.04,shoes03=.03,short02=.14,bob01=.16,short04=.10,fedora01=.06).get(nm,.1)
        if nm=='Human':
            hd=W[:,0]>.5; keep=hd|(p['H']>.35)
            if who=='lady': c=Y(P)+off; keep|=(c[:,1]>.98)&(W[:,1:3].max(1)<.3)
            f=keep[F].all(1); F,U3=F[f],U3[f]; tn=np.zeros_like(U3)+.5; U3=tn+rng.uniform(-.3,.3,(len(F),1,1))*0; q=P[F].mean(1); d=WHITE
            c=(Y(P)+off)[F].mean(1); low=(c[:,1]<1.165)&(W[F][:,:,1:3].max((1,2))<.3)&~hd[F].all(1)
            for sel,rg,sh in((hd[F].all(1),3,.62),(~hd[F].all(1)&~low,3,.34),(low,0,.06)):
                if sel.sum()<4: continue
                a,n,uu,ff=deci(P,U3[sel],F[sel],max(8,int(tot*share*sh))); L.append((a,n,uu,ff,DARK if rg==0 else d,rg,'dark' if rg==0 else 'white',128,P,W))
            continue
        im=Image.open(p['img']).convert('RGB') if p['img'] else WHITE; rg=0
        if 'eye' in nm or 'low-poly' in nm: a,n,uu,ff=deci(P,U3*0+.5,F,max(16,int(tot*.02))); L.append((a,n,uu,ff,WHITE,5,'white',128,P,W)); continue
        if 'bob' in nm or 'short' in nm or 'braid' in nm: im,rg=norm(im,.30,.8),4
        if 'fedora' in nm: im=norm(im,.12,.6)
        if 'shoes' in nm: im=norm(im,.06,.5)
        if 'dress' in nm: im=norm(im,.085,.8)
        a,n,uu,ff=deci(P,U3,F,max((60 if tot>300 else 30) if rg==4 else 12,int(tot*share))); L.append((a,n,uu,ff,im,rg,nm,dict(male_elegantsuit01=512,mindfront_f_dress_09=384).get(nm,192),P,W))
    ep=[p['co'] for p in G['parts'] if 'low-poly' in p['name']][0]; eyes=Y(ep).mean(0)
    # where hair lies close on the head, the head has the colour of the hair
    hr=np.concatenate([q[0] for q in L if q[5]==4]); ht=cKDTree(hr); L=[(a,n,uu,ff,im,(np.where((ht.query(a)[0]<(.016 if tot>2000 else .024))&~((Y(a)[:,2]>eyes[2]-.045)&(Y(a)[:,1]<eyes[1]+.028)),4,3) if rg==3 and nm=='white' else rg),nm,size,P,W) for a,n,uu,ff,im,rg,nm,size,P,W in L]; o=[]
    for a,n,uu,ff,im,rg,nm,size,P,W in L: _,j=cKDTree(P).query(a); o.append(part(Y(a)+off,Y(n),uu,ff,im,None,rg,size,nm,W[j]))
    neck=np.array(G['neck']); el={k:(np.array([v[0],v[2],-v[1]])+off).round(3).tolist() for k,v in G['elb'].items()}; w=np.array(G['waist']); return o,dict(neck=(np.array([neck[0],neck[2],-neck[1]])+off).round(3).tolist(),waist=(np.array([w[0],w[2],-w[1]])+off).round(3).tolist(),elb=el,hand={k:(np.array([v[0],v[2],-v[1]])+off).round(3).tolist() for k,v in G['hand'].items()})
for who in('man','lady','old'):
    for l,(tot,ch) in enumerate(((2500,C0),(980,C1),(430,C2),(200,C3))): g,x=guest(who,tot); T_[f'{who}{l}']=g+ch; X_[who]=x
    print(who,X_[who])
T_['chair0']=C0; T_['chair1']=C1; T_['chair2']=C2; T_['chair3']=C3
# ---- the great light over the seats
L=pieces('Chandelier_03',9000,384,0); lo,hi=bounds(L); white=[]
for q in L:
    c=tex_at(q['d'],q['U']); wh=(c.min(1)>.62); q['P']=q['P']-[(lo[0]+hi[0])/2,hi[1],(lo[2]+hi[2])/2]; white.append(q['P'][wh]); print('lustre part',len(q['F']),q['P'].min(0).round(2),q['P'].max(0).round(2),'white',wh.sum()); q['R']=np.where(wh,3,2); q['d']=norm(q['d'],.62,.7,.1)
T_['lustre']=L; top=np.concatenate(white); 
import scipy.ndimage as nd
H,xe,ze=np.histogram2d(top[:,0],top[:,2],bins=160,range=[[-.42,.42]]*2); hy=np.full((160,160),-9.); ii=((top[:,[0,2]]+.42)/.84*160).astype(int).clip(0,159); np.maximum.at(hy,(ii[:,0],ii[:,1]),top[:,1]); mx=nd.maximum_filter(hy,11); pk=np.argwhere((hy==mx)&(hy>-5)); pk=[(xe[a]+.0026,hy[a,b],ze[b]+.0026) for a,b in pk]; X_['lustre']=[np.round(q,3).tolist() for q in pk]; print('candles',len(pk),'height',(hi-lo).round(2))
# ---- the frame round the stage: a mirror's frame, forty times as big. The glass is gone, because the stage is the mirror
L=pieces('ornate_mirror_01',9000,768,0); lo,hi=bounds(L); W=hi[0]-lo[0]; cut=.462
for q in L:
    P=q['P']-[(lo[0]+hi[0])/2,lo[1],0]; Fm=P[q['F']].mean(1); fn=np.cross(P[q['F'][:,1]]-P[q['F'][:,0]],P[q['F'][:,2]]-P[q['F'][:,0]]); area=np.linalg.norm(fn,axis=1)/2; inn=(np.abs(P[:,0])<W/2-.035)&(P[:,1]>.02); lum=tex_at(q['d'],q['U']); q['P']=P; q['d']=norm(q['d'],.56,.9,.06); 
    H_=hi[1]-lo[1]; r=W/2-.028; cy=H_-.028-r; ins=(np.abs(Fm[:,0])<r)&(Fm[:,1]>.028)&((Fm[:,1]<cy)|(np.hypot(Fm[:,0],Fm[:,1]-cy)<r)); 
    legs=Fm[:,1]<cut; F=q['F'][~ins&~(P[q['F']][:,:,1].max(1)<.05)]; us,inv=np.unique(F,return_inverse=True); q['F']=inv.reshape(-1,3); 
    for k in('P','N','U'): q[k]=q[k][us]
    q['R']=np.full(len(us),2); q['SK']=np.zeros((len(us),4)); q['P'][:,1]=np.maximum(q['P'][:,1]-cut,0)
T_['arch']=[q for q in L if len(q['F'])]; print('arch',[a.round(3) for a in bounds(T_['arch'])],sum(len(q['F']) for q in L))
# ---- the front of a box: a picture frame lying on its side, velvet where the picture was
for l,t in enumerate((3600,1100,340)):
    L=pieces('fancy_picture_frame_02',t,512,0); lo,hi=bounds(L); c=(lo+hi)/2; out=[]
    for q in L:
        P=q['P']-[c[0],c[1],lo[2]]; P=np.stack([P[:,1],-P[:,0],P[:,2]],1); N=np.stack([q['N'][:,1],-q['N'][:,0],q['N'][:,2]],1); Fm=P[q['F']].mean(1); w,h=(hi-lo)[1]/2,(hi-lo)[0]/2; ins=(np.abs(Fm[:,0])<w-.125)&(np.abs(Fm[:,1])<h-.125); F=q['F'][~ins]; us,inv=np.unique(F,return_inverse=True); q.update(P=P[us],N=N[us],U=q['U'][us],F=inv.reshape(-1,3),R=np.full(len(us),2),SK=np.zeros((len(us),4)),d=norm(q['d'],.55,.8,.06),name='frame'); out.append(q)
    T_[f'panel{l}']=[q for q in out if len(q['F'])]; print('panel',[a.round(3) for a in bounds(T_[f'panel{l}'])])
for k in('panel1','panel2'):
    for a,b in zip(T_[k],T_['panel0']): a['d'],a['n']=b['d'],b['n']
# ---- things that turn: the lamp that looks at you, and the small shells along the edge of the stage
def lathe(pr,seg,axis='z',fl=None,R=2,d=GOLD,name='gold',close=False):
    pr=np.array([tuple(q)+(0,)*(3-len(q)) for q in pr],float); m=len(pr); a=np.linspace(0,2*np.pi,seg+1); r=pr[:,0][:,None]*np.ones(seg+1); h=pr[:,1][:,None]*np.ones(seg+1)
    if fl: r=r*(1+fl[1]*np.cos(a*fl[0])*(pr[:,2][:,None] if pr.shape[1]>2 else 1))
    P=np.stack([r*np.cos(a),r*np.sin(a),h],-1).reshape(-1,3); I=np.arange(m*(seg+1)).reshape(m,seg+1); F=np.concatenate([np.stack([I[:-1,:-1],I[1:,1:],I[1:,:-1]],-1).reshape(-1,3),np.stack([I[:-1,:-1],I[:-1,1:],I[1:,1:]],-1).reshape(-1,3)]); F=F[np.linalg.norm(np.cross(P[F[:,1]]-P[F[:,0]],P[F[:,2]]-P[F[:,0]]),axis=1)>1e-10]; key=I.copy(); key[:,-1]=key[:,0]; N=normals(P,F,key.reshape(-1)); U=np.stack([(a/6.283)[None].repeat(m,0),np.linspace(0,1,m)[:,None].repeat(seg+1,1)],-1).reshape(-1,2)*.9+.05
    if axis=='y': P,N=P[:,[0,2,1]]*[1,1,-1],N[:,[0,2,1]]*[1,1,-1]
    return part(P,N,U,F,d,None,R,128,name)
def rod(p,q,r,seg=8,R=2,d=GOLD,name='gold'):
    p,q=np.array(p,float),np.array(q,float); L=np.linalg.norm(q-p); z=(q-p)/L; x=np.cross(z,[0,1,0.] if abs(z[1])<.9 else [1,0,0.]); x/=np.linalg.norm(x); y=np.cross(z,x); M_=np.stack([x,y,z],1); e=min(r*.4,.01); o=lathe([(0,0),(r-e,0),(r,e),(r,L-e),(r-e,L),(0,L)],seg,R=R,d=d,name=name); o['P']=o['P']@M_.T+p; o['N']=o['N']@M_.T; return o
def move(o,p,Q=None): 
    if Q is not None: o['P']=o['P']@Q.T; o['N']=o['N']@Q.T
    o['P']=o['P']+np.array(p); return o
drum=[(0,-.30),(.10,-.30),(.105,-.285),(.105,-.26),(.16,-.245),(.165,-.23),(.165,-.05),(.172,-.045),(.172,-.02),(.165,-.015),(.165,.10),(.19,.115),(.196,.13),(.196,.165),(.186,.178),(.170,.178),(.160,.165),(.158,.11)]
head=[lathe(drum,28),lathe([(.158,.112),(.12,.150),(.07,.172),(0,.180)],24,R=5,name='glass',d=WHITE)]
for a in range(10): h=a/10*2*np.pi; head.append(move(rod((0,0,0),(0,0,.10),.007,6),(np.cos(h)*.168,np.sin(h)*.168,-.20)))
head+=[lathe([(.0,-.36),(.035,-.36),(.04,-.35),(.04,-.30)],12)]+[move(lathe([(0,0),(.05,0),(.055,.01),(.055,.12),(.075,.14),(.03,.20),(0,.205)],14,axis='y'),(0,.150,-.12))]
yoke=[rod((-.225,-.30,0),(-.225,.03,0),.013),rod((.225,-.30,0),(.225,.03,0),.013),rod((-.225,-.30,0),(.225,-.30,0),.013),move(rod((0,0,0),(.05,0,0),.032,10),(.19,0,0)),move(rod((0,0,0),(-.05,0,0),.032,10),(-.19,0,0))]
T_['lamphead']=head; T_['lampfoot']=[move(q,(0,1.62,0)) for q in yoke]+[rod((0,.34,0),(0,1.33,0),.020,10),rod((0,.78,0),(0,.86,0),.034,10),rod((0,1.28,0),(0,1.34,0),.030,10)]+[rod((0,.62,0),(np.cos(a)*.46,.012,np.sin(a)*.46),.015) for a in(.3,2.39,4.49)]+[rod((np.cos(a)*.20,.36,np.sin(a)*.20),(0,.36,0),.008,6) for a in(.3,2.39,4.49)]
sh=lathe([(.004,0,0),(.05,.012,.2),(.10,.05,.6),(.135,.115,1),(.145,.19,1),(.150,.196,1),(.142,.20,1),(.128,.125,1),(.092,.06,.6),(.045,.024,.2),(0,.016,0)],40,fl=(11,.055)); k=sh['P'][sh['F']].mean(1)[:,1]>-.03; us,inv=np.unique(sh['F'][k],return_inverse=True); sh.update(P=sh['P'][us],N=sh['N'][us],U=sh['U'][us],F=inv.reshape(-1,3),R=sh['R'][us],SK=sh['SK'][us]); T_['shell']=[sh]
# ---- one beam for the back of the walls, hewn, and one post with a golden top for between the boxes
m=block(4.8,.09,.11,r=.012,n=(7,1,1),amp=.006,sc=3,seed=4); T_['beam']=[part(m['P'],m['N'],np.stack([m['U'][:,0]%1*.8+.1,m['U'][:,1]%1*.8+.1],1),m['F'],GOLD,None,0,128,'gold')]
T_['post']=[lathe([(0,0),(.17,0),(.175,.02),(.175,.10),(.14,.13),(.12,.17),(.125,.19),(.105,.22),(.098,.5,1),(.092,1.6,1),(.088,2.35,1),(.10,2.38),(.105,2.41),(.095,2.44),(.12,2.52),(.17,2.62),(.18,2.66),(.18,2.72),(0,2.72)],14,axis='y',fl=(11,.035))]
# ---- one sheet
uq={}
for t in T_.values():
    for q in t: 
        if q['name'] not in uq: uq[q['name']]=dict(size=q['size'],d=q['d'],n=q['n'],U=[]) 
        uq[q['name']]['U'].append(q['U'])
C=Image.new('RGB',(S,S),(90,90,90)); Nm=Image.new('RGB',(S,S),(128,128,255)); G_=np.zeros((S//32,S//32),bool); at={}
for k,m in sorted(uq.items(),key=lambda a:-a[1]['size']):
    s=m['size']; c=-(-s//32); spot=next(((i,j) for j in range(S//32-c+1) for i in range(S//32-c+1) if not G_[j:j+c,i:i+c].any()),None); assert spot,('full',k); G_[spot[1]:spot[1]+c,spot[0]:spot[0]+c]=True; x,y=spot[0]*32,spot[1]*32; U=np.concatenate(m['U']); lo,hi=U.min(0),U.max(0); lo=np.floor(lo+1e-3); sp=max(1.,float(np.ceil((hi-lo).max()-1e-3))); 
    if sp>1: print('wide picture',k,lo,hi)
    for img,T in((m['d'],C),(m['n'],Nm)):
        if img is not None: T.paste(img.convert('RGB').resize((s-4,s-4),Image.LANCZOS),(x+2,y+2))
    at[k]=(x,y,s,lo,sp)
print('sheet used',G_.mean().round(2),{k:v['size'] for k,v in uq.items()})
buf=bytearray(); J=dict(asset=dict(version='2.0',generator='house.py'),scene=0,extensionsUsed=['EXT_texture_webp'],nodes=[],meshes=[],accessors=[],bufferViews=[],materials=[],textures=[],images=[],samplers=[{}],scenes=[dict(nodes=[],extras=dict(guests=X_))]); i=src.index('def view(b,t=None)'); exec(src[i:src.index('tc,tn=image')]); J['materials']=[dict(name='house',pbrMetallicRoughness=dict(baseColorTexture=dict(index=image(C,84)),metallicFactor=0,roughnessFactor=1),normalTexture=dict(index=image(Nm,78)))]
Dd=rng.normal(size=(56,3)); Dd/=np.linalg.norm(Dd,axis=1)[:,None]; REACH=dict(arch=.05,lustre=.08,panel0=.10,panel1=.10,lamphead=.2,shell=.08)
for name,t in T_.items():
    P=np.concatenate([q['P'] for q in t]); N=np.concatenate([q['N'] for q in t]); N/=np.linalg.norm(N,axis=1)[:,None]+1e-9; Rg=np.concatenate([q['R'] for q in t]); SK=np.concatenate([q['SK'] for q in t]); o=0; F=[]; U=[]
    for q in t: F.append(q['F']+o); o+=len(q['P']); x,y,s,lo,sp=at[q['name']]; e=s-4; u=(q['U']-lo)/sp; U.append(np.stack([(x+2+u[:,0]*e)/S,(y+2+(1-u[:,1])*e)/S],1))
    F=np.concatenate(F); U=np.concatenate(U); sit=name[:-1] in('man','lady','old','chair'); g=np.array([[-3,0,-3],[3,0,-3],[3,0,3],[-3,0,3]],float); RT=RayMeshIntersector(trimesh.Trimesh(np.concatenate([P,g]),np.concatenate([F,np.array([[0,2,1],[0,3,2]])+len(P)]),process=False)) if sit else RayMeshIntersector(trimesh.Trimesh(P,F,process=False)); occ=np.zeros(len(P)); reach=REACH.get(name,.45)
    for d in Dd: q=np.tile(d,(len(P),1)); s=np.sign((q*N).sum(1)); s[s==0]=1; q=q*s[:,None]; w=(q*N).sum(1); l=np.full(len(P),9.); eps=.0012 if name in('arch','lustre') else .006; loc,ir,_=RT.intersects_location(P+N*eps,q,multiple_hits=False); l[ir]=np.linalg.norm(loc-(P+N*eps)[ir],axis=1); occ+=w*np.clip(1-l/reach,0,1)**.7*2
    ao=np.clip(1-occ/len(Dd),0,1); E=np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]); e=P[E[:,1]]-P[E[:,0]]; L_=np.linalg.norm(e,axis=1)+1e-9; c=np.zeros(len(P)); n_=np.zeros(len(P)); np.add.at(c,E[:,0],-(e*N[E[:,0]]).sum(1)/L_); np.add.at(n_,E[:,0],1); shp=np.clip(.5+c/(n_+1e-9)*1.4,0,1); cav=np.stack([ao*255,shp*255,Rg*51,np.full(len(P),255)],1).clip(0,255).astype(np.uint8)
    a_=dict(POSITION=acc(P.astype(np.float32),'VEC3',5126,mm=True),NORMAL=acc(N.astype(np.float32),'VEC3',5126),TEXCOORD_0=acc(U.astype(np.float32),'VEC2',5126),_CAV=acc(cav,'VEC4',5121,True))
    if sit: a_['_SK']=acc((SK*255).clip(0,255).round().astype(np.uint8),'VEC4',5121,True)
    J['meshes'].append(dict(name=name,primitives=[dict(attributes=a_,indices=acc(F.astype(np.uint16).ravel(),'SCALAR',5123,t=34963),material=0)])); J['nodes'].append(dict(name=name,mesh=len(J['meshes'])-1)); J['scenes'][0]['nodes'].append(len(J['nodes'])-1); print(name,len(F),'tris',P.min(0).round(2),P.max(0).round(2),flush=True)
while len(buf)%4: buf.append(0)
J['buffers']=[dict(byteLength=len(buf))]; j=json.dumps(J,separators=(',',':')).encode(); j+=b' '*(-len(j)%4); open(OUT,'wb').write(b'glTF'+struct.pack('<II',2,28+len(j)+len(buf))+struct.pack('<II',len(j),0x4E4F534A)+j+struct.pack('<II',len(buf),0x004E4942)+bytes(buf)); C.save('/tmp/sheet.jpg'); print(round(os.path.getsize(OUT)/1e6,2),'MB')
