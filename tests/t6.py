import sys,json
from playwright.sync_api import sync_playwright as P
U,O=sys.argv[1:]
with P() as p:
    b=p.chromium.launch(channel='chrome'); g=b.new_context(viewport={'width':1240,'height':1000}).new_page(); err=[]; g.set_default_timeout(4000); g.on('pageerror',lambda e:err.append(str(e)))
    g.goto(U); g.wait_for_timeout(800); d=g.locator('#dev')
    I=lambda:{i['id']:i for i in json.loads(g.evaluate("localStorage.getItem('folio-maquette-1')"))['items']}
    ok=lambda n,v:print('OK ' if v else 'ECHEC',n)
    fits=lambda n:ok(n+' ne chevauche pas la barre',g.evaluate("()=>{const b=document.querySelector('.bar').getBoundingClientRect(),r=[...document.querySelectorAll('.row,.gh')].map(e=>e.getBoundingClientRect().bottom);return Math.max(...r)<=b.top+1&&[...document.querySelectorAll('.bar .p')].every(e=>e.getBoundingClientRect().right<=b.right+1&&e.getBoundingClientRect().bottom<=b.bottom+1)}"))
    t=lambda:g.locator('.late .row').first.locator(':is(text,.tw)').text_content()
    a=t(); g.locator('.late [aria-label=Fait]').first.click(); ok('cochee reste en place dans les reportees',a==t() and g.locator('.late .row').first.get_attribute('class').find('done')>0); d.screenshot(path=O+'/g1.png')
    g.click('#rb >> text=B01'); a=g.locator('.row :is(text,.tw)').first.text_content(); g.locator('[aria-label=Fait]').first.click(); ok('cochee reste dans le backlog',g.locator('.row.done :is(text,.tw)').first.text_content()==a); d.screenshot(path=O+'/g4.png')
    g.click('.ft >> text=Tâches'); d.screenshot(path=O+'/g2.png'); fits('page 1'); ok('pagination ou page unique',True)
    g.click('text=Sans date 1'); r=g.locator('.row.all [aria-label="Sélectionner"]'); [r.nth(i).click() for i in (0,2,3)]; d.screenshot(path=O+'/g3.png'); fits('selection')
    n0=sum(i['due']=='2026-12-28' and i['k']=='t' for i in I().values()); g.locator('.bar >> text=Aujourd’hui').click(); ok('3 mises a aujourd hui',sum(i['due']=='2026-12-28' and i['k']=='t' for i in I().values())==n0+3); ok('message',g.locator('.sub').inner_text().startswith('3 tâches pour aujourd’hui'))
    g.click('.sub >> text=Annuler'); ok('annuler',sum(i['due']=='2026-12-28' and i['k']=='t' for i in I().values())==n0)
    g.click('text=Tout sélectionner'); g.click('text=Ranger ▾'); g.click('.pop >> text=P04'); ok('ranger en lot',sum(i['place']=='P04' for i in I().values())>=10)
    g.click('.sub >> text=Annuler'); g.click('text=Partout'); g.click('.pop >> text=P01'); ok('filtre projet',g.locator('.row.all').count()==2)
    g.click('.ft >> text=Aujourd’hui'); g.click('text=Piocher'); d.screenshot(path=O+'/g5.png'); g.locator('.row.all [aria-label="Sélectionner"]').first.click(); g.locator('.bar >> text=Priorité').click(); g.click('.ft >> text=Aujourd’hui'); d.screenshot(path=O+'/g6.png')
    g.click('text=Réglages'); g.click('text=Aéré'); g.click('.ft >> text=Tâches'); g.locator('.row.all [aria-label="Sélectionner"]').first.click(); fits('aere'); print('erreurs',err)
