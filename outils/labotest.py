import asyncio,json,copy
from playwright.async_api import async_playwright
D=json.load(open('/home/claude/labo/labo.json'))
H=copy.deepcopy(D);import random;random.seed(1);h=H['h'][0]
def mu(l):return[''.join(random.choice('ABCDE') if random.random()<.15 else c for c in s) for s in l]
H['h']=[{**h,'t':h['t']-(5-i)*3600000,'2':mu(h['2']),'3':mu(h['3']),'b10':-.2+i*.03} for i in range(5)]+[h];H['cyc']=6
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']);err=[]
        for n,w,hh in[x for x in[('grand',1440,900),('tab',820,1180),('tel',375,780)] if x[0] in __import__('sys').argv[1:]]:
            c=await b.new_context(viewport={'width':w,'height':hh},service_workers='block');g=await c.new_page();g.on('pageerror',lambda e:err.append(str(e)[:300]))
            async def rt(r):
                u=r.request.url
                if 'labo.json' in u:return await r.fulfill(status=200,content_type='application/json',headers={'access-control-allow-origin':'*'},body=json.dumps(H))
                if u.startswith('http://localhost'):return await r.continue_()
                await r.abort()
            await g.route('**/*',rt);await g.goto('http://localhost:8123/');await g.wait_for_timeout(4000)
            S=lambda k:g.screenshot(path=f'/home/claude/labo/a-{n}-{k}.png')
            J=lambda q:g.evaluate("q=>document.querySelector('#laboH').shadowRoot.querySelector(q).click()",q)
            if n!='grand':await g.click('.tabs [data-tab=terminal]');await g.wait_for_timeout(1200);await S('entree');await g.click('.lab')
            else: await g.click('#pBar [data-tab=labo]')
            await g.wait_for_timeout(8000);await S('vue')
            for a in 'centre cherche teste recolte analyse classe news point apprend'.split():
                await J(f'[data-a={a}]');await g.wait_for_timeout(700)
                t=await g.evaluate("document.querySelector('#laboH').shadowRoot.querySelector('#x').innerText");bad=[x for x in('undefined','NaN','null','Infinity')if x in t];print(n,a,len(t),bad)
                if n=='grand' or a in('point','classe'):await g.wait_for_timeout(1800);await S(a)
            await J('#sty [data-st="2"]');await g.wait_for_timeout(1500);await S('scalp');await J('[data-a=classe]');await g.wait_for_timeout(300);await J('#x .va');await g.wait_for_timeout(3500);await S('case');print('deborde',await g.evaluate("(r=>[...r.querySelectorAll('#d *')].filter(e=>e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).display!='inline'||e.getBoundingClientRect().right>r.querySelector('#d').getBoundingClientRect().right+1).map(e=>e.tagName+e.className).slice(0,5))(document.querySelector('#laboH').shadowRoot)"))
            await J('#fe');await J('[data-z=h]');await g.wait_for_timeout(4500);await S('dessus')
            await J('#jo');await g.wait_for_timeout(12000);print(await g.evaluate("(r=>[r.querySelector('#cn').textContent,r.querySelector('#jo').textContent])(document.querySelector('#laboH').shadowRoot)"))
            print(n,await g.evaluate("[document.documentElement.scrollWidth-innerWidth,document.documentElement.scrollHeight-innerHeight]"))
            await g.click('#pBar [data-tab=accueil]' if n=='grand' else '.tabs [data-tab=accueil]');await g.wait_for_timeout(1500);await S('retour');await c.close()
        print(list(dict.fromkeys(err))[:6])
asyncio.run(main())
