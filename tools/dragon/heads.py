import cairocffi as cairo, math, random
import numpy as np
pi=math.pi
def cr(P,closed=False,n=14):
    P=[np.array(p,float) for p in P]; m=len(P); out=[]
    rng=range(m) if closed else range(m-1)
    for i in rng:
        a,b,c,d=(P[(i+k)%m] if closed else P[min(max(i+k,0),m-1)] for k in(-1,0,1,2))
        for t in np.linspace(0,1,n,endpoint=False): out.append(.5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t**3))
    if not closed: out.append(P[-1])
    return np.array(out)
def noise(n,oct,seed):
    r=np.random.RandomState(seed); s=np.zeros(n)
    for k,a in oct: q=r.randn(max(4,int(n*k))+3); s+=a*np.interp(np.linspace(0,len(q)-1,n),range(len(q)),q)
    return s
def rough(L,amp,seed=1,f=.25):
    L=np.asarray(L); d=np.gradient(L,axis=0); l=np.hypot(d[:,0],d[:,1])+1e-6; N=np.stack([d[:,1]/l,-d[:,0]/l],1); return L+N*(noise(len(L),((f,amp),(f*2.5,amp*.5)),seed))[:,None]
def fill(c,L,close=True):
    c.new_path(); c.move_to(*L[0]); [c.line_to(*p) for p in L[1:]]; c.close_path(); c.fill()
def poly(c,*p): fill(c,p)
def ribbon(P,W,n=16):
    S=cr(P,n=n); w=np.interp(np.linspace(0,1,len(S)),np.linspace(0,1,len(W)),W); d=np.gradient(S,axis=0); l=np.hypot(d[:,0],d[:,1])+1e-6; N=np.stack([d[:,1]/l,-d[:,0]/l],1); return S,N,w
def neck(c,P,W,amp=3,seed=1):
    S,N,w=ribbon(P,W); A=rough(S+N*w[:,None],amp,seed); B=rough(S-N*w[:,None],amp,seed+1); fill(c,list(A)+list(B[::-1])); return S,N,w
def plates(c,S,N,w,side,a,b,step,h,seed=1,lean=.5,width=.6):
    """the same spine on every neck: this is what says they are one creature"""
    r=random.Random(seed); n=len(S); i=int(a*n)
    while i<int(b*n)-1:
        t=(i/n-a)/(b-a); hh=h*(.55+.45*math.sin(pi*min(1,t*1.05)))*r.uniform(.8,1.15); T=S[min(i+1,n-1)]-S[max(i-1,0)]; T=T/(np.hypot(*T)+1e-6); q=S[i]+N[i]*side*w[i]*.93; k=step*width; tip=q+N[i]*side*hh-T*hh*lean
        fill(c,[q-T*k-N[i]*side*8,q-T*k*.7+N[i]*side*hh*.18,tip,q+T*k*.75+N[i]*side*hh*.12,q+T*k-N[i]*side*8]); i+=max(1,int(step/ (np.hypot(*(S[min(i+1,n-1)]-S[i]))+1e-6)))
def pine(c,x,y,h,r):
    w=h*.24; c.rectangle(x-h*.018,y-h*.2,h*.036,h*.25); c.fill(); n=6
    for i in range(n):
        t=i/n; yy=y-h*(.1+.72*t); ww=w*(1-t*.86)*r.uniform(.85,1.1); hh=h*.25*(1-.4*t); poly(c,(x-ww,yy+r.uniform(0,3)),(x-ww*.35,yy-hh*.42),(x,yy-hh),(x+ww*.35,yy-hh*.42),(x+ww,yy+r.uniform(0,3)),(x+ww*.4,yy-hh*.05),(x,yy+hh*.05),(x-ww*.4,yy-hh*.05))
