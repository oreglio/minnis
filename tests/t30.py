# Listes longues : la suite sur place ; regroupement de la page Tâches
import sys,json
from playwright.sync_api import sync_playwright as P
with P() as p:
    g=p.chromium.launch(channel='chrome').new_context(viewport={'width':1240,'height':1000}).new_page(); g.set_default_timeout(4000); err=[]; g.on('pageerror',lambda e:err.append(str(e))); g.goto(sys.argv[1]); g.wait_for_timeout(600)
    ok=lambda n,v,d='':print('OK ' if v else 'ECHEC',n,'' if v else d); st=lambda:json.loads(g.evaluate("localStorage.getItem('folio-maquette-1')"))
    def act(a): g.evaluate("a=>{const b=document.createElement('button');b.dataset.a=a;document.body.append(b);b.click();b.remove()}",a)
    def put(fn): s=st(); fn(s); g.evaluate("s=>localStorage.setItem('folio-maquette-1',s)",json.dumps(s)); g.reload(); g.wait_for_timeout(400)
    T='2026-12-28'; ink=lambda k:[{'p':[0,5,40+k*3,12]}]; shot=lambda n:g.locator('#dev').screenshot(path=f'pg{n}.png')
    def base(s): s['rh']=28; s['items']=[{'id':1000+k,'k':'t','due':T,'first':T,'place':None,'e':ink(k)} for k in range(11)]; s['meets']=[]; s['ln']={f'day|t|{T}|':3}; s['ord']={}
    put(base); ids=lambda:g.locator('.col [data-a^="chk|"]').evaluate_all("l=>l.map(b=>+b.dataset.a.split('|')[1])")
    V={'day':T,'week':T}
    for v,a in V.items():
        if v=='week': put(lambda s:[i.update(due=None,w=T) for i in s['items']])
        act(f'go|{v}|{a}'); seen=[]; k=0
        if v!='week':
            r=g.evaluate("()=>{const m=document.querySelector('.mr'),n=[...m.parentNode.children],i=n.indexOf(m);return [n[i-1].className,n[i+1]?.className||'']}"); ok(f'{v} : « Tout voir » en bas de la section','new' in r[0] and 'row' not in r[1].split(),r); g.click('text=Tout voir'); ok(f'{v} : tout se lit sur place',ids()==[1000+i for i in range(11)] and st()['view'][0]==v,ids()); g.click('text=Réduire'); ok(f'{v} : on revient',0<len(ids())<11); continue
        while True:
            seen+=ids(); b=g.locator('.mr button',has_text='de plus'); k+=1
            r=g.evaluate("()=>{const m=document.querySelector('.mr'),n=[...m.parentNode.children],i=n.indexOf(m);return [n[i-1].className,n[i+1]?.className||'',m.parentNode.querySelectorAll('.row.new').length]}")
            if k==1: shot(v); ok(f'{v} : « de plus » en bas de la section','new' in r[0] and 'row' not in r[1].split(),r)
            if not b.count() or k>9: break
            b.first.click()
            if st()['view'][0]!=v: break
        ok(f'{v} : tout se lit sur place en {k} pages',seen==[1000+i for i in range(11)] and st()['view'][0]==v,(seen,st()['view'])); g.locator('.mr >> text=Précédentes').click(); ok(f'{v} : on revient',ids()!=seen[-len(ids()):] or k==1)
    put(base); act(f'go|day|{T}'); a=len(ids()); put(lambda s:s.update(ln={})); b=len(ids()); ok(f'les lignes vides ajoutées cèdent la place ({b} puis {a} tâches)',a==b+3)
    # écrire quand la liste déborde : la nouvelle ligne se voit
    z=g.locator('.col svg[data-new^="t|"]').first.bounding_box(); y=z['y']+z['height']/2; g.mouse.move(z['x']+20,y); g.mouse.down(); [g.mouse.move(z['x']+20+k*9,y+(k%2)*8-4) for k in range(9)]; g.mouse.up(); g.wait_for_timeout(1500); ok('nouvelle tâche visible',st()['items'][-1]['id'] in ids(),ids())
    # réordonner en page 2 ne mélange pas la page 1
    put(base); act(f'go|list|{T}'); full=[]; p1=ids(); g.click('text=Tout voir'); p2=ids(); g.click('.tabs >> text=Déplacer'); g.locator('.row[data-pk] .ik').nth(1).click(); g.click('[data-a="ord|-1"]'); g.click('.mb >> text=Terminé'); q2=ids(); ok('réordonnée dans tout voir',q2==[p2[1],p2[0]]+p2[2:],(p2,q2)); g.click('text=Réduire'); ok('le même ordre une fois réduit',ids()==q2[:len(p1)],(p1,ids()))
    # liste de 30
    put(lambda s:s.update(items=[{'id':2000+k,'k':'t','due':None,'first':None,'place':'B01','e':ink(k%9)} for k in range(30)])); act('go|bl|B01'); shot('bl'); n=len(ids()); g.locator('.mr >> text=de plus').click(); ok('liste de 30 : rien de caché',n+len(ids())==30 or g.locator('.mr >> text=de plus').count()==1,(n,len(ids()))); o=g.evaluate("(()=>{const c=document.querySelector('.col');return c.scrollHeight-c.clientHeight})()"); ok('tient',o<=1,o)
    # Tâches
    put(base); act('go|all|'); shot('all'); ok('par date : Aujourd’hui','Aujourd’hui' in g.locator('.gh').first.inner_text()); g.click('.seg >> text=Projet'); ok('par projet : libellé clair','Sans projet ni liste' in g.locator('.gh').first.inner_text()); shot('pr')
    act('piocher'); act(f'go|day|{T}'); g.click('.ft >> text=Tâches'); ok('après Piocher, Tâches revient par date','Aujourd’hui' in g.locator('.gh').first.inner_text() and 'on' in g.locator('.seg .p').first.get_attribute('class'))
    put(lambda s:s.update(items=[{'id':3000+k,'k':'t','due':None if k%3==0 else '2026-12-20' if k%3==1 else T,'first':'2026-12-20','place':'P01','done':T if k%5==0 else None,'e':ink(k%9)} for k in range(150)])); act('go|all|'); act('tf|p|P01'); shot('w'); w=g.evaluate("()=>{const l=[...document.querySelectorAll('.seg')][0].parentNode,r=l.getBoundingClientRect();return [Math.max(...[...l.querySelectorAll('.p')].map(e=>e.getBoundingClientRect().right))-r.right,r.height,l.querySelector('.p').getBoundingClientRect().height]}"); ok('la barre de filtres tient sur une ligne',w[0]<=1 and w[1]<w[2]*1.5,w)
    print('erreurs',err)
