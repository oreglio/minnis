# Ajouter une tâche depuis la page Tâches, dans chaque section
import sys,json
from playwright.sync_api import sync_playwright as P
with P() as p:
    g=p.chromium.launch(channel='chrome').new_context(viewport={'width':1240,'height':1000}).new_page(); g.set_default_timeout(4000); err=[]; g.on('pageerror',lambda e:err.append(str(e))); g.goto(sys.argv[1]); g.wait_for_timeout(600)
    ok=lambda n,v,d='':print('OK ' if v else 'ECHEC',n,'' if v else d); st=lambda:json.loads(g.evaluate("localStorage.getItem('folio-maquette-1')"))
    def act(a): g.evaluate("a=>{const b=document.createElement('button');b.dataset.a=a;document.body.append(b);b.click();b.remove()}",a)
    Z='.col svg[data-new]'; shot=lambda n:g.locator('#dev').screenshot(path=f'aj{n}.png'); over=lambda:g.evaluate("(()=>{const c=document.querySelector('.col'),r=[...c.querySelectorAll('.row,.gh')].at(-1).getBoundingClientRect(),b=document.querySelector('.bar>.ps').getBoundingClientRect();return [c.scrollHeight-c.clientHeight,r.bottom-b.top]})()")
    def w():
        n=len(st()['items']); z=g.locator(Z).bounding_box(); y=z['y']+z['height']/2; g.mouse.move(z['x']+20,y); g.mouse.down(); [g.mouse.move(z['x']+20+k*9,y+(k%2)*8-4) for k in range(9)]; g.mouse.up(); g.wait_for_timeout(1500); l=st()['items']; assert len(l)==n+1,(n,len(l)); return l[-1]['due'] or l[-1].get('w') and 'W'+l[-1]['w'],l[-1]['place'],l[-1]['k']
    act('go|all|'); shot(1); ok('une ligne vide, sous Aujourd’hui',g.locator(Z).count()==1); x=w(); ok('aujourd’hui',x==('2026-12-28',None,'t'),x); ok('dit, et annulable','Ajoutée' in g.locator('.sub').inner_text()); shot(2)
    n=len(st()['items']); g.click('.sub >> text=Annuler'); ok('annuler',len(st()['items'])==n-1)
    B=lambda t:g.locator('.gh',has_text=t).locator('button')
    for t,e in (('Cette semaine',('W2026-12-28',None,'t')),('Plus tard',('W2027-01-04',None,'t')),('Sans date',(None,'B01','t'))):
        for _ in range(9):
            if B(t).count(): break
            if g.locator('.pgn .p').count()==0 or g.locator('.pgn span').inner_text().split(' / ')[0]==g.locator('.pgn span').inner_text().split(' / ')[1]: break
            g.locator('.pgn .p').last.click()
        if not B(t).count(): print('section absente de la démo :',t); act('tf|n|0'); continue
        B(t).click(); shot(t[:4]); ok(f'{t} : ligne ouverte',g.locator(Z).count()==1); x=w(); ok(t,x==e,x)
        act('tf|n|0')
    act('tf|f|none'); x=w(); ok('filtre sans date',x==(None,'B01','t'),x); act('tf|f|late'); ok('reportées : pas de ligne, un bouton',g.locator(Z).count()==0); shot(3); g.click('text=+ Nouvelle tâche'); ok('il mène à la ligne',g.locator(Z).count()==1 and w()[0]=='2026-12-28')
    act('tf|f|done'); ok('faites : bouton',g.locator('text=+ Nouvelle tâche').count()==1); act('tf|f|open'); act('tf|g|place'); shot(4); b=g.locator('.gh button').first; k=b.get_attribute('data-a').split('|')[1]; b.click(); x=w(); ok(f'par projet : {k}',x[:2]==(None,k),x)
    act('tf|g|date'); act('pick|filt'); act('choose|P02'); shot(5); x=w(); ok('filtre P02, aujourd’hui',x==('2026-12-28','P02','t'),x)
    act('pick|filt'); act('choose|')
    for _ in range(18): act('tf|n|0'); w()
    ok('longue liste : toujours une ligne en page 1',g.locator(Z).count()==1); g.locator('.pgn .p').last.click(); shot(6); ok('page 2 : bouton',g.locator('text=+ Nouvelle tâche').count()==1); g.click('text=+ Nouvelle tâche'); ok('retour à la ligne',g.locator(Z).count()==1)
    for rh in (18,22,26):
        act(f'cfg|rh|{rh}')
        for f in ('open','none','late','done'):
            for v in ('date','place'): act('tf|f|'+f); act('tf|g|'+v); o=over(); ok(f'tient {rh} {f} {v}',o[0]<=1 and o[1]<=1,o)
    act('tf|f|open'); act('tf|g|date'); g.locator('.row.all .ik').first.click(); shot(7); act('barch|c1'); act('open|c1'); act('go|all|'); ok('archivé : rien à ajouter',g.locator('.gh button').count()==0 and g.locator(Z).count()==0 and g.locator('text=+ Nouvelle tâche').count()==0)
    print('erreurs',err)
