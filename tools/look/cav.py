# how hidden (r) and how sharp (g) every point is, baked into the file as one small colour
import sys,json,struct,numpy as np,trimesh
from trimesh.ray.ray_pyembree import RayMeshIntersector
rng=np.random.default_rng(1); D=rng.normal(size=(48,3)); D/=np.linalg.norm(D,axis=1)[:,None]
CT={5126:np.float32,5125:np.uint32,5123:np.uint16,5121:np.uint8}; NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}
SKIN={'neri2':'neri','you3':'you'}
REG={'arachne':{7:.2,4:.4,(14,17,16,20,27,26,22,25,24,28,31,33,19,15,30,18,35,39,42,41,32,37):.6,(34,23):.8},'scream':{(15,8,10,12,21,18,24,11,22,23,20,9,4,7,26,16,17,19,14,13,1,6,3,2,25,27,28,29):.5,5:.8},'elder':{(4,21):1.,(6,):.5}}
def run(f,reach=.16):
    b=open(f,'rb').read(); n=struct.unpack('<I',b[12:16])[0]; J=json.loads(b[20:20+n]); B=bytearray(b[20+n+8:])
    def get(i): a=J['accessors'][i]; v=J['bufferViews'][a['bufferView']]; k=NC[a['type']]; return np.frombuffer(bytes(B),CT[a['componentType']],a['count']*k,v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,k)
    pr=[p for m in J['meshes'] for p in m['primitives']]; V=[];F=[];N=[];o=0
    for p in pr: v=get(p['attributes']['POSITION']); V.append(v); N.append(get(p['attributes']['NORMAL'])); F.append(get(p['indices']).reshape(-1,3).astype(int)+o); o+=len(v)
    V=np.concatenate(V).astype(float);N=np.concatenate(N).astype(float);F=np.concatenate(F); S=(V.max(0)-V.min(0)).max()
    k=np.round(V/S*2e4).astype(np.int64); _,ix,inv=np.unique(k,axis=0,return_index=True,return_inverse=True); inv=inv.reshape(-1); W=V[ix]; G=inv[F]; NN=np.zeros_like(W); np.add.at(NN,inv,N); NN/=np.linalg.norm(NN,axis=1)[:,None]+1e-9
    m=trimesh.Trimesh(W,G,process=False); R=RayMeshIntersector(m); P=len(W); occ=np.zeros(P)
    for d in D:
        q=np.tile(d,(P,1)); s=np.sign((q*NN).sum(1)); s[s==0]=1; q=q*s[:,None]; w=(q*NN).sum(1); l=np.full(P,9.)
        loc,ir,_=R.intersects_location(W+NN*S*.0015,q,multiple_hits=False); l[ir]=np.linalg.norm(loc-(W+NN*S*.0015)[ir],axis=1)/S; occ+=w*np.clip(1-l/reach,0,1)**.7*2
    ao=np.clip(1-occ/len(D),0,1)
    E=m.edges_unique; e=W[E[:,1]]-W[E[:,0]]; L=np.linalg.norm(e,axis=1)+1e-9; c=np.zeros(P); w=np.zeros(P); np.add.at(c,E[:,0],-(e*NN[E[:,0]]).sum(1)/L); np.add.at(c,E[:,1],(e*NN[E[:,1]]).sum(1)/L); np.add.at(w,E[:,0],1); np.add.at(w,E[:,1],1); c/=w+1e-9
    for _ in range(2): z=np.zeros(P); np.add.at(z,E[:,0],c[E[:,1]]); np.add.at(z,E[:,1],c[E[:,0]]); c=.5*c+.5*z/(w+1e-9)
    import os; from scipy.spatial import cKDTree; nm=os.path.basename(f)[:-4]; reg=np.zeros(P); q='/home/claude/look/prep/'+nm
    if nm in REG and os.path.exists(q+'_comp.npy'):
        d=np.load(q+'_hl.npz'); l=np.load(q+'_comp.npy'); val=np.zeros(l.max()+1); 
        for k,v in REG[nm].items(): val[list(k) if hasattr(k,'__iter__') else [k]]=v
        i=cKDTree(d['hv']).query(W,workers=2)[1]; reg=val[l[i]]
    if nm in SKIN:
        import re; s=trimesh.load('/home/claude/look/dl/'+SKIN[nm]+'.glb',process=False,force='scene'); A=[];K=[]
        for n_ in s.graph.nodes_geometry:
            T,g=s.graph[n_]; q_=s.geometry[g]; mn=getattr(q_.visual.material,'name','')
            if 'eyebrow' in mn: continue
            A.append(trimesh.transform_points(q_.vertices,T)); K+= [bool(re.search(r'\.(body|lips|ears|fingernail|low-poly)',mn))]*len(q_.vertices)
        A=np.concatenate(A); A=(A-(A.max(0)+A.min(0))/2)/(A.max(0)-A.min(0)).max(); i=cKDTree(A).query(W,workers=2)[1]; reg=np.array(K)[i].astype(float); print('skin',reg.mean().round(3))
    sh=np.clip(.5+c*2.2,0,1); C=np.zeros((len(V),4),np.uint8); C[:,0]=(ao[inv]*255).astype(np.uint8); C[:,1]=(sh[inv]*255).astype(np.uint8); C[:,2]=(reg[inv]*255).astype(np.uint8); C[:,3]=255; o=0
    for p in pr:
        c_=J['accessors'][p['attributes']['POSITION']]['count']; 
        while len(B)%4: B.append(0)
        J['bufferViews'].append(dict(buffer=0,byteOffset=len(B),byteLength=c_*4,target=34962)); J['accessors'].append(dict(bufferView=len(J['bufferViews'])-1,componentType=5121,normalized=True,count=c_,type='VEC4')); p['attributes']['_CAV']=len(J['accessors'])-1; B+=C[o:o+c_].tobytes(); o+=c_
    J['buffers'][0]['byteLength']=len(B); j=json.dumps(J,separators=(',',':')).encode(); j+=b' '*(-len(j)%4); 
    while len(B)%4: B.append(0)
    open(f,'wb').write(b'glTF'+struct.pack('<II',2,12+8+len(j)+8+len(B))+struct.pack('<II',len(j),0x4E4F534A)+j+struct.pack('<II',len(B),0x004E4942)+bytes(B)); print(f.split('/')[-1],len(V),'ao',ao.mean().round(2),'sharp',sh.std().round(3),flush=True)
for f in sys.argv[1:]:
    if 0 and b'_CAV' in open(f,'rb').read(2_000_000)[:200000]: print('has it',f); continue
    run(f)
