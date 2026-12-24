import numpy as np
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
C0=dict(cloth=(.30,.018,.030),skin=(.80,.765,.73),gold=(.92,.62,.22),hair=(.030,.022,.026),lip=(.36,.020,.034),lac=(.115,.008,.020),blush=(.74,.50,.47),lid=(.36,.20,.20),dark=(.02,.012,.014))
def paint(P,kind,s=.0011):
    """albedo and part for every point. kind: 0 body, 1 abdomen, 2 leg, 3 pins, 4 brow, 5 eye, 6 earring. part: 0 cloth 1 skin 2 gold 3 hair 4 eye 5 lacquer"""
    x,y,z=P.T; ax=np.abs(x); n=len(P); col=np.tile(C0['cloth'],(n,1)).astype(float); part=np.zeros(n,int)
    def put(w,c,p): 
        w=np.clip(w,0,1); col[:]=col*(1-w[:,None])+np.array(C0[c])*w[:,None]; part[w>.5]=p
    e=lambda d: ss(-s,s,d)   # d>0 inside, soft edge
    tor=.054+.016*ss(.19,.25,y); f=ss(.10,.17,z); line=(.2445+.030*f)-(1.57-.32*f)*x
    put(np.maximum(e(ax-tor)*e(.302-y),np.maximum(e(y-line)*e(y-.19)*e(x+.040),e(y-.3035))),'skin',1); put(e(ax-tor-.004)*e(y+.03),'skin',1)
    # her face: a little colour, dark lids, red lips
    put(.42*np.exp(-(((ax-.019)/.0075)**2+((y-.344)/.0065)**2))*(z>.15),'blush',1); put(.75*np.exp(-(((ax-.0165)/.0095)**2+((y-.3595)/.0042)**2)**1.5)*(z>.16),'lid',1)
    lip=1-np.sqrt((x/.0088)**2+((y-.3228+.0009*np.cos(x*500))/.0036)**2); put(ss(-.10,.12,lip)*(z>.170),'lip',1)
    hl=np.where((z>.150)&(ax<.0345),.3722+ax*.66,np.where(z<.135,.3525,.3605)); put(e(y-hl),'hair',3); put(e(y-.3055)*e(.3185-y)*e(.158-z)*(ax<.03),'gold',2); put(e(.0032-abs(y-.312))*e(.158-z)*(ax<.03),'dark',2)
    put(e(-x-.069)*e(y-.231)*e(.262-y),'gold',2); put(e(x-.100)*e(y-.118)*e(.153-y)*(np.sin(y*900)>-.6),'gold',2); put(e(y-.1335)*e(.1545-y)*e(.062-ax),'gold',2)
    k=kind==1; col[k]=np.array(C0['lac']); part[k]=5
    k=kind==2; col[k]=np.array(C0['skin'])*1.0; part[k]=1
    for i,c,p in((3,'gold',2),(4,'hair',3),(5,'dark',4),(6,'gold',2)): k=kind==i; col[k]=C0[c]; part[k]=p
    return col,part
