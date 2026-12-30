# A link received on a device that is already linked: nothing changes without a choice, and a dead code loses nothing
import sys, datetime as dt; from coffre import *; from playwright.sync_api import sync_playwright as P
from echecs import note
ok=lambda n,v,d='':note(n,v) or print('OK ' if v else 'ECHEC',n,'' if v else str(d)[:400],flush=True); err=[]; O=sys.argv[3] if len(sys.argv)>3 else None
ACT="a=>{const b=document.createElement('button');b.dataset.a=a;document.body.append(b);b.click();b.remove()}"; T=str(dt.date.today())
s=Serveur(sys.argv[1])
def carnet(nom,cap=4):
    t=Tablette(s.url); t.open(); t.push([['meta',{'n':9,'book':'c1','books':[{'id':'c1','n':{'t':nom}}],'lang':'fr','rh':22,'side':'R','bg':'grid','pw':1.25,'cap':cap}],['c1/x/names',{'B01':{'t':'À trier'}}]],full=True,p=t.door()); return t
A,B=carnet('Mien'),carnet('Autre'); dead=code(b'1'*16)
try:
  with P() as p:
    b=p.chromium.launch(channel='chrome')
    for n,v in (('téléphone',{'viewport':{'width':320,'height':700},'is_mobile':True,'has_touch':True}),('ordinateur',{'viewport':{'width':1240,'height':1000}})):
        c=b.new_context(service_workers='block',**v); g=c.new_page(); g.set_default_timeout(6000); g.on('pageerror',lambda x:err.append(str(x)))
        go=lambda k:(g.goto('about:blank'),g.goto(s.url+'/#'+k)); shown=lambda:g.wait_for_selector('.ph,.pg'); kept=lambda:g.evaluate("()=>localStorage.getItem('folio.code')"); name=lambda:g.evaluate("()=>FolioRO.app.state.books[0].n.t")
        go(A.code); shown(); ok(n+' : appareil neuf, relié sans question',name()=='Mien'); g.wait_for_timeout(300)
        # a request that never reaches the server
        c.route('**/api/op/*',lambda r:r.abort()); g.evaluate(ACT,'radd|t'); g.fill('.add input[name=t]','Pas envoyée'); g.click('.add .go2 button >> nth=1'); g.wait_for_timeout(400); ok(n+' : en attente',g.evaluate('()=>FolioRO.queue.length')==1)
        go(B.code); g.wait_for_selector('.choix'); g.wait_for_timeout(300); ok(n+' : demande avant',kept()==A.code and g.locator('.ph,.pg').count()==0 and 'serait perdu' in g.inner_text('.choix') and not g.locator('#code').is_visible()); ok(n+' : tient',g.evaluate("()=>document.documentElement.scrollWidth<=innerWidth")); O and g.screenshot(path=f'{O}/lien-{n[:3]}.png')
        g.click('.garde'); shown(); ok(n+' : garder, rien de perdu',name()=='Mien' and kept()==A.code and '#' not in g.url and g.evaluate('()=>FolioRO.queue.map(q=>q.t)')==['Pas envoyée'])
        g.reload(); shown(); ok(n+' : ne redemande pas',name()=='Mien')
        go(dead); g.click('.autre'); g.wait_for_function("()=>/n’existe pas/.test(document.querySelector('#dit').textContent)"); ok(n+' : code mort, carnets intacts',kept()==A.code and g.locator('.garde').is_enabled())
        go(B.code); g.wait_for_selector('.choix'); c.route('**/api/pull/*',lambda r:r.abort()); g.click('.autre'); g.wait_for_function("()=>/Pas de réseau/.test(document.querySelector('#dit').textContent)"); ok(n+' : sans réseau, carnets intacts',kept()==A.code); c.unroute('**/api/pull/*')
        g.click('.autre'); shown(); ok(n+' : relier, après avoir choisi',name()=='Autre' and kept()==B.code and g.evaluate('()=>FolioRO.queue.length')==0)
        go(B.code); shown(); ok(n+' : son propre lien, sans question',name()=='Autre'); c.close()
    print('erreurs',err)
finally: s.stop()
