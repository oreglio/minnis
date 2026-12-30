# Backlog sur deux colonnes
import sys,json
from playwright.sync_api import sync_playwright as P
with P() as p:
    g=p.chromium.launch(channel='chrome').new_context(viewport={'width':1240,'height':1000}).new_page(); g.set_default_timeout(4000); err=[]; g.on('pageerror',lambda e:err.append(str(e))); g.goto(sys.argv[1]); g.wait_for_timeout(600); m=g.mouse
    ok=lambda n,v,d='':print('OK ' if v else 'ECHEC',n,'' if v else d); st=lambda:json.loads(g.evaluate("localStorage.getItem('folio-maquette-1')")); it=lambda i:next((x for x in st()['items'] if x['id']==i),None)
    def act(a): g.evaluate("a=>{const b=document.createElement('button');b.dataset.a=a;document.body.append(b);b.click();b.remove()}",a)
    def base(n,rh=28):
        s=st(); s.update(ln={},ord={},rh=rh); s['items']=[{'id':900+k,'k':'t','due':None,'first':None,'place':'B01','e':[{'p':[0,5,(60,330,150)[k%3],12+k%4]}]} for k in range(n)]
        g.evaluate("s=>localStorage.setItem('folio-maquette-1',s)",json.dumps(s)); g.reload(); g.wait_for_timeout(300); act('go|bl|B01')
    ids=lambda:g.locator('.col [data-a^="chk|"]').evaluate_all("l=>l.map(b=>+b.dataset.a.split('|')[1])"); L=lambda i:g.locator(f'.row:has([data-a="chk|{i}"])').bounding_box()
    fit=lambda:g.evaluate("()=>{const c=document.querySelector('.col'),R=c.getBoundingClientRect(),w=[...c.querySelectorAll('.b2>.row')].map(e=>e.getBoundingClientRect()),k=[...c.querySelectorAll('.b2 .ik')].map(e=>{const s=e.querySelector('svg').getBoundingClientRect(),r=e.closest('.row').getBoundingClientRect();return s.right-r.right});return[c.scrollHeight-c.clientHeight,Math.max(...w.map(r=>r.right))-R.right,new Set(w.map(r=>Math.round(r.left))).size,Math.max(0,...k)]}")
    base(20); a=len(ids()); g.click('text=Sur 2 colonnes'); b=len(ids()); ok(f'20 tâches : {a} visibles, puis {b}',b==20 and a<20); g.locator('#dev').screenshot(path='b2.png'); ok('première colonne d’abord',L(900)['x']==L(901)['x'] and L(901)['y']>L(900)['y'] and L(919)['x']>L(900)['x'],(L(900),L(919)))
    act('go|home|'); g.reload(); g.wait_for_timeout(300); act('go|bl|B02'); ok('choix gardé, pour toutes les listes',g.locator('.b2').count()==1)
    for rh in (22,28):
        for n in (0,1,13,20,25,27,28,29,60):
            base(n,rh); o=fit(); ok(f'tient {rh} {n}',o[0]<=1 and o[1]<=1 and o[2]==2 and o[3]<=1,o); s=set(ids()); k=0
            while g.locator('.mr >> text=de plus').count() and k<9: g.locator('.mr >> text=de plus').click(); s|=set(ids()); k+=1
            ok(f'… rien de caché ({k+1} page)',len(s)==n,len(s))
    def draw(z):
        z=z.bounding_box(); y=z['y']+z['height']/2; m.move(z['x']+25,y); m.down(); [m.move(z['x']+25+k*9,y+(k%2)*8-4) for k in range(9)]; m.up(); g.wait_for_timeout(1500)
    base(3); z=g.locator('.b2 svg[data-new]').last; ok('ligne vide en 2ᵉ colonne',z.bounding_box()['x']>L(900)['x']+200); draw(z); ok('écrire en 2ᵉ colonne',len(st()['items'])==4 and st()['items'][-1]['place']=='B01'); n=g.locator('.b2 .row').count(); g.locator('.b2 [data-a^="line|"]').last.click(); o=fit(); ok('ajouter une ligne : toujours deux colonnes',g.locator('.b2 .row').count()==n+1 and o[2]==2,o)
    # passer d’une colonne à l’autre, déplacer, lasso
    base(20); l=ids(); q=next(i for i in l if L(i)['x']>L(l[0])['x']); k=l.index(q); g.click('.tabs >> text=Déplacer'); g.locator(f'.row[data-pk="i|c1|{q}"] .ik').click(); g.click('[data-a="ord|-1"]'); g.click('.mb >> text=Terminé'); ok('↑ remonte dans la 1re colonne',ids()[k-1]==q and L(q)['x']==L(l[0])['x'])
    g.click('.nb [aria-label^="Lasso"]'); A,B=L(l[k+1]),L(l[k+2]); x0,x1,y0,y1=A['x']-6,A['x']+A['width']+4,A['y']+2,B['y']+B['height']-2; m.move(x0,y0); m.down(); [m.move(a,c,steps=8) for a,c in ((x1,y0),(x1,y1),(x0,y1),(x0,y0+3))]; m.up(); g.wait_for_timeout(100); ok('lasso : seulement la 2ᵉ colonne',g.locator('.row.pk').count()==2 and '2 choisies' in g.locator('.mb b').inner_text(),g.locator('.mb b').inner_text()); g.click('#rw >> text=S53'); ok('vers la semaine',it(l[k+1]).get('w')=='2026-12-28')
    act('rmend'); act('go|bl|B01'); g.click('text=Sur 1 colonne'); ok('retour à une colonne',g.locator('.b2').count()==0)
    print('erreurs',err)
