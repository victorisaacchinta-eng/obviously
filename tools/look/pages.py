import os
from PIL import Image,ImageDraw,ImageFont
F='/usr/share/fonts/truetype/google-fonts/ofl/crimsontext/CrimsonText-%s.ttf'; I='/usr/share/fonts/opentype/inter/Inter-%s.otf'
f=lambda p,n,s:ImageFont.truetype(p%n,s)
W=1080; INK=(236,230,218); DIM=(158,166,180); BG=(9,12,19); GOLD=(226,176,92)
def mb(n): return f"{os.path.getsize(f'prep/{n}.glb')/1e6:.1f} MB"
def page(out,parts):
    im=Image.new('RGB',(W,9000),BG); d=ImageDraw.Draw(im); y=0
    for p in parts:
        if p[0]=='#': d.text((44,y+34),p[1],font=f(F,'SemiBold',86),fill=INK); y+=150; continue
        _,shot,badge,title,nums,note,crop=p; s=Image.open(f's2/{shot}.png').convert('RGB'); s=s.crop((0,crop[0],1080,crop[1])); im.paste(s,(0,y))
        if badge:
            d.rounded_rectangle((36,y+36,36+128,y+36+128),18,fill=GOLD); t=f(I,'Bold',92); b=d.textbbox((0,0),badge,font=t); d.text((36+64-(b[0]+b[2])/2,y+36+64-(b[1]+b[3])/2),badge,font=t,fill=(14,12,8))
        y+=s.height+22; d.text((44,y),title,font=f(I,'SemiBold',46),fill=INK); y+=64; d.text((44,y),nums,font=f(I,'Medium',38),fill=GOLD); y+=56
        for l in note.split('\n'): d.text((44,y),l,font=f(I,'Regular',38),fill=DIM); y+=52
        y+=40
    im=im.crop((0,0,W,y)); im.save(out,quality=90); print(out,im.size,os.path.getsize(out)//1000,'KB')
if __name__=='__main__':
    os.makedirs('out',exist_ok=True); C=(40,760)
    page('out/look-1-valley-you-neri.jpg',[('#','The valley'),('p','valley','','The far heads are real 3D models','Whole picture: 2.8 million triangles',"Test scene. Budget on High is 1 million,\nthe far heads drop to 3,000 each.",(0,800)),
      ('#','You'),('p','you1','1','Knight, by dangry',f'35,000 triangles, {mb("knight")}','Under our own moving cloak.',(0,800)),('p','you2','2','Traveller, MakeHuman',f'30,000 triangles, {mb("you3")}','Wool, chain mail, boots, hood. My pick:\nyou were at the table, not at war.',(0,800)),
      ('#','Neri'),('p','neri','','Red wool robe, MakeHuman',f'15,000 triangles, {mb("neri2")}','Both people have Mixamo bones for our\nmovements. Not tested yet.',(0,800))])
    page('out/look-2-sloth-greed.jpg',[('#','Sloth'),('p','slothA','A','Dragon Head Cave, by curichenkow',f'800 triangles, {mb("slothA")}','Your pick. Best from far away.',C),('p','slothC','C','Real crocodile, scan by jtuhtan',f'60,000 triangles, {mb("croc")}','New. My pick for close up: it sleeps,\nand the snow lies on it.',C),
      ('#','Greed'),('p','greedA','A','Mimic, by golddog',f'75,000 triangles, {mb("greedA")}','Your pick. Great eye and claws,\nbut it has no mouth to bite with.',C),('p','greedB','B','Mimic, by thecore37',f'60,000 triangles, {mb("greedB")}','My pick: it opens like in our fight.\nI took the pink tongue out.',C)])
    page('out/look-3-wrath-envy.jpg',[('#','Wrath'),('p','wrathC','C','Horned helmet from 1512, scan',f'70,000 triangles, {mb("helmet")}','New. My pick: a real thing, burning inside.\nI took its glasses off.',C),('p','wrathB','B','Demon Skull, by Cyril43',f'70,000 triangles, {mb("wrathB")}','Your A is out: tagged NoAI.',C),
      ('#','Envy'),('p','envyA','A','Deep Sea Fish, by carlo-bergonzini',f'78,000 triangles, {mb("envyA")}','Your pick. The strangest shape we have.',C),('p','envyB','B','Anglerfish, by Abby_Holzworth1',f'60,000 triangles, {mb("envyB")}','Clearer: a light that lures, then teeth.\nIt already moves.',C)])
    page('out/look-4-pride-gluttony.jpg',[('#','Pride'),('p','prideA','A','Deer Thing, by shedmon',f'45,000 triangles, {mb("prideA")}','Your pick, as marble and gold. But its page\nshows no free licence any more.',(0,740)),('p','prideC','C','Elder dragon, by facerate',f'70,000 triangles, {mb("elder")}','New. My pick: marble, cracks filled with\ngold, clean licence.',C),
      ('#','Gluttony'),('p','glutA','A','Pig Demon, by Lexinator117',f'23,000 triangles, {mb("glutA")}','Your pick. It already moves.',(20,740)),('p','glutC','C','Screaming mouth, by POLYCOSM',f'50,000 triangles, {mb("scream")}','New. You walk into it. We can use both:\nthe pig is the head, this is the door.',(0,760))])
    page('out/look-5-lust.jpg',[('#','Lust'),('p','lustA','A','Arachne, by toomanydemons',f'80,000 triangles, {mb("arachne")}','The original sculpture, painted by us.\nVeiled statues are the audience.',(0,760)),('p','lustA2','','The same model, close up','From 3 million triangles to 80,000','The lost detail is baked into one 2K map.',(40,800))])
