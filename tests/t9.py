import sys,json
from playwright.sync_api import sync_playwright as P
with P() as p:
    b=p.chromium.launch(channel='chrome'); g=b.new_context(viewport={'width':1240,'height':1000}).new_page(); err=[]; g.set_default_timeout(4000); g.on('pageerror',lambda e:err.append(str(e)))
    g.goto(sys.argv[1]); g.wait_for_timeout(700)
    def nav(*a): g.evaluate("a=>{const b=document.createElement('button');b.dataset.a='go|'+a.join('|');document.body.append(b);b.click();b.remove()}",list(a))
    L=lambda:g.evaluate("()=>[...document.querySelectorAll('#dev .row')].filter(r=>r.querySelector('[data-a^=\"chk\"]')).map(r=>r.querySelector('[data-a^=\"chk\"]').dataset.a+(r.querySelector('.bx').classList.contains('on')?' x':''))")
    n=0;bad=[]
    for v in (('day','2026-12-28'),('list','2026-12-28'),('day','2026-12-30'),('day','2027-01-05'),('day','2026-12-24'),('day','2026-12-22'),('week','2026-12-28'),('week','2027-01-04'),('week','2026-12-21'),('rev','2026-12-21'),('all',''),('meet','m1'),('bl','B01'),('bl','B02'),('proj','P01'),('proj','P02'),('proj','P03')):
        g.click('text=Recommencer la démo'); nav(*v); ids=[x.split(' ')[0] for x in L() if not x.endswith('x')]
        for a in dict.fromkeys(ids):
            g.click('text=Recommencer la démo'); nav(*v); o=[x.split(' ')[0] for x in L()]; g.evaluate("a=>document.querySelector(`#dev [data-a='${a}']`).click()",a); q=L(); n+=1
            if a+' x' not in q or [x.split(' ')[0] for x in q]!=o: bad.append((v,a,o,q))
    print(n,'cases cochees, defauts :',bad); print('ECHEC' if bad or not n else 'OK','cases')
    g.click('text=Recommencer la démo'); nav('day','2026-12-30'); g.locator('#dev [aria-label=Fait]').first.click(); g.locator('#dev').screenshot(path='j.png'); print('erreurs',err)
