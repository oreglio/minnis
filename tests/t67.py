# Week numbers: ISO or January 1 in week 1, everywhere, without touching anything else. And the weeks bar on the first start
import sys, json; from playwright.sync_api import sync_playwright as P
O=sys.argv[2] if len(sys.argv)>2 else '.'
STUB="""window.DB=new Map(JSON.parse(localStorage.db||'[]'));window.Folio=new Proxy({load:()=>JSON.stringify([...DB].map(([k,v])=>[k,JSON.parse(v)])),save:j=>{const c=JSON.parse(j);c.put.forEach(([k,v])=>DB.set(k,v));c.del.forEach(k=>DB.delete(k));localStorage.db=JSON.stringify([...DB]);return''},sync:()=>JSON.stringify({on:true,at:Date.now(),off:[]}),reader:()=>'ready',lastBackup:()=>'2026-12-30',status:()=>'Minnis 0.41 / AiPaper, Android 13 / WebView 133 / Encre rapide',calendars:()=>'[]',fast:()=>true,maj:()=>JSON.stringify({st:'none',on:true,v:'0.41'})},{get:(t,k)=>k in t?t[k]:()=>''})"""
ok=lambda n,v,d='':print('OK ' if v else 'ECHEC',n,'' if v else str(d)[:400]); err=[]
with P() as p:
    b=p.chromium.launch(channel='chrome')
    for loc,L in (('fr-FR','S'),('en-US','W')):
        c=b.new_context(viewport={'width':960,'height':1280},locale=loc); g=c.new_page(); g.clock.set_fixed_time('2026-12-30T10:00:00'); g.on('pageerror',lambda e:err.append(str(e))); g.add_init_script(STUB); g.goto(sys.argv[1]); g.wait_for_timeout(400)
        act=lambda a:(g.evaluate("a=>{const b=document.createElement('button');b.dataset.a=a;document.body.append(b);b.click();b.remove()}",a),g.wait_for_timeout(50)); T=lambda s='#dev':g.inner_text(s); top=lambda:g.evaluate("()=>{const r=document.querySelector('#rw'),t=r.getBoundingClientRect().top;return [...r.children].find(e=>e.getBoundingClientRect().top>=t-2).innerText}")
        rest=lambda:json.dumps([[k,v] for k,v in json.loads(g.evaluate("localStorage.db")) if k!='meta'])
        ok(loc+': ISO by default, bar on this week',top()==L+'53',top()); act('go|cfg|'); n=g.evaluate("()=>{const c=document.querySelector('.col');return c.scrollHeight-c.clientHeight}"); ok(loc+': settings fit',n<=1,n); g.screenshot(path=f'{O}/semaines-{L}.png'); before=rest()
        g.click('[data-a="cfg|wn|jan1"]'); g.wait_for_timeout(80); g.screenshot(path=f'{O}/semaines-{L}.png'); ok(loc+': bar',top()==L+'01' and L+'53' not in T('#rw'),(top(),T('#rw')))
        act('go|week|2026-12-28'); ok(loc+': week page, number and year',L+'01 / 2027' in T('.eye'),T('.eye')); act('go|rev|2026-12-28'); ok(loc+': review',L+'01 / 2027' in T('.eye')); act('go|day|2026-12-30'); ok(loc+': day',L+'01' in T('.eye') and '2026' in T('.eye'),T('.eye')); act('go|cal|2027-01-01'); ok(loc+': calendar',L+'01' in T('.col') and L+'02' in T('.col') and L+'53' not in T('.col')); act('go|cal|2027-12-01'); ok(loc+': end of 2027',L+'01' in T('.col') and L+'52' in T('.col'))
        ok(loc+': nothing else changed',rest()==before); g.reload(); g.wait_for_timeout(300); ok(loc+': kept',top()==L+'01',top()); act('cfg|wn|'); ok(loc+': back to ISO',top()==L+'53',top()); c.close()
    # First start before the page has its size
    c=b.new_context(viewport={'width':1,'height':1},locale='en-US'); g=c.new_page(); g.clock.set_fixed_time('2026-12-30T10:00:00'); g.add_init_script(STUB); g.goto(sys.argv[1]); g.wait_for_timeout(300); g.set_viewport_size({'width':960,'height':1280}); g.wait_for_timeout(300)
    ok('first start: bar on this week',g.evaluate("()=>{const r=document.querySelector('#rw'),t=r.getBoundingClientRect().top;return [...r.children].find(e=>e.getBoundingClientRect().top>=t-2).innerText}")=='W53'); print('erreurs',err)
