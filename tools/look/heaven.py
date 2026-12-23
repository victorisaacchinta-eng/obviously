# pictures that repeat without a seam: marble (from Poly Haven marble_rock_02, CC0, made white), cracks for the gold, and clouds as a height map. -> public/t/marb_d.webp marb_n.webp crack.webp cloud.webp
import numpy as np; from PIL import Image; from scipy.ndimage import gaussian_filter as G
P='/home/claude/look/ph/tex/marble_rock_02_'; O='/home/claude/dragon/public/t/'; rng=np.random.default_rng(5)
d=np.asarray(Image.open(P+'d.jpg').convert('RGB').resize((1024,1024),3)).astype(float)/255; l=d@[.3,.6,.1]; low=G(l,60,mode='wrap'); v=np.clip(.80+(l-low)*1.5+(low-low.mean())*.25,0,1); warm=np.clip((.74-v)*2,0,1)[...,None]; c=v[...,None]*(1-warm*np.array([.02,.05,.10])); Image.fromarray((np.clip(c,0,1)*255).astype(np.uint8)).save(O+'marb_d.webp',quality=78,method=6)
Image.open(P+'n.jpg').convert('RGB').resize((512,512),3).save(O+'marb_n.webp',quality=76,method=6)
def vor(S,n,seed,warp,wf):
    """distance to the border between two cells, on a tile that repeats"""
    r=np.random.default_rng(seed); p=r.random((n,2)); y,x=np.mgrid[0:S,0:S]/S; wx=sum(np.sin(2*np.pi*(k[0]*x+k[1]*y)+k[2])/(1+i*.6) for i,k in enumerate(r.integers(-wf,wf+1,(7,2)).tolist() and [(a,b,f) for (a,b),f in zip(r.integers(-wf,wf+1,(9,2)),r.random(9)*6.28)]))*warp; wy=sum(np.sin(2*np.pi*(k[0]*x+k[1]*y)+k[2])/(1+i*.6) for i,k in enumerate([(a,b,f) for (a,b),f in zip(r.integers(-wf,wf+1,(9,2)),r.random(9)*6.28)]))*warp; q=np.stack([(x+wx)%1,(y+wy)%1],-1).reshape(-1,2)
    from scipy.spatial import cKDTree; t=cKDTree(p,boxsize=1); D,I=t.query(q,k=4); a=p[I[:,0]]; best=np.full(len(q),9.)
    for j in(1,2,3): b=p[I[:,j]]; m=b-a; m-=np.round(m); e=q-a; e-=np.round(e); best=np.minimum(best,np.abs((m/2-e)@np.ones(1) if 0 else ((m/2-e)*m).sum(1)/np.linalg.norm(m,axis=1)))
    return best.reshape(S,S),I[:,0].reshape(S,S)
S=1024; big,_=vor(S,13,3,.018,5); fine,_=vor(S,70,8,.007,9); per=lambda f,s: (lambda a:(a-a.min())/np.ptp(a))(G(np.random.default_rng(s).normal(size=(S,S)),S/f,mode='wrap')); w=per(14,1); wd=.0012+.0052*np.clip(w*1.7-.45,0,1)**1.5; R=np.clip(1.25-big/wd*.5,0,1)*np.clip((w-.20)*8,0,1); m2=np.clip((per(9,2)-.52)*9,0,1); g=np.clip(1.2-fine/.0011*.5,0,1)*m2; b=per(20,3); Image.fromarray((np.stack([R,g,b],-1)*255).astype(np.uint8)).save(O+'crack.webp',quality=82,method=6)
# clouds: heaps on heaps. Every heap is a round hill, small ones sit on the big ones
def heaps(S,n,seed):
    r=np.random.default_rng(seed); p=r.random((n,2)); h=r.uniform(.55,1,n); from scipy.spatial import cKDTree; y,x=np.mgrid[0:S,0:S]/S; q=np.stack([x,y],-1).reshape(-1,2); D,I=cKDTree(p,boxsize=1).query(q,k=5); R=1.05/np.sqrt(n); a=np.sqrt(np.clip(1-(D/R)**2,0,1))*h[I]; k=9.; return (np.log(np.exp(a*k).sum(1))/k-np.log(5)/k).reshape(S,S)
S=1024; a=heaps(S,26,1); b=heaps(S,150,2); c=heaps(S,900,3); e=heaps(S,5200,4); l=per(4,7); H=a*(.55+.75*l)+.36*b*(.4+a)+.15*c*(.3+.9*a)+.055*e; H=(H-H.min())/np.ptp(H); D=.6*c+.4*e; D=(D-D.min())/np.ptp(D); H=G(H,1.0,mode='wrap'); Image.fromarray((np.stack([H,D,G(H,14,mode='wrap')],-1)*255).astype(np.uint8)).save(O+'cloud.webp',quality=90,method=6)
import os; print({f:os.path.getsize(O+f)//1024 for f in('marb_d.webp','marb_n.webp','crack.webp','cloud.webp')}); W=Image.new('RGB',(2048,512)); [W.paste(Image.open(O+f).convert('RGB').resize((512,512)),(i*512,0)) for i,f in enumerate(('marb_d.webp','marb_n.webp','crack.webp','cloud.webp'))]; W.save('/tmp/h.jpg')
