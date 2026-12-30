# Liste du jour : les priorités en haut, encadrées
import sys,json
from playwright.sync_api import sync_playwright as P
with P() as p:
    g=p.chromium.launch(channel='chrome').new_context(viewport={'width':1240,'height':1000}).new_page(); g.set_default_timeout(4000); err=[]; g.on('pageerror',lambda e:err.append(str(e))); g.goto(sys.argv[1]); g.wait_for_timeout(600); T='2026-12-28'
    ok=lambda n,v,d='':print('OK ' if v else 'ECHEC',n,'' if v else d); st=lambda:json.loads(g.evaluate("localStorage.getItem('folio-maquette-1')")); it=lambda i:next(x for x in st()['items'] if x['id']==i)
    def act(a): g.evaluate("a=>{const b=document.createElement('button');b.dataset.a=a;document.body.append(b);b.click();b.remove()}",a)
    def base(n,pr,keep=0,rh=28,d=T):
        s=st(); s.update(ln={},ord={},rh=rh); m=s['meets'] if keep else []; s['meets']=m
        s['items']=[{'id':900+k,'k':'t','due':d,'first':d,'place':None,'pri':k>=n-pr,'e':[{'p':[0,5,60+k*9,12]}]} for k in range(n)]+[{'id':800+k,'k':'dn'[k%2],'due':d,'first':d,'place':None,'e':[{'p':[0,5,90,12]}]} for k in range(keep)]
        g.evaluate("s=>localStorage.setItem('folio-maquette-1',s)",json.dumps(s)); g.reload(); g.wait_for_timeout(250); act(f'go|list|{d}')
    q=lambda s:g.locator(s+' [data-a^="chk|"]').evaluate_all("l=>l.map(b=>+b.dataset.a.split('|')[1])")
    base(8,3,4); g.locator('#dev').screenshot(path='pr1.png'); a=q('.col'); ok('en haut, avant tout le reste',a[:3]==[905,906,907]==q('.pr3'),a); ok('une seule fois',len(a)==len(set(a)))
    act('chk|905'); ok('cochée : reste dans le cadre',905 in q('.pr3')); act('go|item|906'); g.click('.one >> text=Priorité'); act(f'go|list|{T}'); ok('plus prioritaire : redescend',906 not in q('.pr3') and it(906)['pri'] in (None,False),q('.pr3'))
    g.click('.tabs >> text=Déplacer'); g.locator('.pr3 .row .ik').last.click(); g.click('#rw >> text=S53'); ok('Déplacer marche dans le cadre',it(907).get('w')==T); act('rmend')
    base(5,0,0,28,'2026-12-30'); ok('sans priorité : pas de cadre',g.locator('.pr3').count()==0); base(4,1,0,28,'2026-12-30'); ok('un autre jour aussi',q('.pr3')==[903]); ok('titre',g.locator('.pr3>b').inner_text()=='Mes priorités')
    for rh in (22,28):
        for n,pr,k in ((3,3,0),(12,1,2),(12,3,0),(12,3,8),(30,3,8),(30,5,8)):
            base(n,pr,k,rh,'2026-12-30'); o=g.evaluate("()=>{const c=document.querySelector('.col'),R=c.getBoundingClientRect();return[c.scrollHeight-c.clientHeight,Math.max(...[...c.querySelectorAll('.row,.pr3')].map(e=>e.getBoundingClientRect().right))-R.right]}"); s=set(q('.col')); z=0; T0='.col>.row.mr button'
            while g.locator(T0,has_text='de plus').count() and z<30: g.locator(T0,has_text='de plus').first.click(); s|=set(q('.col')); z+=1
            if g.locator('.dal').count(): g.click('text=Réduire')
            ok(f'rh {rh}, {n} tâches dont {pr}, {k} notes : tient, rien de caché',max(o)<=1 and len([i for i in s if i>=900])==n and len(q('.pr3'))==min(pr,3),(o,len(s)))
    print('erreurs',err)
