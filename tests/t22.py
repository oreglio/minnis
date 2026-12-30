import sys,json
from playwright.sync_api import sync_playwright as P
with P() as p:
    g=p.chromium.launch(channel='chrome').new_context(viewport={'width':1240,'height':1000}).new_page(); g.set_default_timeout(4000); err=[]; g.on('pageerror',lambda e:err.append(str(e))); g.goto(sys.argv[1]); g.wait_for_timeout(600)
    ok=lambda n,v,d='':print('OK ' if v else 'ECHEC',n,'' if v else d); st=lambda:json.loads(g.evaluate("localStorage.getItem('folio-maquette-1')")); it=lambda i:next(x for x in st()['items'] if x['id']==i)
    R='.row[data-pk^="i|"]'; first=lambda:int(g.locator(R).first.get_attribute('data-pk').split('|')[2]); mode=lambda:g.locator('.mb').count()==1
    g.click('.ft >> text=Aujourd'); g.click('.tabs >> text=Déplacer'); a=first(); g.locator(R+' .ik').first.click(); g.locator('#dev').screenshot(path='m1.png'); g.click('.dd >> text=mar. 29'); ok('aujourd hui vers demain',it(a)['due']=='2026-12-29' and mode())
    g.click('.dd >> text=mar. 29'); ok('le lendemain s ouvre, le mode reste',mode() and 'Mardi 29' in g.locator('h2').inner_text()); ok('la tache y est',first()==a)
    g.locator(R+' .ik').first.click(); ok('une selection, 31 destinations',g.locator('.dd .dst').count()==31); g.locator('#dev').screenshot(path='m2.png'); g.click('.dd >> text=jeu. 31'); ok('demain vers jeudi',it(a)['due']=='2026-12-31' and mode())
    g.click('.dd >> text=jeu. 31'); g.locator(R+' .ik').first.click(); g.click('#rb >> text=B03'); ok('jeudi vers B03',it(a)['place']=='B03' and not it(a)['due'],it(a)); g.click('#rb >> text=B03'); ok('backlog ouvert, le mode reste',mode())
    g.locator(f'.row[data-pk$="|{a}"] .ik').click(); g.click('.dd >> text=ven. 1'); ok('backlog vers un jour precis',it(a)['due']=='2027-01-01')
    g.click('.mb >> text=Annuler'); ok('annuler',not it(a)['due'] and mode()); g.locator(R+' .ik').first.click(); g.click(R+' .ik'); ok('deselection : les jours ouvrent a nouveau',g.locator('.dst').count()==0)
    g.click('.mb >> text=Terminé'); ok('termine : menu revenu',not mode() and g.locator('.ft >> text=Calendrier').count()==1); g.click('.ft >> text=Calendrier'); ok('hors mode ensuite',not mode())
    g.click('.ft >> text=Aujourd'); g.click('.tabs >> text=Déplacer'); ok('depuis Aujourd’hui',mode() and g.locator('.dl button').count()==31 and g.locator('.dk').count()==1); print('erreurs',err)
