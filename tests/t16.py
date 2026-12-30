import sys,json
from playwright.sync_api import sync_playwright as P
part=sys.argv[3]
V=[('home',''),('day','2026-12-28'),('list','2026-12-28'),('week','2026-12-28'),('all',''),('bl','B02'),('proj','P02'),('proj','P01'),('meet','m1'),('rev','2026-12-21')]
with P() as p:
    b=p.chromium.launch(channel='chrome'); g=b.new_context(viewport={'width':1240,'height':1000}).new_page(); g.set_default_timeout(4000); err=[]; g.on('pageerror',lambda e:err.append(str(e)))
    g.goto(sys.argv[1]); g.wait_for_timeout(600); d=g.locator('#dev'); ok=lambda n,v:print('OK ' if v else 'ECHEC',n)
    st=lambda:json.loads(g.evaluate("localStorage.getItem('folio-maquette-1')"))
    cnt=lambda s:sum(len(x['items'])+len(x['meets']) for x in [s,*s['shelf'].values()])
    def nav(*a): g.evaluate("a=>{const b=document.createElement('button');b.dataset.a='go|'+a.join('|');document.body.append(b);b.click();b.remove()}",list(a))
    def hold():
        z=g.locator('#dev .col .row:not(.new)>button:first-child').first.bounding_box(); g.mouse.move(z['x']+8,z['y']+z['height']/2); g.mouse.down(); g.wait_for_timeout(2120); g.mouse.up(); g.wait_for_timeout(80)
    RM='#dev .col .row>button[aria-label=Supprimer]'
    if part!='z':
        for v in V[int(part)::3]:
            nav(*v); q0=json.dumps(st()['items'])+json.dumps(st()['shelf']); n=g.locator('#dev .col .row:not(.new)>button:first-child').count(); hold(); same=q0==json.dumps(st()['items'])+json.dumps(st()['shelf'])
            a=g.locator(RM).count(); ids=g.locator(RM).evaluate_all('l=>l.map(e=>e.dataset.a)'); c=cnt(st()); g.locator(RM).first.click(); c1=cnt(st()); gone=ids[0] not in g.locator(RM).evaluate_all('l=>l.map(e=>e.dataset.a)')
            if v[0] in('home','day'): d.screenshot(path=f'y{v[0]}.png')
            g.click('.mb >> text=Annuler'); c2=cnt(st()); g.click('.mb >> text=Terminé'); ok(f'{v} : {a} supprimables sur {n}',a==n and n>0 and same and gone and c1==c-1 and c2==c and g.locator(RM).count()==0 and g.locator('.ft >> text=Accueil').count()==1)
    else:
        nav('home',''); hold(); g.locator(RM+'[data-a^="rm|m|"]').first.click(); g.locator(RM).last.click(); g.locator(RM).last.click(); s=st(); ok('plusieurs, dans les deux carnets',len(s['meets'])==2 and s['view'][0]=='home')
        for _ in range(3): g.click('.mb >> text=Annuler')
        ok('tout annule',len(st()['meets'])==3 and g.locator('.mb >> text=Annuler').count()==0); hold(); ok('3 s de nouveau : normal',g.locator(RM).count()==0)
        nav('proj','P02'); hold(); m=g.locator(RM+'[data-a^="rm|m|"]'); i=[x['id'] for x in st()['items'] if x.get('src',{}) and x['src']['z']=='m1']; m.first.click(); s=st(); ok('reunion supprimee, ses taches restent lisibles',len(i)>0 and all(x.get('e') and not x.get('src') for x in s['items'] if x['id'] in i) and g.locator(':is(text,.tw)',has_text='Camille').count()>0)
        nav('item',i[0]); nav('notes',''); nav('find',''); nav('home',''); hold(); g.click('.mb >> text=Terminé'); nav('home',''); ok('notes et recherche ok',not err)
    print('erreurs',err)
