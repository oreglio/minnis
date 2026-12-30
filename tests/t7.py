import sys,json
from playwright.sync_api import sync_playwright as P
U,O=sys.argv[1:]
with P() as p:
    b=p.chromium.launch(channel='chrome'); g=b.new_context(viewport={'width':1240,'height':1000}).new_page(); err=[]; g.set_default_timeout(4000); g.on('pageerror',lambda e:err.append(str(e)))
    g.goto(U); g.wait_for_timeout(800); d=g.locator('#dev'); ok=lambda n,v:print('OK ' if v else 'ECHEC',n)
    st=lambda:json.loads(g.evaluate("localStorage.getItem('folio-maquette-1')"))
    over=lambda:g.evaluate("()=>{const c=document.querySelector('.col').getBoundingClientRect();return [...document.querySelectorAll('.col>*,.col .p')].some(e=>{const r=e.getBoundingClientRect();return r.bottom>c.bottom+2||r.right>c.right+3})}")
    g.click('.ft >> text=Tâches'); g.click('text=Sans date 1'); g.locator('.row.all .ik').nth(1).click(); g.click('text=Fiche ›')
    z=g.locator('svg.zone').bounding_box(); m=g.mouse; m.move(z['x']+30,z['y']+40); m.down(); [m.move(z['x']+30+i*8,z['y']+40+(-8 if i%2 else 8)) for i in range(20)]; m.up()
    i=st()['view'][1]; ok('note ecrite sur la tache',len(st()['zones']['i%d'%i])==1); ok('fiche tient',not over())
    g.click('.ft >> text=Aujourd’hui'); g.locator('#dev [aria-label="Ouvrir la réunion"]').first.click(); g.click('text=Entourer'); t=g.locator('svg[data-z=m2] text').nth(2).bounding_box(); m.click(t['x']+40,t['y']+t['height']/2)
    g.click('text=Rattacher à une tâche'); d.screenshot(path=O+'/h1.png'); g.locator('.pop .row').first.click(); v=st(); it=[x for x in v['items'] if x.get('links')]; ok('extrait rattache',len(it)==1 and v['view'][0]=='item'); d.screenshot(path=O+'/h2.png'); ok('fiche avec extrait tient',not over())
    g.click('text=‹ réunion lun. 28'); ok('retour a la reunion',st()['view']==['meet','m2'] and g.locator('svg[data-z=m2] g[data-a]').count()==1)
    g.click('.ft >> text=Notes'); n=g.locator('.card').count(); d.screenshot(path=O+'/h3.png'); ok(f'page notes, {n} cartes',n>=6 and not over())
    g.locator('.tabs ~ .ps >> text=Tâches').click(); ok('filtre taches',g.locator('.card').count()==3)
    g.click('#rp >> text=P02'); g.click('text=Toutes ses notes'); ok('notes du projet',g.locator('.card').count()>=2); d.screenshot(path=O+'/h4.png')
    g.locator('.card').first.click(); ok('carte ouvre la source',st()['view'][0] in('meet','item')); print('erreurs',err)
