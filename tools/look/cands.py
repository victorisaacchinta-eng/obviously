W,H=1080,800
MB=dict(sat=0,tint='#eceef2',detail='marb',dScale=.16,dN=.2,dC=.35,gold=1,dirt=.75,dirtCol='#2a2723',wear=.15,wearCol='#ffffff',frost=.25,snow=.95,low=1.2)
C={
 'slothA':dict(f='slothA',S=40,x=6,z=-52,ry=2.75,bury=.04,mound=[22,1.5],o=dict(sat=.25,val=1.5,tint='#a9b6c8',detail='marb',dScale=.12,dN=.6,dC=.7,dirt=.5,wear=.3,frost=.35,snow=.55,low=3,glowCol='#8fd0ff',glow=.0),lights=[]),
 'slothC':dict(f='croc',S=24,x=1.9,z=-27,ry=-.98,rx=.04,bury=.17,mound=[14,1.2],o=dict(sat=.45,val=1.9,tint='#c6c9c4',bump=1.05,con=1.5,detail='rust',dScale=.9,dN=.45,dC=.25,dirt=.55,wear=.35,wearCol='#aeb9c4',frost=.12,snow=.5,low=1.6),lights=[]),
 'greedA':dict(f='greedA',S=11.5,x=2.6,z=-22,ry=-.22,bury=.07,mound=[8,.7],o=dict(sat=.42,val=.85,tint='#d9c9b2',detail='rust',dScale=.3,dN=.35,dC=.35,dirt=.85,wear=.45,wearCol='#b79a6a',frost=.45,snow=.95,low=.9,glowCol='#ffb347',glow=1.6),lights=[[0,3,6,'#ffab3d',55,16]]),
 'greedB':dict(f='greedB',S=9.5,x=2.6,z=-21,ry=-.4,bury=.08,mound=[8,.7],o=dict(sat=.5,val=.62,tint='#d8b79a',detail='rust',dScale=.3,dN=.45,dC=.5,dirt=.95,dirtCol='#120a07',wear=.5,wearCol='#c8a467',frost=.2,snow=.25,low=.9),lights=[[0,3.6,.6,'#ffab3d',190,14],[-1.5,1,5.5,'#ffab3d',25,10]]),
 'wrathC':dict(f='helmet',S=12.5,x=2.4,z=-23,bury=.16,ry=-.16,mound=[8,.9],o=dict(tint='#6b6e73',rough=.42,metal=.9,detail='rust',dScale=.35,dN=.55,dC=.8,dirt=.9,wear=.8,wearCol='#c3c9cf',frost=.4,snow=.9,low=1.2),lights=[[0,3.6,.2,'#ff4a1c',230,14]]),
 'wrathB':dict(f='wrathB',S=13,x=2.4,z=-23,bury=.14,ry=-.2,mound=[8,.9],o=dict(sat=.45,val=.8,tint='#dcd6cc',dirt=.9,wear=.35,frost=.4,snow=.9,low=1.2),lights=[[0,4.4,.6,'#ff4a1c',260,13]]),
 'wrathD':dict(f='dragonsky',S=14,x=2.8,z=-24,bury=.06,ry=-.42,mound=[8,.9],o=dict(sat=.35,val=.55,tint='#b9a79b',detail='rust',dScale=.35,dN=.5,dC=.7,dirt=.9,wear=.6,wearCol='#a9a49c',frost=.35,snow=.6,low=1),lights=[[-1.2,1.2,7.5,'#ff4a1c',70,12]]),
 'envyA':dict(f='envyA',S=24,x=3.4,z=-29,ry=-.5,bury=.12,mound=[11,.6],o=dict(sat=.5,val=1.5,tint='#a9bdb0',roughMul=.55,dirt=.6,wear=.3,wearCol='#93b8a0',frost=.3,snow=.75,low=.9,glowCol='#6dffa0',glow=2.6),lights=[[-3.6,5.5,9.5,'#5fe07a',120,20]]),
 'envyB':dict(f='envyB',S=14,x=2.8,z=-24,ry=-.65,bury=.05,mound=[8,.7],o=dict(sat=.45,val=.9,tint='#a4c4b2',roughMul=.6,dirt=.8,wear=.3,wearCol='#93b8a0',frost=.35,snow=.85,low=1,glowCol='#6dffa0',glow=2.4),lights=[[-4.6,7.4,5.6,'#5fe07a',150,18]]),
 'prideA':dict(f='prideA',S=22,x=4.6,z=-25,ry=-.62,bury=.49,mound=[9,1],o={**MB,'val':4.2},lights=[]),
 'prideC':dict(f='elder',S=15,x=4,z=-24,ry=-.72,rx=.34,bury=.32,mound=[10,1],o=dict(MB,rough=.36,glowCol='#ffc060',glow=0),lights=[]),
 'glutA':dict(f='glutA',S=18.5,x=3,z=-24,ry=-.45,bury=.44,mound=[8,1],o=dict(sat=.72,val=.85,tint='#e2cfc6',roughMul=.8,dirt=.75,dirtCol='#1c0c0a',wear=.15,frost=.35,snow=.85,low=1.4),lights=[[-4,2.5,9,'#ff9a6a',60,16]]),
 'glutC':dict(f='scream',S=12.5,x=2.8,z=-24,ry=-.1,rx=-.1,bury=.06,y=.4,cliff=-13.4,mound=[14.6,13.4],o=dict(tint='#a29a92',rough=.7,detail='rust',dScale=.22,dN=.7,dC=.35,dirt=1,dirtCol='#1a0b09',wear=.2,frost=.35,snow=.95,low=1.6,regs=[['#ffffff',1,0],['#ffffff',1,0],['#ffffff',1,0],['#d8c9a8',.6,0],['#9c3f38',.45,0],['#ffffff',1,0]]),lights=[[0,4.2,-2.6,'#ff5a3a',34,8]],
   ),
 'lustA':dict(f='arachne',S=10.2,x=2.9,z=-20.5,ry=-.28,bury=.03,mound=[8,.5],o=dict(rough=.42,dirt=.7,dirtCol='#0d0a10',wear=.3,wearCol='#b8bcc8',frost=.12,snow=.22,low=.5,arach=True,regs=[['#23232c',.55,.2],['#2a2027',.45,.15],['#a8968e',1.05,0],['#4a4648',.9,0],['#d9a441',.6,1],['#3d0813',1.0,0]]),lights=[[-2.4,1.2,6,'#ffb070',46,18],[-2.2,8.0,4.6,'#ffb48a',20,8]],
   more="const q=await S.model('vestal',{tint:'#dcd8d0',rough:.45,dirt:.3,wear:0,dirtCol:'#3a3838',frost:0,snow:.35,low:.25}); for(const [a,c,ry] of [[-7.2,8.5,-2.5],[-4.6,5.2,-2.7],[6.2,7.6,2.4],[7.6,4.2,2.6],[-9.4,4.6,-2.2],[9.6,8.8,2.1]]){ const o=q.clone(); o.scale.setScalar(2.3); o.position.set(x+a,S.H(x+a,z+c)+1.02,z+c); o.rotation.y=ry; S.s.add(o); extra.push(o)}"),
}
C['lustA2']=dict(C['lustA'],cam=[-1.2,3.0,-9.4,2.3,6.9,-19,34])

