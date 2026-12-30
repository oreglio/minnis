import sys,json
from playwright.sync_api import sync_playwright as P
with P() as p:
    b=p.chromium.launch(channel='chrome'); g=b.new_context(viewport={'width':1240,'height':1000}).new_page(); err=[]; g.set_default_timeout(4000); g.on('pageerror',lambda e:err.append(str(e)))
    g.goto(sys.argv[1]); g.wait_for_timeout(700); d=g.locator('#dev'); ok=lambda n,v:print('OK ' if v else 'ECHEC',n); st=lambda:json.loads(g.evaluate("localStorage.getItem('folio-maquette-1')"))
    def name():
        z=g.locator('svg[data-name]').bounding_box(); m=g.mouse; x,y=z['x']+20,z['y']+z['height']/2; m.move(x,y); m.down(); [m.move(x+i*8,y+(-9 if i%2 else 9)) for i in range(16)]; m.up(); g.click('text=Enregistrer')
    d.screenshot(path='l1.png'); g.click('.bk'); ok('autre carnet signale, dans le menu seulement',g.locator('.mnu .bkl',has_text='Perso').locator('text=2 aujourd').count()==1 and g.locator('.col >> text=Perso').count()==0)
    g.click('.mnu >> text=Perso'); ok('ouvre perso',st()['book']=='c2' and g.locator(':is(text,.tw)',has_text='dentiste').count()>0); d.screenshot(path='l2.png')
    g.click('.bk'); g.click('.mnu >> text=Gérer'); d.screenshot(path='l3.png'); g.locator('.bkc .t').first.click(); ok('retour work',st()['book']=='c1' and len(st()['items'])>20)
    g.click('#rp >> text=P02'); g.click('text=Archiver'); d.screenshot(path='l4.png'); n=sum(i['place']=='P02' and not i.get('done') for i in st()['items']); g.click('text=Les archiver avec'); ok('projet archive, sorti de la barre',g.locator('#rp >> text=P02').count()==0 and n>0)
    g.click('.ft >> text=Tâches'); ok('taches archivees masquees',g.locator(':is(text,.tw)',has_text='Camille').count()==0)
    g.click('.bk'); g.click('.mnu >> text=Gérer'); d.screenshot(path='l5.png'); g.locator('.arc >> text=Rouvrir').click(); ok('projet rouvert',g.locator('#rp >> text=P02').count()==1 and g.locator(':is(text,.tw)',has_text='Camille').count()>0)
    g.click('#rp >> text=P04'); g.click('text=Archiver'); g.click('text=Les garder actives'); ok('taches gardees dans B01',sum(i['place']=='B01' for i in st()['items'])==4)
    g.click('.ft >> text=Tâches'); g.locator('.row.all .sl').nth(1).click(); k=len(st()['items']); g.click('#dev [data-a=mv]'); g.click('.pop >> text=Perso'); s=st(); ok('deplacee dans perso',len(s['items'])==k-1 and len(s['shelf']['c2']['items'])==6)
    g.click('.sub >> text=Annuler'); ok('annuler deplacement',len(st()['items'])==k)
    op=sum(not i.get('done') for i in st()['items']); g.click('.bk'); g.click('.mnu >> text=Gérer'); g.locator('text=Continuer dans un nouveau').first.click(); d.screenshot(path='l6.png'); name(); s=st()
    ok(f'suite : {op} ouvertes reprises, ancien archive',len(s['items'])==op and s['books'][0]['arch'] and s['book'] not in('c1','c2') and len(s['meets'])==2 and 'P04' not in s['names']); ok('note de tache suivie',any(z.startswith('i') for z in s['zones'])); d.screenshot(path='l7.png')
    g.locator('.late >> text=‹ réunion').first.click(); ok('lien vers l ancien carnet',st()['book']=='c1' and st()['view'][0]=='meet')
    g.click('.ft >> text=Aujourd’hui'); a=json.dumps(st()['items']); g.locator('#dev [aria-label=Fait]').first.click(); ok('archive en lecture seule',json.dumps(st()['items'])==a and g.locator('text=rouvre-le').count()==1)
    g.click('.bk'); d.screenshot(path='l8.png'); g.click('text=+ Nouveau carnet'); name(); ok('carnet vide',st()['items']==[]); d.screenshot(path='l9.png')
    for q in ('Tâches','Notes','Calendrier','Accueil'): g.click(f'.ft >> text={q}')
    g.reload(); g.wait_for_timeout(400); ok('persiste',len(st()['books'])==4); print('erreurs',err)
