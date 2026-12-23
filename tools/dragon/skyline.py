"""Draws the seven heads as one sheet of black and white shapes. They stand on the skyline of the valley.
python3 tools/dragon/skyline.py   writes public/t/skyline-sheet.webp and src/skyline.json"""
import sys, os, json
sys.path.insert(0, os.path.dirname(__file__))
from heads import *
import cv2
CW,CH=512,640; OUT=os.path.join(os.path.dirname(__file__),'../..'); GRID=4
def biter(c):
    "the neck that bites the sun, without its lower jaw"
    P=[(120,40),(110,-120),(70,-250),(-10,-360),(-60,-440)]; neck(c,P,[84,66,56,52,50],3,4); fill(c,rough(cr([(0,-330),(10,-420),(-10,-500),(-60,-560),(-140,-572),(-220,-548),(-262,-508),(-250,-494),(-190,-500),(-150,-478),(-126,-440),(-110,-400),(-90,-340)],True),2,5))
    for i in range(9): t=i/8; x=-250+t*118; y=-498+34*t*t-8*math.sin(t*pi); poly(c,(x-6,y-6),(x+3,y+26+16*math.sin(t*pi)),(x+8,y-4))
    return [(20,-240,40,'throat')]
def jaw(c):
    fill(c,rough(cr([(0,-440),(-60,-430),(-126,-420),(-134,-400),(-176,-372),(-236,-356),(-244,-338),(-190,-318),(-100,-310),(-20,-340),(20,-390)],True),2,5))
    for i in range(8): t=i/7; x=-232+t*96; y=-350-34*t; poly(c,(x-6,y+6),(x+2,y-22-14*math.sin(t*pi)),(x+8,y+4))
    return []
CELLS=[('Greed',greed),('Wrath',wrath),('Envy',envy),('Pride',pride),('Gluttony',gluttony),('Lust',lust),('biter',biter),('jaw',jaw)]
sheet=np.zeros((CH*2,CW*GRID),np.uint8); info={}
for i,(n,f) in enumerate(CELLS):
    big=cairo.ImageSurface(cairo.FORMAT_ARGB32,1500,1300); c=cairo.Context(big); c.set_source_rgb(1,1,1); c.translate(750,1180); li=f(c); a=np.ndarray((1300,1500,4),np.uint8,big.get_data())[:1182,:,3]
    ys,xs=np.where(a>8); x0,x1,y0=xs.min(),xs.max(),ys.min(); w,h=x1-x0,1180-y0
    if n in('biter','jaw'): x0,x1,y0=750-300,750+230,1180-600; w,h=x1-x0,1180-y0
    s=min((CW-8)/w,(CH-4)/h); q=cv2.resize(a[y0:1180,x0:x1],(int(w*s),int(h*s)),interpolation=cv2.INTER_AREA); X,Y=(i%GRID)*CW,(i//GRID)*CH; ox=(CW-q.shape[1])//2; sheet[Y+CH-q.shape[0]:Y+CH,X+ox:X+ox+q.shape[1]]=q
    # one unit in the drawing is 1/s pixels: keep where the throat, the eye and the lamp are, as fractions of the cell
    info[n]=dict(cell=[i%GRID,i//GRID],unit=round(1/s,4),lights={k:[round((ox+(750+lx-x0)*s)/CW,4),round(-ly*s/CH,4),round(r*s/CW,4)] for lx,ly,r,k in li},x0=round((ox+(750-x0)*s)/CW,4))
cv2.imwrite(OUT+'/public/t/skyline-sheet.webp',cv2.merge([sheet]*3),[cv2.IMWRITE_WEBP_QUALITY,82]); json.dump(info,open(OUT+'/src/skyline.json','w'),indent=1); cv2.imwrite('/tmp/skyline.png',cv2.resize(sheet,None,fx=.6,fy=.6)); print(os.path.getsize(OUT+'/public/t/skyline-sheet.webp')//1024,'KB')
