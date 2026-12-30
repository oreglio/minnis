import sys,json
from playwright.sync_api import sync_playwright as P
T='2026-12-28'  # un lundi
with P() as p:
    g=p.chromium.launch(channel='chrome').new_context(viewport={'width':1240,'height':1000}).new_page(); g.set_default_timeout(4000); err=[]; g.on('pageerror',lambda e:err.append(str(e)))
    g.goto(sys.argv[1]); g.wait_for_timeout(600); ok=lambda n,v,d='':print('OK ' if v else 'ECHEC',n,'' if v else d); st=lambda:json.loads(g.evaluate("localStorage.getItem('folio-maquette-1')")); it=lambda i:next(x for x in st()['items'] if x['id']==i)
    act=lambda a:g.evaluate("a=>{const b=document.createElement('button');b.dataset.a=a;document.body.append(b);b.click();b.remove()}",a); T_=lambda:g.inner_text('#dev'); fiche=lambda i:(act(f'go|item|{i}'),g.locator('h3',has_text='Notes').locator('span').first.inner_text())[1]
    I=lambda i,**k:{'id':i,'k':'t','due':T,'first':T,'place':None,'e':[{'t':f'Ligne {i}','x':0,'y':15,'s':17}],**k}
    def base(l): s=st(); s['items']=l; s['view']=['day',T]; g.evaluate("s=>localStorage.setItem('folio-maquette-1',s)",json.dumps(s)); g.reload(); g.wait_for_timeout(300)
    base([I(1),I(2,due='2026-12-21',first='2026-12-21'),I(3,due='2026-12-25',first='2026-12-25'),I(4,due='2026-12-22',first='2026-12-22',done='2026-12-24'),I(5,due='2026-12-24',first='2026-12-24',done='2026-12-24'),I(6,due=None,first=None),I(7,due='2026-12-22',first='2026-12-22'),I(8,due=None,first='2026-12-21',w='2026-12-21',done='2026-12-22')])
    act('go|day|2026-12-22'); x=T_(); ok('jour passé : ni la reportée, ni la cochée plus tard','Ligne 7' not in x and 'Ligne 4' not in x and 'Ligne 8' in x and '1 faite ce jour' in x,x[:300])
    act('go|day|2026-12-24'); x=T_(); ok('le jour où c’est fait : barré',g.locator('.row.done').count()==2 and '2 faites ce jour' in x and g.locator('.row.new [data-new^="t|"], [data-new^="t|"]').count()==0,x[:300]); g.locator('#dev').screenshot(path='passe.png')
    act('go|day|2026-12-23'); ok('jour vide : dit pourquoi','Rien de coché ce jour' in T_())
    act('go|week|2026-12-21'); ok('bande de la semaine juste','2 faites' in T_() and '1 faite' in T_())
    ok('5 jours ouvrés de retard','reportée 5 fois' in fiche(2),fiche(2)); ok('vendredi vers lundi : 1 fois','reportée 1 fois' in fiche(3),fiche(3)); ok('jamais reportée','reportée' not in fiche(1),fiche(1))
    act('go|day|'+T); act('keepall'); ok('tout garder : le compte reste',it(2)['due']==T and 'reportée 5 fois' in fiche(2),(it(2),fiche(2)))
    act('setd|2|2026-12-30'); ok('repoussée encore : +1','reportée 6 fois' in fiche(2),it(2)); act('setd|2|2026-12-29'); ok('avancée : pas un report','reportée 6 fois' in fiche(2),it(2)); act('undo'); act('setd|1|2026-12-31'); ok('première fois repoussée','reportée 1 fois' in fiche(1),it(1)); act('setd|1|W'+T); act('setd|1|2026-12-30'); ok('préciser le jour dans la semaine : pas un report','reportée 1 fois' in fiche(1),it(1))
    act('setd|1|W2027-01-04'); ok('semaine suivante : +1','reportée 2 fois' in fiche(1),it(1)); act('setd|1|'); ok('sans date : garde l’histoire','reportée 2 fois' in fiche(1) and 'sans date' in fiche(1).lower(),fiche(1))
    act('chk|2'); ok('cochée : dit combien de reports','cochée' in fiche(2) and 'reportée 6 fois' in fiche(2).lower(),fiche(2)); act('chk|2')
    act('setd|6|'+T); ok('sans date puis datée : pas un report','reportée' not in fiche(6),fiche(6))
    base([I(1,due='2026-12-14',first='2026-12-14'),I(2,due='2026-12-23',first='2026-12-23'),I(3,due='2026-12-25',first='2026-12-25'),I(4),I(5,due='2026-12-30',first='2026-12-22',h=[['2026-12-22',T,'2026-12-30']])])
    act('go|all|'); act('tf|f|late'); x=T_(); o=g.locator('.row.all .ik').evaluate_all("l=>l.map(e=>+e.dataset.a.split('|')[1])"); ok('les plus reportées d’abord',o==[1,5,2,3] and '5 fois et plus' in x and '3 ou 4 fois' in x and '1 ou 2 fois' in x and 'Reportées 4' in x,(o,x[:400])); g.locator('#dev').screenshot(path='reportees.png'); act('tf|f|open')
    act('go|day|'+T); ok('compte dans le jour dès 3','10 fois' in T_() and '1 fois' not in T_().replace('11 fois',''),T_()[:400]); g.locator('#dev').screenshot(path='jour_reports.png')
    # créée ; répétition repart à zéro
    s=st(); s['items']=[I(1,due='2026-12-21',first='2026-12-21',c='2026-12-18',rep={'k':'w','a':'2026-12-21'})]; g.evaluate("s=>localStorage.setItem('folio-maquette-1',s)",json.dumps(s)); g.reload(); g.wait_for_timeout(300); ok('créée le','Créée ven. 18' in fiche(1),fiche(1)); act('chk|1'); n=next(i for i in st()['items'] if i['id']!=1); ok('la suivante repart de zéro',n.get('c')==T and not n.get('h') and 'reportée' not in fiche(n['id']),n)
    x=g.evaluate("()=>{const a=[...document.querySelectorAll('h3')].find(e=>e.textContent.startsWith('Notes')).querySelector('span'),c=document.querySelector('.col');return [a.scrollWidth-a.clientWidth,c.scrollWidth-c.clientWidth]}"); ok('tient en largeur',max(x)<=1,x)
    base([I(1,w=T)]); act('set|1|pri|1'); ok('jour et semaine à la fois : réparé à l’ouverture','w' not in it(1) and it(1)['due']==T,it(1))
    base([I(1,due=None,w=T,rep={'k':'w','a':T}),I(2,due='2026-12-31',first='2026-12-31')]); act('chk|1'); n=next(i for i in st()['items'] if i['id']>2); ok('répétée cette semaine : la suite n’a qu’une date','w' not in n and n['due']>T,n)
    act('chk|2'); act('go|day|'+T); ok('cochée en avance : au jour où c’est fait','Ligne 2' in T_()); act('go|day|2026-12-31'); ok('… et encore à sa date, le temps de changer d’avis','Ligne 2' in T_()); act('setd|2|2026-12-30'); ok('faite puis redatée : à refaire',not it(2).get('done') and it(2)['due']=='2026-12-30',it(2))
    print('erreurs',err)
