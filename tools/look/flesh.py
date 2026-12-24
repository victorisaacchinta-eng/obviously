# the inside of Gluttony: wet folds, veins and pores, one tile that repeats. All made here from noise. -> public/t/flesh.webp (r height, g veins, b pores), public/t/flesh_n.webp
import numpy as np; from PIL import Image; from scipy import ndimage as nd
S=1024; rng=np.random.default_rng(5); fy,fx=np.meshgrid(np.fft.fftfreq(S)*S,np.fft.fftfreq(S)*S,indexing='ij'); fr=np.hypot(fx,fy)
def band(c,w,ax=0.): # noise that repeats, about c waves over the tile
    a=np.fft.fft2(rng.normal(size=(S,S)))*np.exp(-((np.hypot(fx*(1+ax),fy)-c)/w)**2); q=np.fft.ifft2(a).real; return q/q.std()
def warp(a,k): dx,dy=band(4,2)*k,band(4,2)*k; yy,xx=np.mgrid[:S,:S]; return nd.map_coordinates(a,[yy+dy,xx+dx],order=1,mode='wrap')
ridge=lambda q,s: np.exp(-np.abs(q)/s)
fold=1-ridge(warp(band(9,4,.8),22),.55); small=1-ridge(warp(band(26,9),9),.6); pore=np.clip(band(95,30)*.5+.2*band(200,60),-1.5,1.5)
v1=ridge(warp(band(5,2.2),30),.055); v2=ridge(warp(band(12,5),16),.06)*np.clip(band(3,1.5)*.6+.5,0,1); v3=ridge(warp(band(30,10),8),.09)*np.clip(band(5,2)*.6+.35,0,1); vein=np.clip(np.maximum(np.maximum(v1,v2*.8),v3*.5),0,1); vein=nd.gaussian_filter(vein,1.1,mode='wrap')
H=fold*1.0+small*.34+nd.gaussian_filter(vein,2,mode='wrap')*.35+pore*.035; H=(H-np.percentile(H,1))/(np.percentile(H,99)-np.percentile(H,1)); H=np.clip(H,0,1)
g=nd.gaussian_filter(H,1.0,mode='wrap'); gx=(np.roll(g,-1,1)-np.roll(g,1,1))*S*.030; gy=(np.roll(g,-1,0)-np.roll(g,1,0))*S*.030; n=np.stack([-gx,gy,np.ones_like(gx)],-1); n/=np.linalg.norm(n,axis=-1)[...,None]
Image.fromarray((n*127.5+127.5).clip(0,255).astype(np.uint8)).save('/home/claude/dragon/public/t/flesh_n.webp',quality=82,method=6); T=np.stack([H,vein,np.clip(pore*.3+.5,0,1)],-1); Image.fromarray((T*255).astype(np.uint8)).save('/home/claude/dragon/public/t/flesh.webp',quality=84,method=6)
Image.fromarray(np.concatenate([(T*255).astype(np.uint8),(n*127.5+127.5).astype(np.uint8)],1)).resize((1400,700)).save('/tmp/fl.jpg')
