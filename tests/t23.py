import sys,json
from playwright.sync_api import sync_playwright as P
with P() as p:
    g=p.chromium.launch(channel='chrome').new_context(viewport={'width':1240,'height':1000}).new_page(); g.set_default_timeout(4000); err=[]; g.on('pageerror',lambda e:err.append(str(e))); g.goto(sys.argv[1]); g.wait_for_timeout(500)
    for f,t in (('2026-12-28','zzz'),('2026-12-28',None),('pas une date','2027-01-01'),('2027-05-01','2026-01-01'),('2026-02-31','2027-01-01'),('2026-12-28','9999-12-31'),(5,{})):
        g.evaluate("([f,t])=>{const k='folio-maquette-1',s=JSON.parse(localStorage.getItem(k));Object.assign(s.books.find(b=>b.id==s.book),{from:f,to:t});localStorage.setItem(k,JSON.stringify(s))}",[f,t]); g.reload(); g.wait_for_timeout(300); n=g.locator('#rw button').count(); g.click('.ft >> text=Réglages'); g.click('.col >> text=Fin :'); g.click('.pop >> text=Fermer'); g.click('.col >> text=3 mois')
        print('OK ' if n in(53,530) and g.locator('#rw button').count() in (13,14) else 'ECHEC',f,t,n)
    print('erreurs',err)
