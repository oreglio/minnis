# Depuis Aujourd’hui (Tableau) : chaque destination, au toucher et au lasso
import sys,json
from playwright.sync_api import sync_playwright as P
with P() as p:
    g=p.chromium.launch(channel='chrome').new_context(viewport={'width':1240,'height':1000},has_touch=True).new_page(); g.set_default_timeout(4000); err=[]; g.on('pageerror',lambda e:err.append(str(e))); g.goto(sys.argv[1]); g.wait_for_timeout(600); T='2026-12-28'
    ok=lambda n,v,d='':print('OK ' if v else 'ECHEC',n,'' if v else d); st=lambda:json.loads(g.evaluate("localStorage.getItem('folio-maquette-1')")); it=lambda i:next((x for x in st()['items'] if x['id']==i),None)
    def act(a): g.evaluate("a=>{const b=document.createElement('button');b.dataset.a=a;document.body.append(b);b.click();b.remove()}",a)
    def base(n=11):
        s=st(); s.update(meets=[],ln={},ord={},rh=28,view=['home','']); s['items']=[{'id':900+k,'k':'t','due':T if k else '2026-12-22','first':T if k else '2026-12-22','place':None,'pri':k==1,'e':[{'p':[0,5,60+k*3,12]}]} for k in range(11)][-n:]
        g.evaluate("s=>localStorage.setItem('folio-maquette-1',s)",json.dumps(s)); g.reload(); g.wait_for_timeout(300); g.locator('.ft >> text=Aujourd').tap(); g.wait_for_timeout(100)
    R=lambda i:g.locator(f'.row[data-pk="i|c1|{i}"] .ik'); here=lambda i:g.locator(f'.col [data-a="chk|{i}"], .col .row[data-pk="i|c1|{i}"]').count()>0
    def seen(v,i): act('go|'+v); return here(i)
    D=[('cette semaine','#rw >> text=S53',f'week|{T}',False),('S01','#rw >> text=S01','week|2027-01-04',False),('jour du haut','.strip >> text=mer. 30','day|2026-12-30',False),('jour du bas','.dl >> text=mar. 29','day|2026-12-29',False),('B02','#rb >> text=B02','bl|B02',False),('P02','#rp >> text=P02','proj|P02',True)]
    for nom,sel,v,reste in D:
        for i,q in ((902,'normale'),(901,'prioritaire'),(900,'reportée')):
            base(); g.locator('.tabs >> text=Déplacer').tap(); R(i).tap(); g.locator(sel).tap(); g.wait_for_timeout(60); m=g.locator('.mb b').inner_text(); h=here(i); g.locator('.mb >> text=Terminé').tap(); ok(f'{q} vers {nom} : « {m} »',h==reste and seen(v,i) and (seen(f'day|{T}',i)==reste),(h,it(i)))
    base(); g.locator('.tabs >> text=Déplacer').tap(); R(902).tap(); g.locator('.dk').tap(); g.locator('.pop >> text=Semaine prochaine').tap(); ok('Date ▾ : semaine prochaine',it(902).get('w')=='2027-01-04',it(902)); g.locator('.mb >> text=Annuler').tap(); ok('Annuler',it(902)['due']==T and here(902))
    # lasso autour de deux lignes
    base(9); print('visibles sans reportée :',g.locator('.duo [data-a^="chk|"]').count(),'sur 9'); g.locator('.nb [aria-label^="Lasso"]').tap(); b=[g.locator(f'.row:has([data-a="chk|{i}"]) .ik svg').bounding_box() for i in (902,903)]; x0=b[0]['x']-8; x1=max(q['x']+q['width'] for q in b)+10; y0=b[0]['y']-5; y1=b[1]['y']+b[1]['height']+5; m=g.mouse; m.move(x0,y0); m.down(); [m.move(a,c,steps=8) for a,c in ((x1,y0),(x1,y1),(x0,y1),(x0,y0+3))]; m.up(); g.wait_for_timeout(100); ok('lasso : deux choisies','2 choisies' in g.locator('.mb b').inner_text()); g.locator('#dev').screenshot(path='dep.png'); g.locator('#rb >> text=B03').tap(); ok('lasso vers B03',all(it(i)['place']=='B03' and it(i)['due'] is None for i in (902,903)) and not here(902)); ok('retrouvées dans B03',seen('bl|B03',902) and here(903))
    # fiche, puis autre carnet
    base(); g.locator('.row:has([data-a="chk|902"]) .ik').tap(); g.locator('.one >> text=Aujourd').tap(); g.locator('.pop >> text=Cette semaine').tap(); ok('par la fiche',it(902).get('w')==T)
    base(); g.locator('.ft >> text=Tâches').tap(); g.locator('.row.all .sl').first.tap(); g.locator('.bar [data-a=mv]').tap(); n=len(st()['shelf']['c2']['items']); g.locator('.pop [data-a="mvgo|c2"]').tap(); ok('vers Perso',len(st()['shelf']['c2']['items'])==n+1 and len(st()['items'])==10)
    print('erreurs',err)
