# La page d’une habitude sur le web : elle se consulte, rien ne s’y change ; les noms sont entiers
import sys, json, datetime as dt; from coffre import *; from playwright.sync_api import sync_playwright as P
from echecs import note
ok=lambda n,v,d='':note(n,v) or print('OK ' if v else 'ECHEC',n,'' if v else str(d)[:400],flush=True); err=[]; T=dt.date.today(); D=lambda k:str(T-dt.timedelta(k)); ACT="a=>{const b=document.createElement('button');b.dataset.a=a;document.body.append(b);b.click();b.remove()}"
LONG='Marcher trente minutes avant le petit déjeuner, même quand il pleut'; e=lambda t:[{'t':t,'x':0,'y':15,'s':17}]
ink=[{'p':[x for k in range(60) for x in (k*9,10+(k%2)*9)],'w':1.2}]
hab={'h1':{'id':'h1','e':e(LONG),'days':[0,1,2,3,4,5,6],'from':D(100),'to':None,'log':{D(1):1,D(2):1,D(5):1}},'h2':{'id':'h2','e':ink,'days':[1,3],'from':D(10),'to':None,'log':{}}}
s=Serveur(sys.argv[1]); t=Tablette(s.url); t.open()
try:
  with P() as p:
    b=p.chromium.launch(channel='chrome'); g0=b.new_page(); g0.goto(sys.argv[2]); g0.wait_for_timeout(300); g0.evaluate(ACT,'go|all|'); j=json.loads(g0.evaluate("localStorage['folio-maquette-1']")); j.update(hab=hab,hbv=1,today=str(T)); t.push(rec(j),full=True,p=t.door())
    for n,v in (('téléphone',{'viewport':{'width':390,'height':844},'is_mobile':True,'has_touch':True}),('ordinateur',{'viewport':{'width':1240,'height':1000}})):
        g=b.new_context(**v).new_page(); g.set_default_timeout(5000); g.on('pageerror',lambda x:err.append(str(x))); g.goto(s.url+'/#'+t.code); g.wait_for_selector('.ph,.pg'); g.wait_for_timeout(600); ph=n=='téléphone'; view=lambda:g.evaluate('()=>FolioRO.app.state.view')
        g.evaluate(ACT,'go|hab|')
        if ph:
            for w in (320,390,430):
                g.set_viewport_size({'width':w,'height':844}); g.wait_for_timeout(80)
                for m in ('go|hab|','go|hab|m'+str(T)[:8]+'01'):
                    g.evaluate(ACT,m); r=g.evaluate("()=>[document.documentElement.scrollWidth<=innerWidth,...[...document.querySelectorAll('.hnm')].map(b=>{const e=b.querySelector('.tw,svg'),q=e.getBoundingClientRect(),z=b.getBoundingClientRect();return e.scrollWidth<=e.clientWidth+1&&q.right<=z.right+1&&q.bottom<=z.bottom+1&&z.height>=44})]"); ok(f'{w}, {m[7:8] or "semaine"} : noms entiers',len(r)==3 and all(r) and LONG in g.inner_text('.b'),r)
            g.set_viewport_size({'width':390,'height':844}); g.evaluate(ACT,'go|hab|')
        g.locator('[data-a="hbe|h1"]').first.click(); g.wait_for_timeout(150); ok(n+' : ouvre la page',view()==['habit','h1'],view()); ok(n+' : chiffres',g.locator('.hst b').all_inner_texts()==['2','2','3 / 29','3'],g.locator('.hst b').all_inner_texts()); ok(n+' : ses jours en clair','Tous les jours, depuis le' in g.inner_text('#dev'))
        a=g.evaluate("()=>[...document.querySelectorAll(document.querySelector('.ph')?'.ph .b [data-a]':'.col [data-a]')].map(e=>e.dataset.a.split('|')[0])"); ok(n+' : rien à y changer',set(a)<={'back','hbmo'},a)
        g.locator('[aria-label="Mois précédent"]').first.click(); g.wait_for_timeout(100); ok(n+' : mois précédent',view()[1].startswith('h1~'),view()); g.locator('[data-a="back"]').first.click(); g.wait_for_timeout(100); ok(n+' : retour à la grille',view()[0]=='hab',view())
        for q in ('hbdel|h1','hday|h1|1','rew|h1','hto|h1'): g.evaluate(ACT,q)
        ok(n+' : rien ne part',g.evaluate('()=>FolioRO.queue.length')==0 and g.evaluate("()=>FolioRO.app.state.hab.h1.days.length")==7)
    print('erreurs',err)
finally: s.stop()
