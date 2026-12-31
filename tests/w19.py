# Faults of the 0.46 review, on the web: two tabs, a storage that refuses once, a repeated task not yet confirmed, hidden projects
import sys, json, datetime as dt; from coffre import *; from echecs import note; from playwright.sync_api import sync_playwright as P
ok=lambda n,v,d='':note(n,v) or print('OK ' if v else 'ECHEC',n,'' if v else str(d)[:500],flush=True); err=[]; T=str(dt.date.today()); TM=str(dt.date.today()+dt.timedelta(1))
ACT="a=>{const b=document.createElement('button');b.dataset.a=a;document.body.append(b);b.click();b.remove()}"
s=Serveur(sys.argv[1]); task=lambda i,t,**k:[f'c1/i/{i}',{'id':i,'k':'t','due':T,'first':T,'place':'P01','e':[{'t':t,'x':0,'y':15,'s':17}],**k}]
def tablet(*rows,**m):
    t=Tablette(s.url); t.open(); t.push([['meta',{'n':100,'cap':5,'lang':'fr','rh':22,'side':'R','bg':'grid','pw':1.25,'book':'c1','books':[{'id':'c1','n':{'t':'Travail'}}],**m}],['c1/x/names',{'B01':{'t':'Divers'},'P01':{'t':'Site'}}],*rows],full=True,p=t.door()); return t