CL=dict(sat=.75,val=.8,dirt=.6,wear=.12,frost=.12,snow=.16,low=.05,skin='1',regs=[['#ffffff',1,0]]*5+[['#f0d2bd',1,0]])
C['you1']=dict(f='knight',S=1.84,x=-.2,z=-9,ry=.28,bury=.012,mound=[6,0],o=dict(sat=.55,val=.75,roughMul=1.15,dirt=.85,wear=.6,wearCol='#b8bcc0',frost=.35,snow=.6,low=.12),lights=[],cam=[-.6,1.25,-5.2,-.35,.95,-9,31],
  more="S.seen(false); extra.push(...await S.cloak('#3d332c',x,z,.28,.03),...await S.lamp(-1.05,-9.15,7))")
C['you2']=dict(f='you3',S=1.86,x=-.2,z=-9,ry=.28,bury=.012,mound=[6,0],o=dict(CL,tint='#b9ada2',brow='you'),lights=[],cam=[-.6,1.25,-5.2,-.35,.95,-9,31],
  more="S.seen(false); extra.push(...await S.cloak('#3d332c',x,z,.28,-.03),...await S.lamp(-1.05,-9.15,7))")
C['neri']=dict(f='neri2',S=1.24,x=-.15,z=-9,ry=.12,bury=.012,mound=[6,0],o=dict(CL,tint='#d04a3c',val=1.0,brow='neri'),lights=[],cam=[-.45,.9,-6.45,-.3,.62,-9,31],
  more="S.seen(false); extra.push(...await S.lamp(-.72,-9.1,4.5))")
C['valley']=dict(f='elder',S=118,x=62,z=-285,ry=-.5,rx=.3,bury=.2,mound=[60,6],o=dict(tint='#8b97a8',rough=.6,frost=.4,snow=.8,dirt=.5,rim=2.2),lights=[],cam=[4.5,7.2,11,1.5,6.4,-40,44],
  more="S.seen(true); const add=async(f,S_,X,Z,ry,bury,rx=0)=>{ const q=await S.model(f,{sat:.3,val:.7,tint:'#a6b0be',rough:f=='arachne'||f=='helmet'?.6:undefined,frost:.4,snow:.7,dirt:.5,rim:2.2}); q.rotation.order='YXZ'; q.rotation.set(rx,ry,0); q.scale.setScalar(S_); const b=new S.THREE.Box3().setFromObject(q); q.position.set(X,S.H(X,Z)-b.min.y-(b.max.y-b.min.y)*bury,Z); S.s.add(q); extra.push(q) }; await add('wrathB',62,118,-215,-.7,.16); await add('arachne',84,-78,-262,.35,.05); await add('envyB',70,-190,-215,.7,.12); await add('prideA',120,-8,-330,.2,.45); await add('croc',74,26,-150,-.9,.3)")
