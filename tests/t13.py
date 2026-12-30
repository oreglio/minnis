import sys,json
from playwright.sync_api import sync_playwright as P
with P() as p:
    b=p.chromium.launch(channel='chrome'); g=b.new_context(viewport={'width':1240,'height':1000}).new_page(); g.set_default_timeout(4000); err=[]; g.on('pageerror',lambda e:err.append(str(e)))
    g.goto(sys.argv[1]); g.wait_for_timeout(700); d=g.locator('#dev'); ok=lambda n,v:print('OK ' if v else 'ECHEC',n)
    st=lambda:json.loads(g.evaluate("localStorage.getItem('folio-maquette-1')")); it=lambda i:[x for x in st()['items'] if x['id']==i][0]
    over=lambda:g.evaluate("()=>{const c=document.querySelector('.col');return c.scrollHeight-c.clientHeight}")
    def ink(fy,h=0):
        z=g.locator('svg[data-z]').bounding_box(); m=g.mouse; x=z['x']+150; y=z['y']+z['height']*fy; m.move(x,y); m.down(); [m.move(x+i*8,y+(6 if i%2 else -6)+h*i/14) for i in range(1,15)]; m.up()
    g.locator('.late .ik').nth(1).click(); id=st()['view'][1]; Z=f'i{id}'; ok(f'fiche tient ({over()})',over()<=1); d.screenshot(path='u1.png')
    w=g.evaluate("()=>[...document.querySelectorAll('.one .p')].every(e=>e.scrollWidth<=e.clientWidth+1)&&document.querySelector('.one').getBoundingClientRect().right<=document.querySelector('.col').getBoundingClientRect().right+1"); ok('ligne de reglages entiere',w)
    g.locator('.one .p').first.click(); d.screenshot(path='u2.png'); g.click('.pop >> text=Demain'); ok('date changee, popup fermee',it(id)['due']=='2026-12-29' and g.locator('.pop').count()==0 and 'mar. 29' in g.locator('.one .p').first.inner_text())
    g.click('.one >> text=▾ >> nth=1'); ok('rangement en popup',g.locator('.pop').count()==1); g.click('.pop >> text=P01'); ok('range dans P01',it(id)['place']=='P01')
    g.click('.one >> text=Priorité'); ok('priorite',bool(it(id)['pri']))
    n=len(st()['zones'][Z]); g.click('text=Pleine page'); ok(f'pleine page ({over()})',st()['view']==['note',Z+'~1'] and over()<=1); ink(.9); ink(.97,200); e=st()['zones'][Z]; ok('ecrit, sans deborder sur la page 2',len(e)==n+2 and max(e[-1]['p'][1::2])<462)
    d.screenshot(path='u3.png'); g.click('[aria-label="Ajouter une page"]'); ok('page 2 ajoutee',g.locator('.pgr .p').all_inner_texts()==['1','2','+','−'] and g.locator('.pgr .on').inner_text()=='2')
    ink(.3); e=st()['zones'][Z]; ok('encre en page 2',min(e[-1]['p'][1::2])>462); g.click('text=Gommer'); ink(.3); ok('gomme en page 2',len(st()['zones'][Z])==n+2); g.click('text=Écrire'); ink(.3); g.click('[aria-label="Page 1"]'); g.click('[aria-label="Page 2"]'); d.screenshot(path='u4.png')
    g.click('text=‹ Retour'); ok('retour fiche, 2 pages annoncees',st()['view'][0]=='item' and g.locator('text=Pleine page, 2 pages').count()==1); d.screenshot(path='u5.png'); g.click('text=la suite ›'); ok('la suite',st()['view'][0]=='note'); g.click('.nt'); ok('titre ouvre la fiche',st()['view']==['item',id])
    g.click('.one >> text=‹ Réunion'); g.click('text=Pleine page'); ink(.9); g.click('[aria-label="Ajouter une page"]'); ink(.2); g.click('text=Entourer')
    z=g.locator('svg[data-z]').bounding_box(); m=g.mouse; x0,y0=z['x']+120,z['y']+z['height']*.2; pts=[(0,-40),(190,-40),(190,40),(0,40),(0,-38)]; m.move(x0,y0-40); m.down(); [m.move(x0+a,y0+c,steps=6) for a,c in pts]; m.up(); g.click('.sheet >> text=Créer'); q=st(); t=q['items'][-1]; ok('entourer en page 2',bool(t.get('src'))); d.screenshot(path='u6.png')
    g.locator('svg[data-z] g[data-a]').last.click(); g.click('.one >> text=‹ Réunion'); ok('retour a la page 2 de la reunion',st()['view'][0]=='note' and st()['view'][1].endswith('~2'))
    g.click('.ft >> text=Chercher'); ok('recherche : une entree par page',g.locator('text=4 écrits pas encore lus').count()+g.locator('.ocr b').count()>0); print(g.locator('.ocr b').inner_text())
    for q in ('P01',): g.click(f'#rp >> text={q}'); d.screenshot(path='u7.png'); g.click('text=Pleine page'); ok('projet pleine page',st()['view'][1]=='P01~1')
    for _ in range(14): g.click('[aria-label="Ajouter une page"]')
    R=lambda s:g.locator(s).bounding_box(); a=R('.pgr .p >> nth=14'); c=R('.col'); ok(f'15 pages au plus, tout tient ({over()})',g.locator('.pgr .p').all_inner_texts()==[str(i) for i in range(1,16)]+['−'] and over()<=1)
    z=g.locator('.pgr .p').last.bounding_box(); ok('ligne de pages entiere',z['x']+z['width']<=c['x']+c['width']+1); ink(.4); ok('derniere page ecrite : plus de −',g.locator('.pgr .p').all_inner_texts()[-1]=='15'); d.screenshot(path='u8.png')
    g.click('[aria-label="Page 7"]'); ok('saut page 7',st()['view'][1]=='P01~7'); g.reload(); g.wait_for_timeout(400); ok('pages gardees',g.locator('.pgr .p').count()==15)
    g.click('text=Gommer'); g.click('[aria-label="Page 15"]'); ink(.4); g.click('[aria-label^="Enlever la derni"]'); g.click('[aria-label^="Enlever la derni"]'); ok('pages vides enlevees',g.locator('.pgr .on').inner_text()=='13')
    print('erreurs',err)
