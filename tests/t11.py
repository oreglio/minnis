# Chaque classe utilisée à l'écran doit avoir gardé ses styles
import sys
from playwright.sync_api import sync_playwright as P
with P() as p:
    b=p.chromium.launch(channel='chrome'); g=b.new_context(viewport={'width':1240,'height':1000}).new_page(); g.set_default_timeout(4000); err=[]; g.on('pageerror',lambda e:err.append(str(e)))
    g.goto(sys.argv[1]); g.wait_for_timeout(700); d=g.locator('#dev'); ok=lambda n,v:print('OK ' if v else 'ECHEC',n)
    css=lambda s,k:g.evaluate("([s,k])=>{const e=document.querySelector('#dev '+s);return e?getComputedStyle(e)[k]:null}",[s,k])
    w=g.locator('.nic').first.bounding_box(); ok('icone de note visible',w and 5<w['width']<30); ok('carnet separe de la date',float(css('.bk','marginRight')[:-2])>5)
    d.screenshot(path='n1.png'); g.click('.ft >> text=Tâches'); g.locator('.row.all .ik').nth(0).click(); g.locator('.row.all .ik').nth(1).click(); g.locator('.row.all .ik').nth(3).click()
    ok('selection visible',g.evaluate("getComputedStyle(document.querySelector('#dev .row.sel'),'::before').backgroundColor")=='rgb(236, 236, 236)'); ok('barre en bas',css('.bar','position')=='absolute'); d.screenshot(path='n2.png')
    g.click('.ft >> text=Notes'); ok('cartes',css('.cards','display')=='grid'); d.screenshot(path='n3.png')
    g.click('.bk'); g.click('.mnu >> text=Gérer'); ok('carnets',css('.bkc','borderTopStyle')=='solid' and css('.shelf','overflowY')=='auto'); d.screenshot(path='n4.png')
    g.click('.ft >> text=Chercher'); g.fill('#q','devls'); d.screenshot(path='n5.png'); g.click('.ft >> text=Aujourd’hui'); d.screenshot(path='n6.png'); print('erreurs',err)