def church(c,x,y,s,a=0):
    c.save(); c.translate(x,y); c.rotate(a); c.scale(s,s); poly(c,(-34,6),(-34,-26),(-17,-46),(0,-26),(0,6)); poly(c,(0,6),(0,-62),(9,-124),(18,-62),(18,6)); c.set_line_width(2.2); c.move_to(9,-122); c.line_to(9,-140); c.move_to(4,-133); c.line_to(14,-133); c.stroke(); c.restore()
def sword(c,x,y,a,L,s=1,broken=False):
    c.save(); c.translate(x,y); c.rotate(a); w=5*s*(L/170)**.5; e=L*(.72 if broken else 1)
    if broken: poly(c,(0,-w),(e,-w*.8),(e-w*1.6,-w*.1),(e+w,w*.2),(e-w,w*.8),(0,w))
    else: poly(c,(0,-w),(L*.9,-w*.62),(L,0),(L*.9,w*.62),(0,w))
    c.restore()
def grip(c,x,y,a,s):
    c.save(); c.translate(x,y); c.rotate(a); c.rectangle(-4*s,-17*s,6*s,34*s); c.fill(); c.rectangle(0,-2.4*s,25*s,4.8*s); c.fill(); c.arc(27*s,0,5*s,0,2*pi); c.fill(); c.restore()
def stuck(c,x,y,a,L,s):
    X,Y=x+math.cos(a)*L,y+math.sin(a)*L; sword(c,X,Y,a+pi,L,s); grip(c,X,Y,a,s)
def coin(c,x,y,r,a=0,q=1): c.save(); c.translate(x,y); c.rotate(a); c.scale(1,q); c.arc(0,0,r,0,2*pi); c.restore(); c.fill()
def hand(c,x,y,a,L,s,r,spread=1.0):
    """a bare arm and an open hand"""
    c.save(); c.translate(x,y); c.rotate(a); w=8*s; fill(c,list(cr([(0,-w*1.15),(L*.4,-w*.95),(L*.75,-w*.62),(L*.93,-w*.55)]))+list(cr([(L*.93,w*.55),(L*.75,w*.6),(L*.4,w*.95),(0,w*1.15)])))
    c.translate(L*.9,0); p=13*s; fill(c,cr([(0,-w*.6),(p*.7,-p*.72),(p*1.45,-p*.62),(p*1.6,0),(p*1.45,p*.62),(p*.7,p*.7),(0,w*.6)],True)); c.set_line_cap(cairo.LINE_CAP_ROUND)
    for i,(aa,l) in enumerate(((-.34,1.35),(-.11,1.62),(.11,1.56),(.34,1.25))):
        c.set_line_width(p*.36); c.move_to(p*1.2,(i-1.5)*p*.4); q=aa*spread; c.line_to(p*1.2+math.cos(q)*p*l,(i-1.5)*p*.4+math.sin(q)*p*l); c.stroke()
    c.set_line_width(p*.42); c.move_to(p*.45,p*.4); c.line_to(p*1.0,p*1.45*spread**.3); c.stroke(); c.restore()
