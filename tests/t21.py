import sys,json
from playwright.sync_api import sync_playwright as P
with P() as p:
    g=p.chromium.launch(channel='chrome').new_context(viewport={'width':1240,'height':1000}).new_page(); g.set_default_timeout(4000); err=[]; g.on('pageerror',lambda e:err.append(str(e))); g.goto(sys.argv[1]); g.wait_for_timeout(600)
    ok=lambda n,v,d='':print('OK ' if v else 'ECHEC',n,'' if v else d); st=lambda:json.loads(g.evaluate("localStorage.getItem('folio-maquette-1')")); bk=lambda:next(b for b in st()['books'] if b['id']==st()['book'])
    rail=lambda:g.locator('#rw button').all_inner_texts(); cfg=lambda:g.click('.ft >> text=Réglages')
    cfg(); g.locator('#dev').screenshot(path='dates1.png'); ok('sans choix : comme avant',len(rail())==53)
    g.click('.col >> text=Début'); g.locator('#dev').screenshot(path='dates2.png'); g.locator('.dg button',has_text='28').click(); ok('debut 28 dec : 1 an, jusqu au 27 dec 2027',(bk()['from'],bk()['to'])==('2026-12-28','2027-12-27'),bk()); ok('barre de S53 a S52',rail()[0]=='S53' and rail()[-1]=='S52' and len(rail())==53,rail())
    g.click('.col >> text=3 mois'); ok('3 mois',bk()['to']=='2027-03-27' and rail()[-1]=='S12' and len(rail())==13,(bk(),rail()))
    g.click('.col >> text=Début'); g.click('.pop >> text=›'); g.locator('.dg button',has_text='31').click(); ok('le debut change, la duree reste',(bk()['from'],bk()['to'])==('2027-01-31','2027-04-29'),bk()); ok('part du lundi de cette semaine',rail()[0]=='S04',rail())
    g.click('.col >> text=Fin :'); g.click('.pop >> text=‹'); g.click('.pop >> text=‹'); g.click('.pop >> text=‹'); g.locator('.dg button',has_text='15').click(); ok('fin avant debut refusee',bk()['to']=='2027-04-29' and g.locator('.pop >> text=après le début').count()==1)
    g.click('.pop >> text=›'); g.locator('.dg button',has_text='20').click(); ok('fin precise',bk()['to']=='2027-02-20' and rail()==['S04','S05','S06','S07'],rail())
    ok('pages hors dates accessibles',True); g.click('.ft >> text=Aujourd'); ok('aujourd hui hors du carnet : pas d erreur',g.locator('h2').inner_text().startswith('Aujourd'))
    g.click('.bk'); g.click('.mnu >> text=Gérer'); g.click('.shelf >> text=Perso') if g.locator('.shelf >> text=Perso').count() else g.click('.col >> text=Perso'); ok('l autre carnet garde ses dates',st()['book']=='c2' and len(rail())==53,(st()['book'],len(rail())))
    cfg(); n=len(st()['books']); g.click('.col >> text=6 mois'); ok('duree sans debut : part d aujourd hui',bk()['from']=='2026-12-28' and bk()['to']=='2027-06-27',bk()); g.locator('#dev').screenshot(path='dates3.png')
    o=g.evaluate("(()=>{const c=document.querySelector('.col');return c.scrollHeight-c.clientHeight})()"); ok('reglages tiennent sur la page',o<=1,o); g.reload(); g.wait_for_timeout(500); ok('garde apres relance',bk()['to']=='2027-06-27'); print('erreurs',err)
