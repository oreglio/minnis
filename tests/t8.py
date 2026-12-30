import sys,json
from playwright.sync_api import sync_playwright as P
with P() as p:
    b=p.chromium.launch(channel='chrome'); g=b.new_context(viewport={'width':1240,'height':1000}).new_page(); err=[]; g.set_default_timeout(4000); g.on('pageerror',lambda e:err.append(str(e)))
    g.goto(sys.argv[1]); g.wait_for_timeout(800); d=g.locator('#dev'); I=lambda:{i['id']:i for i in json.loads(g.evaluate("localStorage.getItem('folio-maquette-1')"))['items']}
    g.click('aside >> text=Passer au lendemain'); g.click('text=Trier'); g.locator('.tri').first.locator('text=Sans date').click(); d.screenshot(path='i1.png'); g.click('text=Valider'); d.screenshot(path='i2.png')
    print('OK ' if [I()[k]['place'] for k in (1,2,3,4)]==['P01','P02','B01','B02'] and not any(I()[k]['due'] for k in (1,2,3,4)) else 'ECHEC','destinations',g.locator('.sub').inner_text())
    g.click('#rb >> text=B01'); print('OK ' if g.locator('.row :is(text,.tw)',has_text='ordre du jour').count() else 'ECHEC','visible dans B01'); g.click('.ft >> text=Aujourd’hui'); print('erreurs',err)
