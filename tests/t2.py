import sys,json
from playwright.sync_api import sync_playwright as P
U,O=sys.argv[1:]
with P() as p:
    b=p.chromium.launch(channel='chrome'); g=b.new_context(viewport={'width':1240,'height':1000}).new_page(); err=[]; g.set_default_timeout(5000)
    g.on('pageerror',lambda e:err.append(str(e)))
    g.goto(U); g.wait_for_timeout(1000); d=g.locator('#dev')
    st=lambda:json.loads(g.evaluate("localStorage.getItem('folio-maquette-1')"))
    def ok(n,v): print('OK ' if v else 'ECHEC',n)
    def shot(n):
        d.screenshot(path=f'{O}/{n}.png')
        o=g.evaluate("""()=>{const c=document.querySelector('.col').getBoundingClientRect();return [...document.querySelectorAll('.col *')].filter(e=>!e.closest('svg')||e.matches('svg.zone')).filter(e=>{const r=e.getBoundingClientRect();return r.height&&(r.bottom>c.bottom+2||r.right>c.right+3)}).slice(0,3).map(e=>e.className+':'+e.textContent.slice(0,20))}"""); ok(n+' tient dans la page '+str(o),not o)
    def nav(*a): g.evaluate("a=>{const b=document.createElement('button');b.dataset.a='go|'+a.join('|');document.body.append(b);b.click();b.remove()}",list(a))
    def scrib(z,w=90):
        x,y=z['x']+10,z['y']+z['height']/2; m=g.mouse; m.move(x,y); m.down(); [m.move(x+i*w/14,y+(-6 if i%2 else 6)) for i in range(1,14)]; m.up()
    shot('d1')
    v=lambda:g.evaluate("(()=>{const w=document.getElementById('rw'),r=w.getBoundingClientRect(),f=[...w.children].filter(e=>{const q=e.getBoundingClientRect();return q.top>=r.top-1&&q.bottom<=r.bottom+1});return f[0].textContent+'-'+f.at(-1).textContent})()")
    a=v(); bb=g.locator('#rw').bounding_box(); g.mouse.move(bb['x']+10,bb['y']+50); g.mouse.wheel(0,400); g.wait_for_timeout(400); q=v(); ok(f'semaines defilent {a} -> {q}',a!=q)
    g.locator('#rw .p').nth(25).click(); ok('position gardee '+v(),v()!=a)
    nav('day','2026-12-28'); scrib(g.locator('svg[data-new^="p|"]').first.bounding_box()); g.wait_for_timeout(1600); ok('priorite ecrite',st()['items'][-1]['pri'])
    g.click('#rp >> text=+'); scrib(g.locator('svg[data-name]').bounding_box(),200); g.screenshot(path=f'{O}/nom.png'); g.click('text=Enregistrer'); ok('projet ajoute',st()['view']==['proj','P05']); shot('p05')
    nav('item','2'); shot('fiche'); g.click('.one >> text=▾ >> nth=1'); d.screenshot(path=f'{O}/popup.png'); g.click('.pop >> text=P03'); ok('range via popup',[i['place'] for i in st()['items'] if i['id']==2]==['P03'])
    g.click('.one >> text=▾ >> nth=1'); g.click('text=Nouvelle liste'); scrib(g.locator('svg[data-name]').bounding_box()); g.click('text=Enregistrer'); ok('nouvelle liste + rangement',[i['place'] for i in st()['items'] if i['id']==2]==['B05'])
    g.click('aside >> text=Passer au lendemain'); shot('d2'); g.click('text=Trier'); shot('tri')
    r=g.locator('.tri'); r.nth(1).locator('text=Fait').click(); r.nth(2).locator('text=Lundi').click(); ids=[i for i in st()['items']]; g.click('text=Valider')
    s=st(); ok('tri applique',sum(i.get('done')=='2026-12-29' for i in s['items'])==1 and sum(i['due']=='2027-01-04' for i in s['items'])==1 and not any(i['due'] and i['due']<'2026-12-29' and not i.get('done') and i['k']=='t' for i in s['items'])); shot('d3')
    g.click('aside >> text=Passer au lendemain'); g.click('text=Tout garder'); ok('tout garder',g.locator('.late').count()==0)
    nav('list','2026-12-30'); shot('liste'); nav('cfg',''); g.click('text=Aéré'); g.click('aside >> text=Passer au lendemain'); shot('aere')
    nav('meet','m2'); g.click('text=Entourer'); t=g.locator('svg[data-z=m2] text').first.bounding_box(); g.mouse.click(t['x']+40,t['y']+t['height']/2); g.click('.sheet [data-a^="pick|"]'); g.click('.pop >> text=P02'); d.screenshot(path=f'{O}/feuille.png'); g.click('.sheet >> text=Créer'); ok('entourer + popup',st()['items'][-1]['place']=='P02')
    ok('aucune erreur '+str(err),not err)
