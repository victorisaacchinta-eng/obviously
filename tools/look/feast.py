# the feast inside Gluttony: one long table, one chair, and what lies on it. All CC0 scans from Poly Haven, made light, on one sheet. -> public/m/feast.glb
src=open('/home/claude/look/room.py').read(); pre=src[:src.index('# ---- walls. Inside plaster')]; exec(pre.replace('n=(max(3,int(L/.22)),2,2)','n=(max(1,int(L/.6)),1,1)'))
i=src.index('def scan('); exec(src[i:src.index("ty=T['y']+.002")]); i=src.index('def atlas(S)'); exec(src[i:src.index('C,N=atlas(2048)')]); i=src.index('def merge(L)'); exec(src[i:src.index('A={k:merge')])
OUT='/home/claude/dragon/public/m/feast.glb'; rng=np.random.default_rng(11); T_={}; H_={}
def begin(): 
    for k in list(M): del M[k]
    M.update({k:[] for k in('wood','props','bone','plate')})
def end(name): T_[name]={k:list(v) for k,v in M.items() if v}
def ring(c,r,w,t,n=26,ax='z',reg=0.): # an iron tyre and a wooden rim, piece by piece
    for i in range(n//2):
        a=i/(n//2)*2*np.pi; b=(i+1)/(n//2)*2*np.pi; m=(a+b)/2; p=lambda q,rr:np.array([c[0]+np.cos(q)*rr,c[1]+np.sin(q)*rr,c[2]]); beam(p(a+.012,r),p(b-.012,r),w,t,amp=.006,r=.014,reg=reg)
REACH=dict(table=.7,chair=.5,home=.6); K7=dict(table=('WoodenTable_01',950,640),chair=('WoodenChair_01',4200,512),cake=('carrot_cake',900,384),berry=('strawberry_chocolate_cake',1500,384),croissant=('croissant',300,256),apple=('food_apple_01',260,192),pear=('food_pears_asian_01',900,256),pome=('food_pomegranate_01',300,192),pot=('brass_pot_02',700,320),plate=('carved_wooden_plate',360,256),lemon=('lemon',220,160),candle=('wooden_candlestick',700,192),bowl=('wooden_bowl_02',500,224),goblet=('brass_goblets',900,256),bun=('hamburger_buns',700,256))
for n,(f,t,px) in K7.items():
    begin(); S=scan(f,t,px,0)
    if n=='bun': S['parts']=S['parts'][:1]
    if n=='goblet': S['parts']=sorted(S['parts'],key=lambda q:-len(q['F']))[:1]
    P=np.concatenate([q['P'] for q in S['parts']]); lo,hi=P.min(0),P.max(0); c=(lo+hi)/2; print(n,'size',(hi-lo).round(3),len(S['parts']),'parts'); place(S,(-c[0],-lo[1],-c[2])); end(n)
# ---- your own table, the one you sat at when you said five minutes
begin(); T=dict(x=0.,z=0.,y=.74)
for i in range(3): beam((T['x']-.80+rng.normal()*.012,T['y']-.030,T['z']+(i-1)*.275),(T['x']+.80+rng.normal()*.012,T['y']-.030,T['z']+(i-1)*.275),.268,.056,amp=.004,r=.012)
for x in(-.66,.66):
    for z in(-.30,.30): beam((T['x']+x,0,T['z']+z*1.05),(T['x']+x*.97,T['y']-.06,T['z']+z*.92),.085,.085,amp=.006,r=.014)
    beam((T['x']+x,.60,T['z']-.36),(T['x']+x,.60,T['z']+.36),.05,.08,amp=.005,r=.01)
beam((T['x']-.66,.22,T['z']),(T['x']+.66,.22,T['z']),.05,.08,amp=.005,r=.01)
end('home')
# ---- one sheet for the scans of all things
for k in list(M): del M[k]
M['props']=[m for t in T_.values() for m in t.get('props',[])]; C,N_=atlas(2048)
buf=bytearray(); J=dict(asset=dict(version='2.0',generator='feast.py'),scene=0,extensionsUsed=['EXT_texture_webp'],nodes=[],meshes=[],accessors=[],bufferViews=[],materials=[],textures=[],images=[],samplers=[{}],scenes=[dict(nodes=[])])
i=src.index('def view(b,t=None)'); exec(src[i:src.index('tc,tn=image')]); tc,tn=image(C,82),image(N_,74); mats={}
Dd=rng.normal(size=(56,3)); Dd/=np.linalg.norm(Dd,axis=1)[:,None]
for name,t in T_.items():
    A={k:merge(v) for k,v in t.items()}; allP=np.concatenate([a['P'] for a in A.values()]); o=0; allF=[]
    for a in A.values(): allF.append(a['F']+o); o+=len(a['P'])
    g=np.array([[-30,0,-30],[30,0,-30],[30,0,30],[-30,0,30]],float); ground=False; V=np.concatenate([allP,g]) if ground else allP; Fq=np.concatenate(allF+([np.array([[0,2,1],[0,3,2]])+len(allP)] if ground else [])); RT=RayMeshIntersector(trimesh.Trimesh(V,Fq,process=False))
    for k,a in A.items():
        P,NN=a['P'],a['N']; occ=np.zeros(len(P)); reach=REACH.get(name,.12)
        for d in Dd: q=np.tile(d,(len(P),1)); s=np.sign((q*NN).sum(1)); s[s==0]=1; q=q*s[:,None]; w=(q*NN).sum(1); l=np.full(len(P),9.); loc,ir,_=RT.intersects_location(P+NN*.008,q,multiple_hits=False); l[ir]=np.linalg.norm(loc-(P+NN*.008)[ir],axis=1); occ+=w*np.clip(1-l/reach,0,1)**.7*2
        ao=np.clip(1-occ/len(Dd),0,1); E=np.concatenate([a['F'][:,[0,1]],a['F'][:,[1,2]],a['F'][:,[2,0]]]); e=P[E[:,1]]-P[E[:,0]]; L_=np.linalg.norm(e,axis=1)+1e-9; c=np.zeros(len(P)); n_=np.zeros(len(P)); np.add.at(c,E[:,0],-(e*NN[E[:,0]]).sum(1)/L_); np.add.at(c,E[:,1],(e*NN[E[:,1]]).sum(1)/L_); np.add.at(n_,E[:,0],1); np.add.at(n_,E[:,1],1); sh=np.clip(.5+c/(n_+1e-9)*1.6,0,1)
        if k not in mats: mats[k]=len(J['materials']); J['materials'].append(dict(name=k,**({'pbrMetallicRoughness':dict(baseColorTexture=dict(index=tc),metallicFactor=0,roughnessFactor=.8),'normalTexture':dict(index=tn)} if k=='props' else {})))
        cav=np.stack([ao*255,sh*255,a['R']*255,np.full(len(P),255)],1).astype(np.uint8); J['meshes'].append(dict(name=name+'_'+k,primitives=[dict(attributes=dict(POSITION=acc(P.astype(np.float32),'VEC3',5126,mm=True),NORMAL=acc(NN.astype(np.float32),'VEC3',5126),TEXCOORD_0=acc(a['U'].astype(np.float32),'VEC2',5126),_CAV=acc(cav,'VEC4',5121,True)),indices=acc(a['F'].astype(np.uint16).ravel(),'SCALAR',5123,t=34963),material=mats[k])])); J['nodes'].append(dict(name=name+'_'+k,mesh=len(J['meshes'])-1)); J['scenes'][0]['nodes'].append(len(J['nodes'])-1); print(name,k,len(a['F']),'tris',P.min(0).round(2),P.max(0).round(2),flush=True)
while len(buf)%4: buf.append(0)
J['buffers']=[dict(byteLength=len(buf))]; j=json.dumps(J,separators=(',',':')).encode(); j+=b' '*(-len(j)%4); open(OUT,'wb').write(b'glTF'+struct.pack('<II',2,28+len(j)+len(buf))+struct.pack('<II',len(j),0x4E4F534A)+j+struct.pack('<II',len(buf),0x004E4942)+bytes(buf)); C.save('/tmp/sheet.jpg'); print(round(os.path.getsize(OUT)/1e6,2),'MB')
