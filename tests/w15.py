# Lists and projects created on the web: real tablet page (simulated Android) <-> real server <-> real browser
import sys, json, datetime as dt; from coffre import *; from playwright.sync_api import sync_playwright as P
from echecs import note
ok=lambda n,v,d='':note(n,v) or print('OK ' if v else 'ECHEC',n,'' if v else str(d)[:500],flush=True); err=[]; T=str(dt.date.today()); O=sys.argv[3] if len(sys.argv)>3 else None
ACT="a=>{const b=document.createElement('button');b.dataset.a=a;document.body.append(b);b.click();b.remove()}"
STUB="""window.DB=new Map(JSON.parse(localStorage.db||'[]'));window.DONE=[];window.Folio=new Proxy({load:()=>JSON.stringify([...DB].map(([k,v])=>[k,JSON.parse(v)])),save:j=>{const c=JSON.parse(j);c.put.forEach(([k,v])=>DB.set(k,v));c.del.forEach(k=>DB.delete(k));localStorage.db=JSON.stringify([...DB]);return''},sync:()=>'',opsDone:l=>DONE.push(...JSON.parse(l))},{get:(t,k)=>k in t?t[k]:()=>''})"""
s=Serveur(sys.argv[1])
try:
  with P() as p:
    b=p.chromium.launch(channel='chrome')
    for n,v in (('téléphone',{'viewport':{'width':320,'height':844},'is_mobile':True,'has_touch':True}),('ordinateur',{'viewport':{'width':1240,'height':1000}})):
        t=Tablette(s.url); t.open(); tc=b.new_context(locale='fr-FR',viewport={'width':1240,'height':1000}); tab=tc.new_page(); tab.add_init_script(STUB); tab.on('pageerror',lambda x:err.append('tablette '+str(x))); tab.goto(sys.argv[2]); tab.wait_for_timeout(300)
        db=lambda:dict(tab.evaluate("()=>[...DB].map(([k,v])=>[k,JSON.parse(v)])")); names=lambda:db()['c1/x/names']; tasks=lambda:{x['e'][0].get('t'):x.get('place') for k,x in db().items() if k.startswith('c1/i/')}
        def up(cap=None):
            full=[[k,{a:c for a,c in x.items() if a not in ('view','back','tool','today')}|({'cap':cap} if cap else {}) if k=='meta' else x] for k,x in db().items()]; t.push(full,full=True,ack=tab.evaluate("()=>DONE.splice(0)"),p=t.door())
        def give(): l=t.ops(); l and tab.evaluate("l=>folio.ops(l)",l); return l
        c=b.new_context(locale='fr-FR',service_workers='block',**v); g=c.new_page(); g.set_default_timeout(6000); g.on('pageerror',lambda x:err.append(str(x))); act=lambda a:g.evaluate(ACT,a); poke=lambda:(g.evaluate("()=>document.dispatchEvent(new Event('visibilitychange'))"),g.wait_for_timeout(500)); txt=lambda:g.inner_text('#dev'); view=lambda:g.evaluate("()=>FolioRO.app.state.view")
        tab.evaluate(ACT,'cfg|lang|fr'); ok(n+' : la tablette dit savoir faire',db()['meta']['cap']==5); up(4); g.goto(s.url+'/#'+t.code); g.wait_for_selector('.ph,.pg'); g.wait_for_timeout(400); act('go|hub|B'); ok(n+' : tablette pas à jour, pas de bouton',g.locator('[data-a="radd|B"]').count()==0 and 'Nouvelle liste' not in txt()); act('radd|B'); ok(n+' : … ni de fenêtre',g.locator('.add').count()==0)
        up(); poke(); act('go|hub|B'); ok(n+' : rien ne couvre la page',g.evaluate("()=>[...document.querySelectorAll('.p')].every(e=>e.getBoundingClientRect().width<innerWidth*.9)")); O and g.screenshot(path=f'{O}/liste-{n[:3]}.png'); before=len([k for k in names() if k[0]=='B']); code=f'B{before+1:02}'
        # created without a network, then filled
        c.set_offline(True); g.locator('[data-a="radd|B"]').first.click(); g.fill('.add input[name=t]','  '); g.click('.add .go2 button >> nth=1'); ok(n+' : sans nom, rien',g.locator('.add').count()==1); O and g.screenshot(path=f'{O}/liste-form-{n[:3]}.png')
        g.fill('.add input[name=t]','<b>Courses</b>'); g.click('.add .go2 button >> nth=1'); g.wait_for_timeout(300); ok(n+' : créée hors ligne et ouverte',view()==['bl',code] and '<b>Courses</b>' in txt(),(view(),txt()[:200]))
        act(f'radd|t||{code}'); g.fill('.add input[name=t]','Du pain'); g.click('.add .go2 button >> nth=1'); g.wait_for_timeout(300); ok(n+' : tâche dedans',g.evaluate("c=>FolioRO.app.state.items.filter(i=>i.place==c).length",code)==1)
        act('go|hub|B'); ok(n+' : en attente','en attente' in txt()); O and g.screenshot(path=f'{O}/liste-attente-{n[:3]}.png'); act('go|bl|'+code)
        # meanwhile the tablet takes the same number
        tab.evaluate("([c])=>{const x=JSON.parse(DB.get('c1/x/names'));x[c]={t:'De la tablette'};DB.set('c1/x/names',JSON.stringify(x));localStorage.db=JSON.stringify([...DB])}",[code]); tab.reload(); tab.wait_for_timeout(300); up(); c.set_offline(False); g.wait_for_timeout(300); poke(); new=f'B{before+2:02}'
        ok(n+' : même numéro pris, on reste sur sa liste',view()==['bl',new] and 'Courses' in txt() and 'Du pain' in txt(),(view(),txt()[:200])); give(); ok(n+' : la tablette range au bon endroit',names()[new]['t']=='<b>Courses</b>' and names()[code]['t']=='De la tablette' and tasks().get('Du pain')==new and 'pend' not in names()[new],(names(),tasks()))
        give(); up(); poke(); ok(n+' : reçue une seule fois',g.evaluate('()=>FolioRO.queue.length')==0 and len([k for k in names() if k[0]=='B'])==before+2 and view()==['bl',new]); act('go|hub|B'); ok(n+' : plus en attente','en attente' not in txt()); tab.evaluate(ACT,'go|bl|'+new); ok(n+' : visible sur la tablette, nom en texte',tab.locator('#dev >> text=<b>Courses</b>').count()>0)
        # move an existing task there, and a project
        act('radd|t||B01'); g.fill('.add input[name=t]','À déplacer'); g.click('.add .go2 button >> nth=1'); g.wait_for_timeout(400); give(); up(); poke()
        i=next(x['id'] for k,x in db().items() if k.startswith('c1/i/') and x['k']=='t' and not x.get('done') and x.get('place')!=new); act(f'rmove|{i}'); g.select_option('.add select',new); g.click('.add .go2 button >> nth=1'); g.wait_for_timeout(500); give(); ok(n+' : déplacer vers elle',db()[f'c1/i/{i}']['place']==new)
        act('go|hub|P'); g.locator('[data-a="radd|P"]').first.click(); g.fill('.add input[name=t]','Jardin'); g.keyboard.press('Enter'); g.wait_for_timeout(500); q=view(); give(); ok(n+' : projet',q[0]=='proj' and names()[q[1]]['t']=='Jardin',(q,names())); up(); poke()
        # deleted on the tablet while on screen here
        tab.evaluate("([c])=>{const x=JSON.parse(DB.get('c1/x/names'));delete x[c];DB.set('c1/x/names',JSON.stringify(x));localStorage.db=JSON.stringify([...DB])}",[q[1]]); tab.reload(); tab.wait_for_timeout(300); up(); poke(); ok(n+' : supprimée sur la tablette, retour aux projets',view()==['hub','P'],view())
        ok(n+' : tient en largeur',g.evaluate("()=>document.documentElement.scrollWidth<=innerWidth")); act('cfg|lang|en'); act('go|hub|B'); x=txt(); act('radd|B'); ok(n+' : anglais','New list' in x and 'New list' in g.inner_text('.add') and 'Create' in g.inner_text('.add'),(x[-200:],g.inner_text('.add'))); c.close(); tc.close()
    print('erreurs',err)
finally: s.stop()
