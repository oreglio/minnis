import sys,json
from playwright.sync_api import sync_playwright as P
STUB="""window.claude={use:async n=>n=='sample'?{limits:async()=>({images:true}),json:async(m,o)=>{window.__calls=(window.__calls||[]).concat(o.modelTier);const u=await new Promise(k=>{const f=new FileReader();f.onload=()=>k(f.result);f.readAsDataURL(o.images[0])});window.__img=u;const ns=m[0].content.match(/imprimé \\(([^)]*)/)[1].split(', ').map(Number);return ns.map(n=>({n,texte:n==1?'Signer le contrat <b>Dupont</b>':'texte '+n}))}}:null}"""
with P() as p:
    b=p.chromium.launch(channel='chrome'); c=b.new_context(viewport={'width':1240,'height':1000}); g=c.new_page(); g.add_init_script(STUB); err=[]; g.set_default_timeout(5000); g.on('pageerror',lambda e:err.append(str(e)))
    g.goto(sys.argv[1]); g.wait_for_timeout(800); d=g.locator('#dev'); ok=lambda n,v:print('OK ' if v else 'ECHEC',n)
    st=lambda:json.loads(g.evaluate("localStorage.getItem('folio-maquette-1')"))
    def w(sel):
        z=g.locator(sel).first.bounding_box(); m=g.mouse; y=z['y']+z['height']/2; m.move(z['x']+8,y); m.down(); [m.move(z['x']+8+i*6,y+(-6 if i%2 else 6)) for i in range(1,12)]; m.up(); g.wait_for_timeout(1500)
    d.screenshot(path=sys.argv[2]+'/k1.png')
    for v in ('Aujourd’hui','mer. 30'):
        v!='Aujourd’hui' and g.click(f'.strip >> text={v}')
        for k in ('nn' if v=='Aujourd’hui' else 'dn'): w(f'svg[data-new^="{k}|"]'); ok(f'{v} zone {k}',st()['items'][-1]['k']==k)
    d.screenshot(path=sys.argv[2]+'/k2.png'); g.click('#rp >> text=P01'); w('svg[data-new^="n|"]'); ok('note dans un projet',st()['items'][-1]['place']=='P01'); d.screenshot(path=sys.argv[2]+'/k3.png')
    g.click('.ft >> text=Chercher'); ok('5 a lire',g.locator('text=5 écrits pas encore lus').count()==1); g.fill('#q','devls'); ok('faute toleree',g.locator('.hit :is(text,.tw)',has_text='devis').count()==2); g.fill('#q','dentiste'); ok('trouve dans l autre carnet',g.locator('.hit').count()==1); d.screenshot(path=sys.argv[2]+'/k4.png')
    g.fill('#q',''); g.click('text=Lire mon écriture'); g.wait_for_selector('text=Tout ce que tu as écrit est lu'); ok('un seul appel, meilleur modele',g.evaluate('__calls')==['complex']); d.screenshot(path=sys.argv[2]+'/k5.png')
    import base64; open(sys.argv[2]+'/planche.png','wb').write(base64.b64decode(g.evaluate('__img').split(',')[1]))
    g.fill('#q','dupont'); ok('retrouve l ecriture lue, texte echappe',g.locator('.hit').count()==1 and g.locator('.hit em b').count()==0); g.locator('.hit').click(); ok('ouvre la fiche',st()['view'][0]=='item')
    h=c.browser.new_context(viewport={'width':1240,'height':1000}).new_page(); h.goto(sys.argv[1]); h.wait_for_timeout(500); z=h.locator('svg[data-new^="t|"]').first.bounding_box(); h.mouse.move(z['x']+9,z['y']+9); h.mouse.down(); h.mouse.move(z['x']+60,z['y']+15,steps=8); h.mouse.up(); h.wait_for_timeout(1500); h.click('.ft >> text=Chercher'); h.click('text=Lire mon écriture'); ok('sans Claude : message clair',h.locator('text=seulement en ouvrant').count()==1)
    print('erreurs',err)