# ------------------------------------------------------------------ the seven. Feet at y=0, up is minus. Each returns [(x,y,r,kind)] lights
def sloth(c):
    r=random.Random(3); body=rough(cr([(620,40),(600,-60),(540,-150),(450,-214),(350,-246),(240,-262),(130,-262),(40,-246),(-30,-222),(-72,-196),(-92,-168),(-150,-156),(-230,-146),(-310,-132),(-372,-112),(-410,-86),(-424,-56),(-416,-30)]),2.6,5)
    low=rough(cr([(-416,-30),(-330,-40),(-230,-46),(-140,-44),(-60,-34),(-60,-28),(-140,-34),(-230,-34),(-330,-28),(-404,-20),(-398,0),(-398,40)]),1.2,7); fill(c,list(body)+[(-416,-30),(-404,-20),(-398,40),(620,40)])
    c.save(); c.set_operator(cairo.OPERATOR_DEST_OUT); fill(c,cr([(-428,-34),(-330,-44),(-230,-51),(-140,-50),(-40,-36),(-140,-39),(-230,-38),(-330,-32),(-424,-27)],True)); c.restore()
    P=cr([(620,40),(600,-60),(540,-150),(450,-214),(350,-246),(240,-262),(130,-262),(40,-246),(-30,-222),(-72,-196),(-92,-168),(-150,-156),(-230,-146),(-310,-132),(-372,-112)]); n=len(P)
    for i in range(6,int(n*.70),3):
        x,y=P[i]; t=i/n; h=(58+62*math.sin(pi*min(1,t*1.5)))*r.uniform(.6,1.18)
        if 95<x<215: h*=.45
        pine(c,x+r.uniform(-6,6),y+9,h,r)
    for x in(-128,-176,-262,-300): pine(c,x,-146+abs(x+200)*.06,r.uniform(20,34),r)
    church(c,150,-256,1.25,-.02)
    for i in range(26): # snow hanging from the lip
        x=-404+i*13.2+r.uniform(-3,3); h=r.uniform(6,20)*(1 if i%4 else 1.6); poly(c,(x-3.6,-47),(x,-47+h),(x+3.6,-47))
    for x,h in((-436,-60),(-425,-72)): pass
    return [(-118,-176,7,'lid'),(-60,-60,44,'throat')]
