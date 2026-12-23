# The ice of the lake: black, deep, with old cracks, white breath and bubbles. My own picture, no photo. -> public/t/ice_d.webp (r cracks, g cloud and bubbles, b height for the light)
import numpy as np, cv2
N=1024; rng=np.random.default_rng(11)
def noise(f,seed):
    r=np.random.default_rng(seed); g=r.random((f,f)).astype(np.float32); g=np.pad(g,((0,1),(0,1)),mode='wrap'); y,x=np.mgrid[0:N,0:N].astype(np.float32)*f/N; i,j=y.astype(int),x.astype(int); u,v=y-i,x-j; u=u*u*(3-2*u); v=v*v*(3-2*v); return (g[i,j]*(1-u)+g[i+1,j]*u)*(1-v)+(g[i,j+1]*(1-u)+g[i+1,j+1]*u)*v
def fbm(f,seed,o=5): return sum(noise(f*2**k,seed+k)*.5**k for k in range(o))/sum(.5**k for k in range(o))
def draw(img,p,w,b):  # a crack that runs over the edge comes back in on the other side
    for dx in (-N,0,N):
        for dy in (-N,0,N): cv2.polylines(img,[np.round((p+[dx,dy])*16).astype(np.int32)],False,b,w,cv2.LINE_AA,4)
hair=np.zeros((N,N),np.uint8); wide=np.zeros((N,N),np.uint8); sheet=np.zeros((N,N),np.float32)
def crack(x,y,a,L,w,b,depth=0):
    p=[[x,y]]; s=11
    for k in range(int(L/s)): a+=rng.normal(0,.13)+(rng.random()<.06)*rng.normal(0,.7); x+=np.cos(a)*s; y+=np.sin(a)*s; p.append([x,y]); 
    p=np.array(p,float); layer=np.zeros((N,N),np.uint8); draw(layer,p,w,int(b)); np.maximum(wide if w>1 else hair,layer,out=wide if w>1 else hair)
    # the wall of the crack goes down into the ice, to one side
    n=np.array([-np.sin(a),np.cos(a)])*rng.uniform(14,58)*(1 if rng.random()<.5 else -1)/(1+depth); q=np.concatenate([p,(p+n+rng.normal(0,5,p.shape))[::-1]]); m=np.zeros((N,N),np.uint8)
    for dx in (-N,0,N):
        for dy in (-N,0,N): cv2.fillPoly(m,[np.round((q+[dx,dy])*16).astype(np.int32)],255,cv2.LINE_AA,4)
    d=cv2.distanceTransform((255-layer),cv2.DIST_L2,5); global sheet; sheet=np.maximum(sheet,m/255.*np.exp(-d/22.)*(b/255.)*.8)
    if depth<2:
        for _ in range(rng.integers(1,4)): i=rng.integers(2,len(p)); crack(*p[i],a+rng.choice([-1,1])*rng.uniform(.5,1.3),L*rng.uniform(.25,.55),1,b*.8,depth+1)
for _ in range(9): crack(*rng.uniform(0,N,2),rng.uniform(0,6.28),rng.uniform(500,1300),2 if rng.random()<.5 else 1,rng.uniform(170,255))
for _ in range(26): crack(*rng.uniform(0,N,2),rng.uniform(0,6.28),rng.uniform(60,260),1,rng.uniform(60,140),2)
c=np.clip(np.maximum(hair,wide)/255.*.95+cv2.GaussianBlur(wide,(0,0),2.2,borderType=cv2.BORDER_WRAP if False else cv2.BORDER_REFLECT)/255.*.5+sheet*(.45+.8*fbm(24,70)),0,1)
bub=np.zeros((N,N),np.float32)
for _ in range(34):
    x,y=rng.uniform(0,N,2); n=rng.integers(5,26)
    for _ in range(n):
        px,py=x+rng.normal(0,34),y+rng.normal(0,34); r=rng.uniform(1.5,9)*(1 if rng.random()<.8 else 1.9)
        for dx in (-N,0,N):
            for dy in (-N,0,N):
                t=np.zeros((N,N),np.uint8) if False else None
                if -20<px+dx<N+20 and -20<py+dy<N+20: cv2.circle(bub,(int((px+dx)*16),int((py+dy)*16)),int(r*16),float(rng.uniform(.25,.8)),-1,cv2.LINE_AA,4); cv2.circle(bub,(int((px+dx)*16),int((py+dy)*16)),int(r*16),1.,1,cv2.LINE_AA,4)
cloud=np.clip((fbm(5,3)-.46)*3.2,0,1)*fbm(20,31)*1.1; g=np.clip(cloud*.75+bub*.85,0,1)
h=np.clip(.5+(fbm(6,90)-.5)*.9+(fbm(60,17,3)-.5)*.35-c*.35,0,1)
im=np.stack([h,g,c],2); im=(im*255).astype(np.uint8); cv2.imwrite('/home/claude/look/ice/ice.png',im); cv2.imwrite('/home/claude/dragon/public/t/ice_d.webp',im,[cv2.IMWRITE_WEBP_QUALITY,86]); cv2.imwrite('/home/claude/look/ice/view.jpg',np.concatenate([np.repeat((c*255).astype(np.uint8)[:,:,None],3,2),np.repeat((g*255).astype(np.uint8)[:,:,None],3,2)],1)[:, ::1])
