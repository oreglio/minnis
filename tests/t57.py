# La barre des semaines s’ouvre sur celle en cours ; les précédentes en faisant défiler
import sys,json
from playwright.sync_api import sync_playwright as P
with P() as p:
    g=p.chromium.launch(channel='chrome').new_context(viewport={'width':1240,'height':1654}).new_page(); g.set_default_timeout(4000); err=[]; g.on('pageerror',lambda e:err.append(str(e))); g.goto(sys.argv[1]); g.wait_for_timeout(500)
    ok=lambda n,c,x='':print('OK' if c else 'ECHEC',n,'' if c else x)
    act=lambda a:g.evaluate("a=>{const b=document.createElement('button');b.dataset.a=a;document.body.append(b);b.click();b.remove()}",a)
    v=lambda:g.evaluate("(()=>{const w=document.getElementById('rw'),r=w.getBoundingClientRect();return [...w.children].filter(e=>{const q=e.getBoundingClientRect();return q.height&&q.top>=r.top-1&&q.bottom<=r.bottom+1}).map(e=>e.textContent)})()")
    up=lambda n=-200:(g.evaluate("n=>{document.getElementById('rw').scrollTop+=n}",n),g.wait_for_timeout(60))
    ok('à l’ouverture : la semaine en cours en premier',v()[0]=='S53',v()); g.screenshot(path='sem.png'); up(-9999); a=v(); ok('les précédentes sont au-dessus',a and a[0]!='S53' and g.locator('#rw button').first.inner_text()==a[0],a)
    g.locator('#rw button').nth(1).click(); ok('ouvrir une semaine passée : la barre ne bouge pas',v()==a,(a,v())); act('go|all|'); ok('ni en changeant de page',v()==a,v())
    act('go|day|2026-12-28'); ok('Aujourd’hui : retour à la semaine en cours',v()[0]=='S53',v()); up(); act('go|home|'); b=v(); g.reload(); g.wait_for_timeout(500); ok('à la réouverture aussi',b[0]!='S53' and v()[0]=='S53',(b,v()))
    act('go|day|2026-12-28'); act('foc'); [e.click() for e in g.locator('[data-a^="fot|"]').all()[:1]]; act('foe'); act('ulgo'); hid=not g.locator('#rw').is_visible(); act('go|all|'); ok('après l’Ultrafocus aussi',hid and v()[0]=='S53',(hid,v()))
    print('erreurs',err)