def greed(c):
    r=random.Random(11); P=[(330,40),(330,-110),(262,-250),(214,-380),(232,-500),(190,-600),(90,-640)]; S,N,w=neck(c,P,[104,88,70,58,54,54,50],2,3)
    # a small head, far too small for what hangs from it
    fill(c,rough(cr([(170,-590),(150,-664),(80,-706),(0,-704),(-70,-680),(-150,-664),(-240,-650),(-300,-640),(-330,-616),(-318,-600),(-250,-604),(-150,-606),(-40,-596),(60,-560)],True),2,4))
    # the sack: it reaches the ground and it is full
    sack=cr([(-300,-552),(-262,-500),(-214,-430),(-204,-340),(-262,-250),(-338,-160),(-352,-70),(-286,-8),(-150,12),(0,12),(110,-14),(160,-90),(140,-200),(110,-310),(130,-420),(170,-540),(60,-566),(-80,-556),(-200,-550)],True); fill(c,rough(sack,3,9))
    for L in (sack,(S+N*w[:,None]),(S-N*w[:,None])[4:]):
        for i in range(0,len(L),3): coin(c,*(L[i]+np.array([r.uniform(-4,4),r.uniform(-4,4)])),r.uniform(9,19),r.uniform(0,3),r.uniform(.72,1))
    # it can not close its mouth any more: cups, crowns and candlesticks stand in it
    for x,h in((-236,20),(-206,12),(-170,16)): c.rectangle(x-3,-556-h,6,h+6); c.fill(); poly(c,(x-13,-556-h-10),(x+13,-556-h-10),(x+7,-556-h+8),(x-7,-556-h+8))
    for i in range(26): coin(c,-284+i*13,-552-r.uniform(0,10),r.uniform(7,13),r.uniform(0,3),r.uniform(.3,1))
    def stack(x,y,a,n,R):
        c.save(); c.translate(x,y); c.rotate(a)
        for i in range(n): k=R*(1-.012*i); dx=r.uniform(-3.2,3.2); c.rectangle(-k+dx,-i*7.4-6,2*k,5.6); c.fill(); c.rectangle(-k*.9+dx,-i*7.4-7.6,k*1.8,8); c.fill()
        c.restore()
    side=1 if (S+N*w[:,None])[len(S)//2][0]>(S-N*w[:,None])[len(S)//2][0] else -1
    for t,n,R in ((.10,9,21),(.21,14,20),(.32,19,19),(.43,12,18),(.55,17,18),(.67,21,17),(.79,14,16)):
        i=int(t*len(S)); q=S[i]+N[i]*side*w[i]*.9; T=N[i]*side; stack(q[0],q[1],math.atan2(T[0],-T[1])*.8+.12,n,R)
    for x,y,n,R in((104,-694,18,16),(52,-704,24,17),(0,-700,15,16),(-46,-686,9,14)): stack(x,y,.12*r.uniform(-1,1.3),n,R)
    # a hole in the sack: it never stops leaking
    for i in range(46): t=r.random()**.8; coin(c,-366-t*70+r.gauss(0,6+10*t),-130+t*t*140,r.uniform(5,10),r.uniform(0,3),r.uniform(.25,1))
    fill(c,cr([(-540,10),(-506,-12),(-462,-26),(-420,-22),(-370,10)]))
    return [(-6,-652,7,'eye'),(-90,-270,90,'throat')]
def helm(c,s,r,n,ang=0):
    """a burnt helmet with a snout: nobody is in it"""
    c.save(); c.scale(s,s); c.rotate(ang)
    fill(c,rough(cr([(112,96),(134,20),(122,-70),(70,-150),(10,-196),(-44,-168),(-86,-110),(-104,-40),(-104,30),(-70,96),(20,112)],True),1.4,3)) # the skull, with its point
    fill(c,[(-60,-96),(-120,-70),(-210,-38),(-306,-14),(-318,2),(-300,16),(-214,26),(-130,34),(-66,40)]) # the visor, a snout
    fill(c,rough(cr([(-40,60),(-110,70),(-196,82),(-258,102),(-250,124),(-170,138),(-80,146),(20,130)],True),1.6,5)) # the jaw plate, hanging open
    for i in range(8): x=-262+i*25; sword(c,x,20+(i%2)*3,pi/2+.12,r.uniform(34,58),.75,i%3==1)
    for i in range(6): x=-236+i*28; sword(c,x,104,-pi/2-.2,r.uniform(24,42),.7,i%2==0)
    c.save(); c.set_operator(cairo.OPERATOR_DEST_OUT); poly(c,(-78,-66),(-168,-34),(-166,-25),(-74,-50))
    for i in range(7): c.arc(-120-i*20,-8+i*1.2,4.4,0,2*pi); c.fill()
    c.restore()
    for i in range(n): # everybody who came here left a sword in it
        a=-2.2+3.2*i/(n-1)+r.uniform(-.1,.1); x,y=16+96*math.cos(a),-44+112*math.sin(a); L=r.uniform(100,205); stuck(c,x,y,a+r.uniform(-.2,.2),L,1.15)
    c.restore()
def wrath(c):
    r=random.Random(5); P=[(330,40),(330,-90),(300,-210),(220,-316),(120,-386),(20,-420)]; S,N,w=neck(c,P,[92,84,70,60,56,60],4,3); n=len(S)
    side=-1 if (S+N*w[:,None])[n//2][1]>(S-N*w[:,None])[n//2][1] else 1
    for k in range(3):
        for i in range(int(n*.10)+k,n-6,3):
            t=i/n; T=S[min(i+1,n-1)]-S[max(i-1,0)]; T/=np.hypot(*T)+1e-6; q=S[i]+N[i]*side*w[i]*.72; v=N[i]*side*.8-T; a=math.atan2(v[1],v[0])+r.uniform(-.34,.3)+(k-1)*.2; L=r.uniform(70,130)*(.7+.9*math.sin(pi*min(1,.1+t*.9))); sword(c,q[0],q[1],a,L,1.05,r.random()<.18)
            if r.random()<.42: stuck(c,q[0],q[1],a+.05,L*.98,.9)
    c.save(); c.translate(-30,-440); helm(c,1.0,r,15,.05); c.restore()
    # the cut that became a second neck
    P2=[(250,-250),(150,-216),(40,-196),(-60,-222)]; S2,N2,w2=neck(c,P2,[46,36,30,28],3,8)
    for i in range(4,len(S2)-6,4): q=S2[i]+N2[i]*(-1 if N2[i][1]>0 else 1)*w2[i]*.7; sword(c,q[0],q[1],-.75+r.uniform(-.3,.3),r.uniform(46,84),.8,r.random()<.3)
    c.save(); c.translate(-86,-232); helm(c,.47,r,8,.1); c.restore()
    return [(-150,-486,8,'eye'),(-120,-370,40,'throat')]
def envy(c):
    r=random.Random(8); P=[(170,20),(190,-60),(120,-150),(40,-240),(34,-350),(84,-450),(96,-540),(60,-610)]; S,N,w=neck(c,P,[70,50,38,33,31,30,34,44],0,3)
    # your cloak, blown back in long strips
    fill(c,list(cr([(60,-600),(130,-520),(190,-450),(226,-400)]))+list(cr([(150,-360),(96,-330),(40,-330),(0,-380),(10,-480),(20,-580)])))
    for i in range(9):
        x,y=[(226,-400),(208,-388),(186,-376),(164,-364),(140,-352),(114,-342),(86,-334),(58,-330),(30,-336)][i]; L=r.uniform(90,190); a=.55+i*.13; w0=r.uniform(12,19); k=r.uniform(-.25,.25)
        S1,N1,w1=ribbon([(x-20*math.cos(a),y-20*math.sin(a)),(x+L*.35*math.cos(a),y+L*.35*math.sin(a)),(x+L*.7*math.cos(a+k),y+L*.7*math.sin(a+k)),(x+L*math.cos(a+k*1.8),y+L*math.sin(a+k*1.8))],[w0,w0*.9,w0*.6,1.5]); fill(c,list(S1+N1*w1[:,None])+list((S1-N1*w1[:,None])[::-1]))
    # the hood: a point behind, and it is open in front
    fill(c,cr([(104,-490),(150,-556),(176,-640),(206,-742),(262,-836),(330,-880),(236,-880),(150,-872),(70,-868),(0,-842),(-54,-792),(-80,-738),(-66,-722),(-20,-744),(20,-716),(40,-640),(30,-560),(40,-500)],True))
    # and what is in it is only a mouth: thin jaws, needles for teeth
    up=rough(cr([(60,-690),(0,-716),(-80,-716),(-170,-704),(-246,-700),(-300,-684),(-306,-672),(-250,-668),(-160,-660),(-70,-634),(0,-596),(50,-600)],True),1.4,2); fill(c,up)
    lo=rough(cr([(60,-560),(0,-566),(-60,-556),(-140,-528),(-214,-508),(-244,-494),(-236,-480),(-150,-482),(-50,-500),(30,-510),(80,-520)],True),1.4,6); fill(c,lo)
    for i in range(13): t=i/12; x=-292+t*250; y=-676+t*t*62; L=(62 if i%2==0 else 38)*(1-.42*t)*r.uniform(.85,1.1); poly(c,(x-5,y-6),(x-7-L*.10,y+L),(x+6,y-4))
    for i in range(11): t=i/10; x=-232+t*190; y=-496-t*60+18*t*t; L=(50 if i%2 else 32)*(1-.38*t)*r.uniform(.85,1.1); poly(c,(x-5,y+6),(x-8,y-L),(x+6,y+4))
    # your lamp, on a long thin bone, like the light of a deep sea fish
    c.set_line_width(6); c.set_line_cap(cairo.LINE_CAP_ROUND); Q=cr([(20,-850),(-50,-930),(-190,-950),(-320,-896),(-386,-796),(-396,-716)]); c.move_to(*Q[0]); [c.line_to(*q) for q in Q]; c.stroke(); x,y=-396,-714; c.set_line_width(4); c.arc(x,y+12,12,0,2*pi); c.stroke(); poly(c,(x-22,y+38),(x,y+20),(x+22,y+38)); c.rectangle(x-24,y+37,48,6); c.fill(); c.rectangle(x-22,y+92,44,8); c.fill()
    for k in(-20,-7,7,20): c.rectangle(x+k-1.8,y+40,3.6,54); c.fill()
    # your sword, held by nothing
    stuck(c,-196,-60,-pi/2+.1,300,1.5)
    return [(-396,-646,20,'lamp'),(34,-300,30,'throat')]
def pride(c):
    r=random.Random(2); hw=62; H=-690
    for side in(-1,1): pass
    P=[(20,30),(8,-160),(-2,-360),(0,-540),(-2,-640)]; S,N,w=neck(c,P,[104,78,66,58,54],0,3)
    # drums and ledges, one on top of the other
    for y,ww,h in ((-20,128,16),(-120,104,12),(-226,96,12),(-332,90,11),(-438,84,11),(-540,78,11),(-636,74,12)): c.rectangle(-ww+2,y-h,2*ww,h); c.fill(); poly(c,(-ww+2,y),(-ww+22,y+20),(ww-18,y+20),(ww+2,y))
    def man(x,y,h,f=1,arm=True):
        c.save(); c.translate(x,y); c.scale(f*h/100,h/100); fill(c,cr([(-13,0),(-15,-38),(-13,-66),(-8,-80),(8,-80),(13,-66),(14,-38),(15,0)],True)); c.arc(0,-90,8.6,0,2*pi); c.fill()
        if arm: c.set_line_width(7); c.set_line_cap(cairo.LINE_CAP_ROUND); c.move_to(9,-72); c.line_to(20,-92); c.line_to(22,-120); c.stroke()
        c.restore()
    for y,ww,h in ((-136,104,76),(-238,96,72),(-343,90,68),(-449,84,66),(-551,78,60)): man(-ww+12,y,h,-1); man(ww-8,y,h,1)
    # a crown of pillars behind the head, with a broken ring
    CX,CY=34,-742; c.set_line_width(13); c.arc(CX,CY,176,-pi*.60,pi*.16); c.stroke(); c.set_line_width(5); c.arc(CX,CY,150,-pi*.60,pi*.16); c.stroke()
    for i in range(10): a=-pi*.60+pi*.76*i/9; x,y=CX+176*math.cos(a),CY+176*math.sin(a); L=[96,40,74,34,92,40,70,34,58,30][i]; c.save(); c.translate(x,y); c.rotate(a+pi/2); c.rectangle(-5,-L,10,L); c.fill(); poly(c,(-9,-L),(0,-L-24),(9,-L)); c.restore()
    # the head, from the side: it looks up, and it never looks down
    c.save(); c.translate(4,-694); c.rotate(.92)
    fill(c,rough(cr([(70,60),(96,0),(80,-66),(26,-104),(-40,-104),(-100,-84),(-190,-74),(-290,-70),(-352,-58),(-372,-36),(-356,-18),(-280,-20),(-180,-18),(-90,4),(-20,40),(20,80)],True),1.8,4)) # one long upper jaw
    fill(c,rough(cr([(60,20),(30,92),(-30,122),(-96,150),(-160,186),(-206,214),(-222,206),(-204,176),(-150,132),(-90,92),(-40,46),(0,10)],True),1.8,7)) # a short lower one, hanging open
    for i in range(12): t=i/11; x=-352+t*262; y=-22+20*t*t; L=(58 if i%3==0 else 34)*(1-.34*t)*r.uniform(.85,1.1); poly(c,(x-8,y-6),(x-3,y+L),(x+9,y-4))
    for i in range(8): t=i/7; x=-206+t*140; y=196-t*122; L=(46 if i%3==0 else 28)*(1-.3*t); poly(c,(x-7,y+8),(x-10,y-L),(x+8,y+4))
    for x,h in((10,70),(44,96),(74,64)): c.save(); c.translate(x,-92+abs(x-10)*.5); c.rotate(.42); c.rectangle(-8,-h,16,h+16); c.fill(); c.rectangle(-13,-h-8,26,10); c.fill(); c.restore() # broken columns for horns
    c.restore()
    # three cords hold it up
    c.set_line_width(4)
    for x,y,X in((-78,-560,-420),(80,-520,430),(84,-400,300)): c.move_to(x,y); c.curve_to(x+(X-x)*.4,y*.6,x+(X-x)*.75,y*.22,X,16); c.stroke(); c.rectangle(X-12,-14,24,40); c.fill()
    return [(6,-790,7,'eye'),(-14,-610,40,'throat')]
def gluttony(c):
    r=random.Random(9)
    up=rough(cr([(520,40),(560,-120),(520,-300),(420,-440),(270,-530),(90,-566),(-90,-548),(-240,-500),(-352,-440),(-400,-400),(-398,-372)]),4,3); inn=rough(cr([(-398,-372),(-320,-376),(-200,-404),(-60,-420),(80,-404),(190,-340),(236,-250),(220,-160),(150,-104),(40,-84),(-100,-96),(-240,-124),(-350,-150),(-420,-176)]),3,4); lo=rough(cr([(-420,-176),(-470,-160),(-486,-110),(-470,-40),(-440,40)]),4,6); fill(c,list(up)+list(inn)+list(lo)+[(520,40)])
    I=cr([(-392,-374),(-320,-378),(-200,-406),(-60,-422),(80,-406),(176,-350)]); J=cr([(140,-104),(40,-86),(-100,-98),(-240,-126),(-350,-152),(-420,-178)])
    for i in range(3,len(I)-3,5): t=i/len(I); h=r.uniform(56,120)*(1.15-.6*t)*(1.35 if i%2 else .75); x,y=I[i]; k=h*.2; fill(c,rough(cr([(x-k,y-12),(x-k*.5,y+h*.45),(x+r.uniform(-4,4),y+h),(x+k*.55,y+h*.4),(x+k,y-12)]),1.2,i))
    for i in range(4,len(J)-1,5): t=i/len(J); h=r.uniform(46,104)*(.55+.65*t)*(1.3 if i%2 else .75); x,y=J[i]; k=h*.23; fill(c,rough(cr([(x-k,y+14),(x-k*.55,y-h*.4),(x+r.uniform(-4,4),y-h),(x+k*.5,y-h*.45),(x+k,y+14)]),1.2,i+50))
    # rolls of the throat, and a hill of a back
    for x,y,R in((430,-430,60),(505,-330,66),(548,-210,70),(560,-90,70)): fill(c,rough(cr([(x+R*math.cos(a)*.9,y+R*math.sin(a)) for a in np.linspace(0,2*pi,9)[:-1]],True),2,int(x)))
    # the feast is still laid, on its tongue
    y=-116; c.rectangle(-150,y-30,190,7); c.fill()
    for x in(-140,-60,24): c.rectangle(x,y-28,6,36); c.fill()
    for x in(-176,-108,-30,50): c.rectangle(x,y-46,4,54); c.fill(); c.rectangle(x-(0 if x<0 else 18),y-18,20,5); c.fill()
    for x,h in((-120,18),(-90,10),(-52,24),(-10,12),(16,20)): c.rectangle(x,y-30-h,8,h); c.fill()
    c.set_line_width(2.4); c.move_to(-50,-420); c.line_to(-50,-300); c.stroke(); c.set_line_width(4); c.move_to(-92,-296); c.curve_to(-80,-276,-20,-276,-8,-296); c.stroke()
    for x in(-92,-64,-36,-8): c.rectangle(x-2,-312,4,16); c.fill()
    return [(-196,-486,8,'eye'),(150,-240,74,'throat')]
def lust(c):
    r=random.Random(6); P=[(300,40),(250,-90),(110,-170),(20,-280),(50,-410),(120,-520),(90,-620),(0,-660)]; S,N,w=neck(c,P,[86,70,54,44,38,34,32,34],0,3); n=len(S)
    # a fan of arms, all of them clapping
    for ring,(m,L,s_) in enumerate(((21,300,1.12),(17,232,1.15),(12,168,1.1))):
        for i in range(m):
            t=i/(m-1); a=-pi*.66+t*pi*.80+r.uniform(-.03,.03); x,y=96+math.cos(a)*20,-664+math.sin(a)*20; hand(c,x,y,a,L*r.uniform(.94,1.06),s_,r,1.0)
    # curtains hang from its neck in folds
    def curtain(i0,i1,drop,k,seed):
        q=random.Random(seed); top=[S[i]-N[i]*0 for i in range(i0,i1,2)]; low=[]
        for j,p in enumerate(top): t=j/(len(top)-1); low.append((p[0]+k*t*30-10,p[1]+drop*(.72+.28*math.sin(pi*t))+(9 if j%2 else -9)))
        fill(c,list(top)+low[::-1])
        for j in range(0,len(low),2): x,y=low[j]; c.rectangle(x-1.4,y-4,2.8,16); c.fill(); c.arc(x,y+15,4.6,0,2*pi); c.fill()
    curtain(int(n*.16),int(n*.42),150,.4,3); curtain(int(n*.40),int(n*.62),150,-.3,4); curtain(int(n*.60),int(n*.84),130,.5,5)
    # what is really there: a long dry jaw, open as far as it goes
    fill(c,rough(cr([(110,-560),(140,-650),(110,-740),(40,-784),(-50,-792),(-140,-806),(-230,-826),(-300,-832),(-316,-818),(-290,-802),(-200,-770),(-110,-728),(-40,-676),(-10,-620),(40,-570)],True),1.6,4))
    fill(c,rough(cr([(110,-640),(60,-560),(-10,-516),(-90,-470),(-170,-414),(-226,-368),(-246,-370),(-240,-396),(-190,-460),(-120,-540),(-50,-610),(20,-660)],True),1.6,8))
    for i in range(12): t=i/11; x=-290+t*232; y=-806+t*102+26*t*t; L=(74 if i%3==0 else 46)*(1-.40*t)*r.uniform(.85,1.1); poly(c,(x-7,y-8),(x+4+L*.16,y+L),(x+8,y-4))
    for i in range(10): t=i/9; x=-226+t*172; y=-388-t*178; L=(62 if i%3==0 else 38)*(1-.36*t)*r.uniform(.85,1.1); poly(c,(x-7,y+7),(x-4-L*.22,y-L),(x+8,y+3))
    # the face is only a mask. It hangs a little crooked, on two ribbons
    c.save(); c.translate(-352,-606); c.rotate(-.24)
    c.set_line_width(5); c.move_to(-58,-96); c.curve_to(-50,-160,20,-190,96,-196); c.stroke(); c.move_to(66,-88); c.curve_to(84,-140,110,-170,140,-176); c.stroke()
    fill(c,cr([(0,-136),(62,-122),(92,-70),(90,-6),(70,60),(34,112),(0,130),(-34,112),(-70,60),(-90,-6),(-92,-70),(-62,-122)],True))
    for q in(-1,1): S1,N1,w1=ribbon([(q*70,70),(q*96,130),(q*70,190),(q*104,262)],[7,9,8,2]); fill(c,list(S1+N1*w1[:,None])+list((S1-N1*w1[:,None])[::-1]))
    c.save(); c.set_operator(cairo.OPERATOR_DEST_OUT)
    for q in(-1,1): fill(c,cr([(q*16,-22),(q*34,-42),(q*58,-42),(q*74,-26),(q*56,-14),(q*34,-10)],True))
    fill(c,cr([(-40,52),(-18,60),(0,56),(18,60),(40,52),(24,78),(0,88),(-24,78)],True)); fill(c,cr([(-6,16),(0,-4),(6,16),(0,24)],True)); c.restore(); c.restore()
    return [(60,-700,7,'eye'),(60,-420,26,'throat')]
HEADS=[('Sloth',sloth,'snow, pines, a church'),('Greed',greed,'coins'),('Wrath',wrath,'burnt swords'),('Envy',envy,'your cloak, your sword, your lamp'),('Pride',pride,'columns and statues'),('Gluttony',gluttony,'a cave with a table in it'),('Lust',lust,'a mask, a jaw, clapping hands')]
