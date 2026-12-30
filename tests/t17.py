import sys,json
from playwright.sync_api import sync_playwright as P
with P() as p:
    b=p.chromium.launch(channel='chrome'); g=b.new_context(viewport={'width':1240,'height':1000}).new_page(); g.set_default_timeout(4000); err=[]; g.on('pageerror',lambda e:err.append(str(e)))
    g.goto(sys.argv[1]); g.wait_for_timeout(600); d=g.locator('#dev'); ok=lambda n,v:print('OK ' if v else 'ECHEC',n)
    st=lambda:json.loads(g.evaluate("localStorage.getItem('folio-maquette-1')")); it=lambda i,s=None:next((x for x in (s or st())['items'] if x['id']==i),None)
    def nav(*a): g.evaluate("a=>{const b=document.createElement('button');b.dataset.a='go|'+a.join('|');document.body.append(b);b.click();b.remove()}",list(a))
    def hold():
        if g.locator('.mb').count(): return
        z=g.locator('#dev .col .row:not(.new)>button:first-child').first.bounding_box(); g.mouse.move(z['x']+8,z['y']+z['height']/2); g.mouse.down(); g.wait_for_timeout(2120); g.mouse.up(); g.wait_for_timeout(80)
    ids=lambda:g.locator('#dev .col .row[data-pk^="i|"]').evaluate_all("l=>l.map(e=>+e.dataset.pk.split('|')[2])"); R='#dev .col .row[data-pk] .ik'
    nav('bl','B02'); hold(); a=ids(); g.locator(R).nth(0).click(); g.click('.mb >> [aria-label=Descendre]'); b1=ids(); d.screenshot(path='z1.png'); ok(f'descendre {a} {b1}',b1[:2]==[a[1],a[0]] and b1[2:]==a[2:]); g.click('.mb >> [aria-label=Monter]'); g.click('.mb >> [aria-label=Monter]'); ok('monter, butee en haut',ids()==a); g.click('.mb >> [aria-label=Descendre]')
    g.click('.mb >> text=Terminé'); nav('home',''); g.reload(); g.wait_for_timeout(400); nav('bl','B02'); hold(); ok('ordre garde',ids()==b1)
    g.locator(R).nth(0).click(); g.locator(R).nth(1).click(); g.click('#rw >> text=S01'); s=st(); ok('deux vers S01, sans jour',all(it(i,s)['w']=='2027-01-04' and it(i,s)['due'] is None and it(i,s)['place']=='B02' for i in b1[:2]) and s['view']==['bl','B02']); ok('elles passent dans « Déjà planifiées »',all(g.locator(f'.plf .row[data-pk="i|c1|{i}"]').count()==1 for i in b1[:2])); d.screenshot(path='z2.png'); g.click('.mb >> text=Annuler')
    g.locator(R).nth(0).click(); g.click('#rb >> text=B03'); ok('vers B03',it(b1[0])['place']=='B03'); g.click('.mb >> text=Annuler'); ok('annuler',it(b1[0])['place']=='B02')
    g.locator(R).nth(0).click(); g.click('#rw >> text=S52'); ok('semaine passee refusee',it(b1[0])['due'] is None and 'w' not in it(b1[0]) and g.locator('.mb >> text=déjà passé').count()==1)
    g.click('.mb >> text=Terminé'); g.evaluate("l=>{const b=document.createElement('button');document.body.append(b);for(const i of l){b.dataset.a='setd|'+i+'|W2026-12-28';b.click()}b.remove()}",[3,4,20]); nav('week','2026-12-28'); hold(); w=ids(); g.locator('#dev .row[data-pk^="i|"] .ik').first.click(); g.click('.strip >> text=jeu. 31'); ok('semaine : vers jeudi',it(w[0])['due']=='2026-12-31' and w[0] not in ids()); w=ids(); g.locator('#dev .row[data-pk="i|c1|%d"] .ik'%w[0]).click(); g.click('#rb >> text=B04'); q=it(w[0]); ok('semaine vers backlog : sans date',q['place']=='B04' and q['due'] is None and w[0] not in ids()); w=ids(); g.locator('#dev .row[data-pk="i|c1|%d"] .ik'%w[0]).click(); du=it(w[0])['w']; g.click('#rp >> text=P03'); q=it(w[0]); ok('vers projet : garde sa date',q['place']=='P03' and q['w']==du)
    nav('home',''); hold(); n=json.dumps(st()['shelf']); q=g.locator('.row.hm[data-pk^="i|"]').first; k=int(q.get_attribute('data-pk').split('|')[2]); q.locator('.ik').click(); g.click('#rp >> text=P04'); ok('de l’accueil vers un projet, l’autre carnet intact',it(k)['place']=='P04' and json.dumps(st()['shelf'])==n)
    g.locator('.row[data-pk^="m|"] .ik').first.click(); g.click('#rw >> text=S01'); ok('reunion deplacee',any(m['d']=='2027-01-04' for m in st()['meets'])); d.screenshot(path='z3.png')
    bb=g.evaluate("()=>{const f=document.querySelector('.mb').getBoundingClientRect();return [...document.querySelectorAll('.mb>*')].every(e=>{const r=e.getBoundingClientRect();return r.right<=f.right+1&&r.height<60})"+"}"); ok('bandeau sur une ligne',bb)
    g.click('.mb >> text=Terminé'); nav('day','2026-12-28'); hold(); g.locator(R).first.click(); d.screenshot(path='z4.png'); print('erreurs',err)
