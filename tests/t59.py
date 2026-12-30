# Ultrafocus : une note rapide sans quitter la page ; un trait coupé net ; stockage plein
import sys, json; from playwright.sync_api import sync_playwright as P
STUB="""window.Folio=new Proxy({load:()=>JSON.stringify(JSON.parse(localStorage.k||'[]').map(([k,v])=>[k,JSON.parse(v)])),save:j=>{if(window.FULL)return'plein';const m=new Map(JSON.parse(localStorage.k||'[]')),c=JSON.parse(j);for(const k of c.del||[])m.delete(k);for(const[k,v]of c.put||[])m.set(k,v);localStorage.k=JSON.stringify([...m]);return''},onTrial:()=>!!localStorage.trial,accept:()=>{localStorage.removeItem('trial');localStorage.accepted=1},reject:w=>{localStorage.removeItem('trial');localStorage.rejected=w}},{get:(t,k)=>k in t?t[k]:()=>''})"""
with P() as p:
    err=[]; g=p.chromium.launch(channel='chrome').new_context(locale='fr-FR',viewport={'width':1240,'height':1654}).new_page(); g.set_default_timeout(4000); g.on('pageerror',lambda e:err.append(str(e))); g.add_init_script(STUB); g.goto(sys.argv[1]); g.wait_for_timeout(400)
    ok=lambda n,c,x='':print('OK' if c else 'ECHEC',n,'' if c else x)
    act=lambda a:g.evaluate("a=>{const b=document.createElement('button');b.dataset.a=a;document.body.append(b);b.click();b.remove()}",a)
    db=lambda:{k:json.loads(v) for k,v in json.loads(g.evaluate("localStorage.k||'[]'"))}; T=g.evaluate("new Date().toLocaleDateString('sv')")
    def trait(sel,n=1):
        z=g.locator(sel).last.bounding_box()
        for j in range(n):
            g.mouse.move(z['x']+20+j*90,z['y']+z['height']*.6); g.mouse.down()
            for k in range(8): g.mouse.move(z['x']+20+j*90+k*9,z['y']+z['height']*(.3 if k%2 else .7))
            g.mouse.up()
    g.evaluate("""d=>{const m=new Map(JSON.parse(localStorage.k||'[]'));for(let i=1;i<4;i++)m.set('c1/i/90'+i,JSON.stringify({id:900+i,k:'t',due:d,first:d,place:'B01',e:[{t:'Tâche '+i,x:0,y:15,s:17}]}));localStorage.k=JSON.stringify([...m])}""",T); g.reload(); g.wait_for_timeout(400)
    # coupure juste après le trait
    act('go|day|'+T); trait('svg[data-new^="t"]'); ok('trait enregistré dès le lever','draft' in db(),list(db())); g.evaluate("addEventListener('pagehide',e=>e.stopImmediatePropagation(),true)"); n=sum('/i/' in k for k in db()); ok('pas encore une tâche',n==3,n)
    g.evaluate("window.FULL=1"); g.reload(); g.wait_for_timeout(500); l=[v for k,v in db().items() if '/i/' in k]; ok('retrouvé à l’ouverture, en tâche',len(l)==4 and 'draft' not in db(),(len(l),list(db())))
    # ultrafocus
    act('go|day|'+T); act('foc'); [act(f'fot|{i}') for i in (901,902)]; act('ulgo'); ok('icône en bas à droite',g.locator('.uln2').count()==1 and g.locator('.ulq').count()==0)
    b=g.locator('.uln2').bounding_box(); d=g.locator('#dev').bounding_box(); ok('dans le coin, assez grande',b['x']+b['width']>d['x']+d['width']*.9 and b['y']>d['y']+d['height']*.85 and min(b['width'],b['height'])>=40,(b,d))
    g.click('.uln2'); ok('le cadre s’ouvre',g.locator('.ulq svg.zone').count()==1); fit=lambda:g.evaluate("()=>{const d=document.querySelector('#dev').getBoundingClientRect();return [...document.querySelectorAll('#dev .pg *')].filter(e=>e.getBoundingClientRect().bottom>d.bottom+1).length}"); ok('rien ne dépasse',fit()==0,fit())
    trait('.ulq svg.zone',2); g.click('.ulq >> text=Garder'); g.wait_for_timeout(100); q=db()['meta'].get('inbox') or []; ok('gardée, d’un seul tenant',len(q)==1 and len(q[0]['e'])==2,q); ok('cadre refermé, et c’est dit',g.locator('.ulq').count()==0 and 'Gardé' in g.inner_text('.uln2'),g.inner_text('.pg'))
    ok('toujours en ultrafocus',g.locator('.ulh').count()==1); g.click('.uln2'); g.click('.ulq >> text=Garder'); ok('se referme sans rien garder',g.locator('.ulq').count()==0 and len(db()['meta']['inbox'])==1)
    m=g.evaluate("()=>{const a=document.querySelector('.uln2');a.click();const q=document.querySelector('.ulq').getBoundingClientRect(),b=document.querySelector('.ulq .p').getBoundingClientRect();return [b.top-q.top,q.bottom-b.bottom,q.right-b.right]}"); ok('Garder : même marge en haut, en bas et à droite',max(m)-min(m)<1.1 and min(m)>4,m); g.click('.ulq >> text=Garder')
    # deux interrupteurs ; seul « Garder » enregistre
    its=lambda:{v['id']:v for k,v in db().items() if '/i/' in k}; o0=[*db()['meta']['fo']['l']]; now=g.inner_text('.ulz .ulk'); st=lambda:[e.get_attribute('aria-pressed')=='true' for e in g.locator('.ulto').all()]; J='[data-a="ulto|day"]'; F='[data-a="ulto|focus"]'; ink=lambda:g.locator('.ulq svg.zone > :not(rect)').count(); garder=lambda:(g.click('.ulq >> text=Garder'),g.wait_for_timeout(100))
    g.click('.uln2'); ok('éteints au départ',st()==[False,False],st()); trait('.ulq svg.zone'); n0=set(its()); i0=ink(); g.click(J); g.wait_for_timeout(1800)
    ok('la date s’allume sans rien enregistrer',st()==[True,False] and set(its())==n0 and len(db()['meta']['inbox'])==1 and g.locator('.ulq').count()==1,st()); ok('l’encre reste à l’écran',i0>0 and ink()==i0,(i0,ink()))
    g.click(F); a1=st(); g.click(J); a2=st(); g.click(F); a3=st(); g.click(F); a4=st(); ok('l’œil allume la date ; éteindre la date éteint l’œil',[a1,a2,a3,a4]==[[True,True],[False,False],[True,True],[True,False]],(a1,a2,a3,a4)); trait('.ulq svg.zone'); ok('on peut encore écrire',ink()>i0)
    garder(); x=[v for k,v in its().items() if k not in n0]; ok('Garder, date allumée : une tâche d’aujourd’hui, entière',len(x)==1 and x[0]['due']==x[0]['first']==T and x[0]['k']=='t' and len(x[0]['e'])==2 and len(db()['meta']['inbox'])==1,x); ok('le focus ne bouge pas, et c’est dit',db()['meta']['fo']['l']==o0 and 'Aujourd’hui' in g.inner_text('.uln2'),g.inner_text('.uln2'))
    g.click('.uln2'); ok('le choix reste pour la suivante',st()==[True,False]); g.click(F); trait('.ulq svg.zone',2); n0=set(its()); garder(); x=[v for k,v in its().items() if k not in n0]; ok('Garder, œil allumé : à la fin du focus',len(x)==1 and x[0]['due']==T and db()['meta']['fo']['l']==o0+[str(x[0]['id'])],(x,db()['meta']['fo'])); ok('la tâche en cours ne bouge pas, et c’est dit',g.inner_text('.ulz .ulk')==now and 'Focus' in g.inner_text('.uln2') and g.locator('.ulr').count()==len(o0)); ok('rien ne dépasse avec une ligne de plus',fit()==0,fit())
    act('undo'); g.wait_for_timeout(100); ok('un seul Annuler défait tout',set(its())==n0 and db()['meta']['fo']['l']==o0 and len(db()['meta']['inbox'])==1,(set(its())-n0,db()['meta'].get('inbox')))
    g.click('.uln2'); g.click(J); trait('.ulq svg.zone'); garder(); ok('tout éteint : dans À ranger',set(its())==n0 and len(db()['meta']['inbox'])==2); act('undo')
    g.click('.uln2'); g.click(F); act('ulgo'); g.click('.uln2'); ok('rouvrir Ultrafocus repart éteint',st()==[False,False],st()); g.screenshot(path=W+'/uq.png') if (W:=__import__('os').environ.get('CAPTURE')) else None; g.click('.ulq >> text=Garder')
    act('ulup|902') ; o1=db()['meta']['fo']['l']; act('back'); act('fot|903'); ok('une ligne de plus au Focus garde l’ordre d’Ultrafocus',db()['meta']['fo']['l']==o1+['903'],(o1,db()['meta']['fo']['l'])); act('fot|903')
    # stockage plein
    g.evaluate("window.FULL=1"); act('go|day|'+T); trait('svg[data-new^="t"]'); ok('stockage plein : alerte tout de suite',g.locator('#unsaved').count()==1 and 'plein' in g.inner_text('#unsaved')); act('go|home|'); ok('elle reste',g.locator('#unsaved').count()==1)
    g.evaluate("window.FULL=0"); g.wait_for_timeout(5600); ok('réessaie seul, l’alerte part',g.locator('#unsaved').count()==0); ok('et rien n’est perdu',sum('/i/' in k for k in db())==6,list(db()))
    # restauration
    g.evaluate("localStorage.trial=1"); g.reload(); g.wait_for_timeout(500); ok('restauration saine : acceptée',g.evaluate("localStorage.accepted")=='1' and not g.evaluate("localStorage.rejected")); ok('erreurs',not err,err)
    g.evaluate("()=>{localStorage.trial=1;const m=new Map(JSON.parse(localStorage.k));m.set('c1/i/901',JSON.stringify({id:901,k:'t',e:[{}]}));localStorage.k=JSON.stringify([...m])}"); g.reload(); g.wait_for_timeout(500); ok('restauration abîmée : refusée, avec la raison','c1/i/901' in (g.evaluate("localStorage.rejected") or ''),g.evaluate("localStorage.rejected"))