STORE="()=>new Promise(k=>{const o=indexedDB.open('folio');o.onsuccess=()=>{const t=o.result.transaction(['item','state']),r={};t.objectStore('item').getAllKeys().onsuccess=e=>r.item=e.target.result.length;t.objectStore('state').getAllKeys().onsuccess=e=>r.state=e.target.result;t.oncomplete=()=>{o.result.close();k(r)}}})"
try:
  with P() as p:
    b=p.chromium.launch(channel='chrome')
    for kind,size in (('phone',(390,844)),('computer',(1240,1000))):
        if len(sys.argv)>3 and sys.argv[3] in ('phone','computer') and sys.argv[3]!=kind: continue
        ctx=lambda:b.new_context(service_workers='block',viewport={'width':size[0],'height':size[1]},locale='fr-FR'); L=kind+': '
        def tab(c,t,init=None):
            g=c.new_page(); g.set_default_timeout(6000); init and g.add_init_script(init); g.on('pageerror',lambda e:err.append(str(e))); g.goto(s.url+'/#'+t.code); g.wait_for_selector('.ph,.pg'); g.wait_for_timeout(500); return g
        act=lambda g,a:(g.evaluate(ACT,a),g.wait_for_timeout(200)); web=lambda g,i:g.evaluate("i=>FolioRO.app.state.items.find(x=>x.id==i)",i); names=lambda g:g.evaluate("()=>FolioRO.app.state.items.map(i=>i.e[0].t).sort()")
        add=lambda g,x:(act(g,'radd|t|'+T+'|'),g.fill('.add input[name=t]',x),g.keyboard.press('Enter'),g.wait_for_timeout(400))
        # Two tabs without a network: both requests are kept
        t=tablet(task(1,'Une')); c=ctx(); g,h=tab(c,t),tab(c,t); c.route('**/api/**',lambda r:r.abort()); add(g,'Premier'); add(h,'Second'); g.close(); h.close(); g=tab(c,t); ok(L+'two tabs offline: both kept',names(g)==['Premier','Second','Une'],names(g))
        c.unroute('**/api/**'); g.evaluate("()=>dispatchEvent(new Event('online'))"); g.wait_for_timeout(900); ok(L+'then both sent, in order',[o['t'] for o in t.ops()]==['Premier','Second'],t.ops())
        # The queue of the version before is taken over
        g.evaluate("()=>new Promise(k=>{const o=indexedDB.open('folio');o.onsuccess=()=>{const t=o.result.transaction(['state'],'readwrite'),x=t.objectStore('state'),l=[];x.openCursor().onsuccess=e=>{const c=e.target.result;if(c){if(c.key!='s'){l.push(...[].concat(c.value));c.delete()}c.continue()}else x.put(l,'q')};t.oncomplete=()=>{o.result.close();k()}}})"); g.reload(); g.wait_for_selector('.ph,.pg'); g.wait_for_timeout(500); ok(L+'queue of 0.46 taken over',names(g)==['Premier','Second','Une'],names(g)); done=[[o['id']+'@'+str(o['at'])] [0] for o in t.ops()]
        r=[['meta',{'n':102,'cap':5,'lang':'fr','rh':22,'side':'R','bg':'grid','pw':1.25,'book':'c1','books':[{'id':'c1','n':{'t':'Travail'}}],'ops':done}],task(101,'Premier'),task(102,'Second')]; t.push(r); g.wait_for_timeout(1500); g.reload(); g.wait_for_selector('.ph,.pg'); g.wait_for_timeout(600); st=g.evaluate(STORE); ok(L+'done: the queue is empty, for good',names(g)==['Premier','Second','Une'] and not g.evaluate('()=>FolioRO.queue.length') and st['state']==['s'],(names(g),st)); c.close()
        # Unlinking in one tab: the other one stops at once, even while it receives
        t=tablet(task(1,'Une')); c=ctx(); g,h=tab(c,t),tab(c,t); late=[]; h.route('**/api/pull/**',lambda r:late.append((r,r.fetch()))); t.push([task(2,'Trop tard')]); h.wait_for_timeout(700); act(g,'go|cfg|'); q=g.locator('button',has_text='Dissocier'); q.first.click(); g.wait_for_timeout(100); g.locator('button',has_text='Confirmer').first.click(); g.wait_for_selector('#lien form:visible')
        [r.fulfill(response=x) for r,x in late[:1]] if late else None; h.wait_for_timeout(900); ok(L+'other tab asks for a code',h.locator('#lien form').is_visible() and h.locator('.ph,.pg').count()==0,h.inner_text('body')[:150]); t.push([task(3,'Après')]); h.wait_for_timeout(700); st=g.evaluate(STORE); ok(L+'nothing stays on the device',st=={'item':0,'state':[]},st); c.close()
        # The storage refuses one copy, then accepts the next: nothing is missing after reopening offline
        t=tablet(task(1,'Une')); c=ctx(); g=tab(c,t,"const P0=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=function(v,k){if(window.PLEIN&&this.name==='item')throw new DOMException('plein','QuotaExceededError');return P0.apply(this,arguments)}")
        g.evaluate('window.PLEIN=1'); t.push([task(2,'Deux')]); g.wait_for_function("()=>FolioRO.app.state.items.length==2"); g.wait_for_timeout(200); g.evaluate('window.PLEIN=0'); t.push([task(3,'Trois')]); g.wait_for_function("()=>FolioRO.app.state.items.length==3"); g.wait_for_timeout(300); c.route('**/api/**',lambda r:r.abort()); g.reload(); g.wait_for_selector('.ph,.pg'); g.wait_for_timeout(300); ok(L+'refused once: the copy has no hole',names(g)==['Deux','Trois','Une'],names(g)); c.close()
        # A repeated task: no note on the next one before the tablet has confirmed it
        t=tablet(task(1,'Arroser',rep={'k':'d','a':T}),task(2,'Une')); c=ctx(); g=tab(c,t); act(g,'chk|1'); n=g.evaluate("()=>FolioRO.app.state.items.find(i=>i.pend==2)?.id"); act(g,f'go|item|{n}'); ok(L+'next one, unconfirmed: no note button',n and g.locator('[data-a^=rnote]').count()==0 and 'Arroser' in g.inner_text('body'),n); act(g,f'rnote|i|{n}'); ok(L+'nor its window',g.locator('.add').count()==0); act(g,'go|item|2'); ok(L+'other tasks: yes',g.locator('[data-a^=rnote]').count()==1); c.close()
        # Projects hidden: moving a task to another day leaves it in its project
        t=tablet(task(1,'Une'),hp='1'); c=ctx(); g=tab(c,t); act(g,'rmove|1'); g.locator('.add label',has_text='Demain').first.click(); g.locator('.add button',has_text='Valider').click(); g.wait_for_timeout(600); o=t.ops(); ok(L+'hidden projects: only the day changes',len(o)==1 and o[0]['q']==TM and 'p' not in o[0] and web(g,1)['place']=='P01',(o,web(g,1))); c.close()
    print('erreurs',err)
finally: s.stop()
