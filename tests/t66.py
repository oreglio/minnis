# First start in the app: the language of the device. Then the choice made stays
import sys, json; from playwright.sync_api import sync_playwright as P
O=sys.argv[2] if len(sys.argv)>2 else '.'
STUB="""window.DB=new Map(JSON.parse(localStorage.db||'[]'));window.Folio=new Proxy({load:()=>JSON.stringify([...DB].map(([k,v])=>[k,JSON.parse(v)])),save:j=>{const c=JSON.parse(j);c.put.forEach(([k,v])=>DB.set(k,v));c.del.forEach(k=>DB.delete(k));localStorage.db=JSON.stringify([...DB]);return''},sync:()=>''},{get:(t,k)=>k in t?t[k]:()=>''})"""
ok=lambda n,v,d='':print('OK ' if v else 'ECHEC',n,'' if v else str(d)[:300]); err=[]
with P() as p:
    b=p.chromium.launch(channel='chrome')
    for loc,word,first,other in (('en-US','Home','To sort','fr'),('fr-FR','Accueil','À trier','en'),('de-DE','Start','Zu sortieren','fr'),('ja-JP','Home','To sort','fr')):
        g=b.new_context(viewport={'width':1240,'height':1654},locale=loc).new_page(); g.on('pageerror',lambda e:err.append(str(e))); g.add_init_script(STUB); g.goto(sys.argv[1]); g.wait_for_timeout(300)
        act=lambda a:(g.evaluate("a=>{const b=document.createElement('button');b.dataset.a=a;document.body.append(b);b.click();b.remove()}",a),g.wait_for_timeout(50)); T=lambda s='#dev':g.inner_text(s)
        ok(loc+': first page',word in T('h2'),T('h2')); g.screenshot(path=f'{O}/first-{loc}.png'); act('go|hub|B'); ok(loc+': first list',first in T(),T()[:200]); act('cfg|lang|'+other); g.wait_for_timeout(300); g.reload(); g.wait_for_timeout(300); act('go|home|'); ok(loc+': the choice made stays',word not in T('h2'),T('h2'))
    # Data from before, without a language: it was French, it stays French
    g=b.new_context(locale='en-US').new_page(); g.add_init_script(STUB); g.goto(sys.argv[1]); g.wait_for_timeout(200); g.evaluate("()=>{const m=JSON.parse(DB.get('meta')||'{}');delete m.lang;DB.set('meta',JSON.stringify(m));localStorage.db=JSON.stringify([...DB])}"); n=g.evaluate("DB.size"); g.reload(); g.wait_for_timeout(300); ok('older data stays in French',n>1 and 'Accueil' in g.inner_text('h2'),(n,g.inner_text('h2'))); print('erreurs',err)
