# Habitude en pause sur le web : en bas de la grille, page en lecture, demande impossible sur la bande
import sys, json, datetime as dt; from coffre import *; from playwright.sync_api import sync_playwright as P
from echecs import note
ok=lambda n,v,d='':note(n,v) or print('OK ' if v else 'ECHEC',n,'' if v else str(d)[:400],flush=True); err=[]; T=dt.date.today(); D=lambda k:str(T-dt.timedelta(k)); O=sys.argv[3] if len(sys.argv)>3 else None
ACT="a=>{const b=document.createElement('button');b.dataset.a=a;document.body.append(b);b.click();b.remove()}"; e=lambda t:[{'t':t,'x':0,'y':15,'s':17}]
H=lambda n,t,**k:{'id':n,'e':e(t),'days':[0,1,2,3,4,5,6],'from':D(100),'to':None,'log':{D(k):1 for k in range(9,14)},**k}
hab={'h1':H('h1','Lire',off=[[D(8),None]]),'h2':H('h2','Marcher'),'h3':H('h3','Anglais')}
s=Serveur(sys.argv[1]); t=Tablette(s.url); t.open()
try:
  with P() as p:
    b=p.chromium.launch(channel='chrome'); g0=b.new_page(); g0.goto(sys.argv[2]); g0.wait_for_timeout(300); g0.evaluate(ACT,'go|all|'); j=json.loads(g0.evaluate("localStorage['folio-maquette-1']")); j.update(hab=hab,hbv=1,today=str(T)); t.push(rec(j),full=True,p=t.door())
    for n,v in (('téléphone',{'viewport':{'width':320,'height':844},'is_mobile':True,'has_touch':True}),('ordinateur',{'viewport':{'width':1240,'height':1000}})):
        g=b.new_context(**v).new_page(); g.set_default_timeout(5000); g.on('pageerror',lambda x:err.append(str(x))); g.goto(s.url+'/#'+t.code); g.wait_for_selector('.ph,.pg'); g.wait_for_timeout(600); g.evaluate(ACT,'go|hab|')
        l=[x.strip().split('\n')[0] for x in g.locator('.hnm,.hbr .hbn').all_inner_texts()]; ok(n+' : en bas',l==['Marcher','Anglais','Lire'],l); r=g.evaluate("()=>{const q=document.querySelector('.hpz'),c=[...q.children].map(x=>x.getBoundingClientRect()),b=q.getBoundingClientRect();return c[0].left>=b.left&&c.at(-1).right<=b.right+.5&&document.documentElement.scrollWidth<=innerWidth}"); ok(n+' : bande entière',r); O and g.screenshot(path=f'{O}/pause-web-{n[:3]}.png')
        g.evaluate(ACT,'go|hab|m'+str(T)[:8]+'01'); ok(n+' : mois','En pause' in g.inner_text('#dev')); g.evaluate(ACT,'go|hab|'); g.locator('.hpz').click(); g.wait_for_timeout(150); x=g.inner_text('#dev'); ok(n+' : la page le dit','En pause' in x and 'depuis le' in x and 'Reprendre' not in x and 'Mettre en pause' not in x,x); O and g.screenshot(path=f'{O}/pause-webp-{n[:3]}.png'); ok(n+' : tient en largeur',g.evaluate("()=>document.documentElement.scrollWidth<=innerWidth"))
        g.evaluate(ACT,'hpz|h1'); ok(n+' : rien ne part',g.evaluate('()=>FolioRO.queue.length')==0 and g.evaluate("()=>FolioRO.app.state.hab.h1.off[0][1]")is None)
    print('erreurs',err)
finally: s.stop()
