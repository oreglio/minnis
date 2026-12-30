# Bouton Date ▾ du mode Déplacer, depuis aujourd’hui, un autre jour, une semaine, une liste et l’accueil
import sys,json
from playwright.sync_api import sync_playwright as P
with P() as p:
    g=p.chromium.launch(channel='chrome').new_context(viewport={'width':1240,'height':1000}).new_page(); g.set_default_timeout(4000); err=[]; g.on('pageerror',lambda e:err.append(str(e))); g.goto(sys.argv[1]); g.wait_for_timeout(600)
    ok=lambda n,v,d='':print('OK ' if v else 'ECHEC',n,'' if v else d); st=lambda:json.loads(g.evaluate("localStorage.getItem('folio-maquette-1')")); it=lambda i:next(x for x in st()['items'] if x['id']==i)
    def nav(*a): g.evaluate("a=>{const b=document.createElement('button');b.dataset.a='go|'+a.join('|');document.body.append(b);b.click();b.remove()}",list(a))
    D=lambda t:g.locator('.dg button').get_by_text(t,exact=True).click(); R='.row[data-pk^="i|c1|"]'; day=lambda t:(g.click('.dk'),g.click('.pop >> text=›'),g.click('.pop >> text=›'),D(t)); h2=lambda:g.locator('h2').inner_text()
    k=10
    g.evaluate("l=>{const b=document.createElement('button');document.body.append(b);for(const i of l){b.dataset.a='setd|'+i+'|W2026-12-28';b.click()}b.remove()}",[3])
    for v in (('day','2026-12-28'),('day','2026-12-30'),('week','2026-12-28'),('bl','B02'),('proj','P02'),('home','')):
        nav(*v); g.locator('.ed').count() and g.click('.ed'); r=g.locator(R).first; i=int(r.get_attribute('data-pk').split('|')[2]); r.locator('.ik').click(); k+=1; day(str(k)); ok(f'depuis {v}',it(i)['due']==f'2027-02-{k}' and g.locator('.mb').count()==1 and g.locator('.pop').count()==0,it(i))
    nav('day','2026-12-28'); g.locator('.ed').count() and g.click('.ed'); r=g.locator(R); r.nth(0).locator('.ik').click(); r.nth(1).locator('.ik').click(); g.mouse.move(*[g.locator('.dl').bounding_box()[q]+20 for q in 'xy']); g.mouse.wheel(800,0); g.wait_for_timeout(300); g.locator('#dev').screenshot(path='w1.png'); g.click('.dk'); g.locator('#dev').screenshot(path='w2.png'); ok('jours passes non proposes',g.locator('.dg button').count()==4); g.click('.pop >> text=Fermer'); ok('fermer garde la selection',g.locator('.row.pk').count()==2); day('20'); ok('deux lignes',sum(x.get('due')=='2027-02-20' for x in st()['items'])==2); g.click('.mb >> text=Annuler'); ok('annuler',sum(x.get('due')=='2027-02-20' for x in st()['items'])==0)
    day('16'); ok('sans selection : ouvre le jour, reste en mode Déplacer','Mardi 16' in h2() and g.locator('.mb').count()==1,h2()); g.click('.dk'); ok('le calendrier s ouvre sur ce mois','février' in g.locator('.pop').inner_text()); print('erreurs',err)
