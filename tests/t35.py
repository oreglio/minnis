# Backlog : les tâches déjà planifiées, en bas, et les déplanifier
import sys,json
from playwright.sync_api import sync_playwright as P
with P() as p:
    g=p.chromium.launch(channel='chrome').new_context(viewport={'width':1240,'height':1000}).new_page(); g.set_default_timeout(4000); err=[]; g.on('pageerror',lambda e:err.append(str(e))); g.goto(sys.argv[1]); g.wait_for_timeout(600); T='2026-12-28'
    ok=lambda n,v,d='':print('OK ' if v else 'ECHEC',n,'' if v else d); st=lambda:json.loads(g.evaluate("localStorage.getItem('folio-maquette-1')")); it=lambda i:next(x for x in st()['items'] if x['id']==i)
    def act(a): g.evaluate("a=>{const b=document.createElement('button');b.dataset.a=a;document.body.append(b);b.click();b.remove()}",a)
    def base(n,m,rh=28,two=''):
        s=st(); s.update(ln={},ord={},rh=rh,b2=two); s['items']=[{'id':900+k,'k':'t','due':None,'first':None,'place':'B01','e':[{'p':[0,5,60+k,12]}]} for k in range(n)]+[{'id':950+k,'k':'t','due':(T,'2026-12-30',None,'2026-12-22')[k%4],'first':(T,'2026-12-30',T,'2026-12-22')[k%4],**({'w':T} if k%4==2 else {}),'place':'B01','e':[{'p':[0,5,300,12]}]} for k in range(m)]
        g.evaluate("s=>localStorage.setItem('folio-maquette-1',s)",json.dumps(s)); g.reload(); g.wait_for_timeout(250); act('go|bl|B01')
    q=lambda s:g.locator(s+' [data-a^="chk|"]').evaluate_all("l=>l.map(b=>+b.dataset.a.split('|')[1])"); pl=lambda:q('.plf'); al=lambda:[i for i in q('.col') if i not in pl()]; R=lambda i:g.locator('.row',has=g.locator(f'[data-a="chk|{i}"]'))
    base(2,3); g.locator('#dev').screenshot(path='pl1.png'); ok('trois planifiées en bas',sorted(pl())==[950,951,952] and al()==[900,901],(pl(),al())); ok('avec leur jour ou semaine','lun. 28' in R(950).inner_text() and 'S53' in R(952).inner_text())
    R(950).locator('text=Déplanifier').click(); x=it(950); ok('déplanifiée : remonte dans la liste',950 in al() and 950 not in pl() and x['due'] is None and x['place']=='B01',x); act(f'go|day|{T}'); ok('… et quitte Aujourd’hui',950 not in q('.col')); act('go|bl|B01')
    R(952).locator('text=Déplanifier').click(); ok('semaine aussi',952 in al() and 'w' not in it(952)); g.click('.sub >> text=Annuler'); ok('Annuler',952 in pl() and it(952)['w']==T); g.click('text=Tout déplanifier') if g.locator('text=Tout déplanifier').count() else None; ok('tout déplanifier',pl()==[] and len(al())==5,(pl(),al())); g.click('.sub >> text=Annuler'); ok('annuler tout',len(pl())==2)
    act('chk|951'); ok('cochée : reste affichée, sans bouton',951 in pl() and R(951).locator('text=Déplanifier').count()==0)
    g.click('.tabs >> text=Déplacer'); g.locator('.row[data-pk="i|c1|952"] .ik').click(); g.click('#rw >> text=S01'); ok('Déplacer marche aussi en bas',it(952)['w']=='2027-01-04'); act('rmend')
    for rh in (22,28):
        for two in ('','1'):
            for n,m in ((0,3),(2,3),(40,1),(40,12),(5,0)):
                base(n,m,rh,two); o=g.evaluate("()=>{const c=document.querySelector('.col'),R=c.getBoundingClientRect();return[c.scrollHeight-c.clientHeight,Math.max(...[...c.querySelectorAll('.row')].map(e=>e.getBoundingClientRect().right))-R.right]}"); s=set(pl()); k=0
                while g.locator('.plf .mr >> text=de plus').count() and k<9: g.locator('.plf .mr >> text=de plus').click(); s|=set(pl()); k+=1
                ok(f'tient et rien de caché {rh} {two or 0} {n}+{m}',max(o)<=1 and len(s)==m,(o,len(s)))
    print('erreurs',err)
