import asyncio,sys,json,time
from playwright.async_api import async_playwright
sys.path.insert(0,'/home/claude/look')
from cands import C,W,H
async def m(names,scale,out):
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        pg=await b.new_page(viewport={'width':int(W*scale),'height':int(H*scale)}); pg.set_default_timeout(400000); pg.on('pageerror',lambda e:print('ERR',str(e)[:400],flush=True)); pg.on('console',lambda c:print('LOG',c.text[:900],flush=True) if c.type in('error','warning') and 'GPU stall' not in c.text else None)
        t=time.time(); await pg.goto('http://localhost:5330/look.html'); await pg.wait_for_function('window.ready'); await pg.evaluate('o=>build(o)',dict(chapel=True)); print('built',round(time.time()-t,1),flush=True)
        for n in names:
            t=time.time(); r=await pg.evaluate('c=>show(c)',C[n]); a=await pg.evaluate('draw()'); await pg.screenshot(path=f'/home/claude/look/{out}/{n}.png'); print(n,r,'scene tris',a,round(time.time()-t,1),flush=True)
        await b.close()
asyncio.run(m(sys.argv[3:],float(sys.argv[2]),sys.argv[1]))
