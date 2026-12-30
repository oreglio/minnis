# Une seule sélection dans Tâches (toucher, lasso, Déplacer) ; type d’une fiche
import sys,json
from playwright.sync_api import sync_playwright as P
with P() as p:
    g=p.chromium.launch(channel='chrome').new_context(viewport={'width':1240,'height':1000}).new_page(); g.set_default_timeout(4000); err=[]; g.on('pageerror',lambda e:err.append(str(e))); g.goto(sys.argv[1]); g.wait_for_timeout(600)
    m=g.mouse; ok=lambda n,v,d='':print('OK ' if v else 'ECHEC',n,'' if v else d); st=lambda:json.loads(g.evaluate("localStorage.getItem('folio-maquette-1')")); it=lambda i:next(x for x in st()['items'] if x['id']==i)
    def act(a): g.evaluate("a=>{const b=document.createElement('button');b.dataset.a=a;document.body.append(b);b.click();b.remove()}",a)
    def tour(i,j):
        r=[g.locator('.row.all .ik :is(svg,.tw)').nth(k).bounding_box() for k in (i,j)]; x0=min(q['x'] for q in r)-8; x1=max(q['x']+q['width'] for q in r)+8; y0=r[0]['y']-4; y1=r[1]['y']+r[1]['height']+4
        m.move(x0,y0); m.down(); [m.move(a,b,steps=8) for a,b in ((x1,y0),(x1,y1),(x0,y1),(x0,y0+3))]; m.up(); g.wait_for_timeout(100)
    E=lambda:tuple(g.evaluate("()=>[document.querySelectorAll('.row.sel').length,document.querySelectorAll('.row.pk').length,+(document.querySelector('.mb b')?.innerText.match(/^(\\d+) choisie/)?.[1]||0),+(document.querySelector('.bar').innerText.match(/^(\\d+) sélectionnée/)?.[1]||0)]")); L='.nb [aria-label^="Lasso"]'; IK='.row.all .ik'; tap=lambda i,s=IK:(g.locator(s).nth(i).click(),g.wait_for_timeout(100))
    def chk(n,e): v=E(); ok(n,v==e,v)
    ids=lambda s:g.locator(s+' .ik').evaluate_all("l=>l.map(b=>+b.dataset.a.split('|').at(-1))")
    act('go|all|'); g.click(L); tour(0,1); chk('lasso',(2,0,0,2)); tap(3); chk('toucher en ajoute',(3,0,0,3)); tap(0); chk('toucher en retire',(2,0,0,2))
    g.click('.tabs >> text=Déplacer'); chk('Déplacer reprend la même sélection',(0,2,2,0)); g.locator('#dev').screenshot(path='un1.png'); tour(4,5); chk('lasso en ajoute',(0,4,4,0)); tap(4,'.row.all .mt'); chk('le rond en retire',(0,3,3,0)); g.click('.bar >> text=Tout sélectionner'); v=E(); ok('tout sélectionner : une seule sélection',v[0]==v[3]==0 and v[2]>3,v); g.click('.mb >> text=Terminé'); chk('Terminé vide tout',(0,0,0,0))
    # destinations directes depuis la sélection
    act('go|all|'); g.click(L); tour(0,1); l=ids('.row.sel'); ok('destinations encadrées',g.locator('#rw .dst').count()>5); g.click('#rp >> text=P03'); ok('vers P03, sans quitter Tâches',all(it(i)['place']=='P03' for i in l) and st()['view'][0]=='all' and '2 déplacées' in g.locator('.sub').inner_text(),g.locator('.sub').inner_text()); chk('puis plus rien de choisi',(0,0,0,0)); g.click('.sub >> text=Annuler'); ok('annuler',not all(it(i)['place']=='P03' for i in l))
    tap(0); i=ids('.row.sel')[0]; g.click('#rw >> text=S52'); ok('semaine passée : refusé, sélection gardée','déjà passé' in g.locator('.mb b').inner_text() and E()[0]==1,E()); g.click('.mb >> text=OK'); g.click('#rw >> text=S02'); ok('vers S02',it(i).get('w')=='2027-01-11',it(i)); g.click('#rw >> text=S02'); ok('sans sélection, la barre navigue',st()['view'][0]=='week')
    print('erreurs',err)
