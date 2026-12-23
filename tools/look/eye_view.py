# sees the scan straight on from a direction. returns height (towards the eye) and colour. sees(d, up, cx, cy, w, h, px)
import numpy as np,trimesh
from trimesh.ray.ray_pyembree import RayMeshIntersector
Z=np.load('/home/claude/look/eye/croc.npz'); P,U,F,D=Z['P'],Z['U'],Z['F'],Z['D']; R=RayMeshIntersector(trimesh.Trimesh(P,F,process=False))
def sees(d,up,c,w,h,px):
    d=np.array(d,float); d/=np.linalg.norm(d); up=np.array(up,float); r=np.cross(up,d); r/=np.linalg.norm(r); up=np.cross(d,r); W=px; H=int(px*h/w); a,b=np.meshgrid(np.linspace(-w/2,w/2,W),np.linspace(h/2,-h/2,H)); O=np.array(c,float)+d*2+a[...,None]*r+b[...,None]*up; O=O.reshape(-1,3); loc,ir,it=R.intersects_location(O,np.tile(-d,(len(O),1)),multiple_hits=False); hh=np.full(len(O),np.nan); hh[ir]=loc@d
    A=P[F[it]]; v0=A[:,1]-A[:,0]; v1=A[:,2]-A[:,0]; v2=loc-A[:,0]; d00=(v0*v0).sum(1); d01=(v0*v1).sum(1); d11=(v1*v1).sum(1); d20=(v2*v0).sum(1); d21=(v2*v1).sum(1); de=d00*d11-d01*d01+1e-15; b1=(d11*d20-d01*d21)/de; b2=(d00*d21-d01*d20)/de; uv=U[F[it,0]]*(1-b1-b2)[:,None]+U[F[it,1]]*b1[:,None]+U[F[it,2]]*b2[:,None]
    x=(uv[:,0]%1)*D.shape[1]-.5; y=(uv[:,1]%1)*D.shape[0]-.5; x0=np.clip(np.floor(x).astype(int),0,D.shape[1]-2); y0=np.clip(np.floor(y).astype(int),0,D.shape[0]-2); fx=(x-x0)[:,None]; fy=(y-y0)[:,None]; T=D.astype(np.float32); col=(T[y0,x0]*(1-fx)+T[y0,x0+1]*fx)*(1-fy)+(T[y0+1,x0]*(1-fx)+T[y0+1,x0+1]*fx)*fy; C=np.zeros((len(O),3)); C[ir]=col; return hh.reshape(H,W),C.reshape(H,W,3)
def show(h,C,f):
    from PIL import Image
    g=np.gradient(np.nan_to_num(h,nan=np.nanmin(h))); k=h.shape[1]/1.0; sh=np.clip(.55-g[0]*k*.35+g[1]*k*.2,0.05,1.5); Image.fromarray(np.clip(C*sh[...,None]*1.4,0,255).astype(np.uint8)).save(f)
if __name__=='__main__':
    h,C=sees((0,1,.12),(1,0,0),(0,0,.1),.8,.46,1000); show(h,C,'/tmp/top.jpg')
    h,C=sees((.8,.45,.1),(0,1,0),(0,.02,.12),.7,.4,1000); show(h,C,'/tmp/obl.jpg')
