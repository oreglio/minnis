# Vue Réunions : toutes, à venir et passées ; et la page Aujourd'hui en deux colonnes
import sys,json
from playwright.sync_api import sync_playwright as P
T='2026-12-28'
with P() as p:
    g=p.chromium.launch(channel='chrome').new_context(viewport={'width':1240,'height':1000}).new_page(); g.set_default_timeout(4000); err=[]; g.on('pageerror',lambda e:err.append(str(e))); g.goto(sys.argv[1]); g.wait_for_timeout(600)
    ok=lambda n,v,d='':print('OK ' if v else 'ECHEC',n,'' if v else d); st=lambda:json.loads(g.evaluate("localStorage.getItem('folio-maquette-1')")); act=lambda a:g.evaluate("a=>{const b=document.createElement('button');b.dataset.a=a;document.body.append(b);b.click();b.remove()}",a)
    e=lambda t:[{'t':t,'x':0,'y':15,'s':17}]; M=lambda i,d,h='',pl=None:{'id':i,'d':d,'h':h,'place':pl,'e':e('Réu '+i)}
    def base(ms,items=[],zones={}): s=st(); s.update(meets=ms,items=items,zones=zones,ln={},view=['day',T]); g.evaluate("s=>localStorage.setItem('folio-maquette-1',s)",json.dumps(s)); g.reload(); g.wait_for_timeout(300)
    gh=lambda:g.locator('.gh').all_inner_texts(); ids=lambda:g.locator('.ml .ik').evaluate_all("l=>l.map(b=>b.dataset.a.split('|')[2])")
    ms=[M('ma','2026-12-22','09:00','P01'),M('mb',T,'14:00'),M('mc',T,'09:30','P02'),M('md','2026-12-31'),M('me','2027-01-12','10:00'),M('mf','2026-11-03'),M('mg','2026-12-21','11:00')]
    it=[{'id':1,'k':'t','due':T,'first':T,'place':None,'e':e('Suite'),'src':{'z':'ma','ids':[]}},{'id':2,'k':'t','due':T,'first':T,'done':T,'place':None,'e':e('Faite'),'src':{'z':'ma','ids':[]}}]
    base(ms,it,{'ma':[{**e('Compte rendu')[0],'x':30,'y':40,'i':5}]}); act('go|all|'); g.click('.tabs >> text=Réunions'); g.locator('#dev').screenshot(path='reunions.png')
    ok('groupes dans l’ordre',gh()==['Aujourd’hui','Cette semaine','Plus tard','Passées, décembre 2026','Passées, novembre 2026'],gh()); ok('toutes, triées',ids()==['mc','mb','md','me','ma','mg','mf'],ids()); ok('compte','3 à venir' not in g.inner_text('.sub') and '4 à venir, 3 passées' in g.inner_text('.sub'),g.inner_text('.sub'))
    g.click('.tabs >> text=Déplacer'); ok('déplacer : les réunions se choisissent',g.locator('.ml[data-pk]').count()==7,g.locator('.ml').first.evaluate('e=>e.outerHTML')[:200]); act('rmend')
    r=g.locator('.ml',has=g.locator('[data-a="go|meet|ma"]')); ok('reste à faire et note signalés','1 à faire' in r.inner_text() and r.locator('.nic').count()==1,r.inner_text()); ok('une ligne pour écrire, aujourd’hui',g.locator('.col svg[data-new^="m|"]').count()==1)
    act('mf|f|next'); ok('à venir',ids()==['mc','mb','md','me'],ids()); act('mf|f|old'); ok('passées, sans ligne vide',ids()==['ma','mg','mf'] and g.locator('.col svg[data-new]').count()==0,ids()); act('mf|f|all'); g.click('.flt >> text=Partout'); ok('choix : projets seulement',g.locator('.pop >> text=Backlog').count()==0); g.locator('.pop [data-a="choose|P01"]').click(); ok('par projet',ids()==['ma'],ids())
    z=g.locator('.col svg[data-new^="m|"]').bounding_box(); g.mouse.move(z['x']+20,z['y']+8); g.mouse.down(); [g.mouse.move(z['x']+20+k*9,z['y']+8+(k%2)*8) for k in range(8)]; g.mouse.up(); g.wait_for_timeout(1500); n=st()['meets'][-1]; ok('écrite ici : aujourd’hui, dans ce projet',len(st()['meets'])==8 and n['d']==T and n['place']=='P01',n)
    act('go|meets|'); g.locator('.ml >> [data-a="dpick|meet|md"]').click(); g.locator('.pop [data-a="dset|2026-12-30"]').click(); ok('changer la date sur place',next(m for m in st()['meets'] if m['id']=='md')['d']=='2026-12-30' and g.locator('.ml').count()==8); g.locator('.ml .ik').first.click(); ok('ouvre la réunion',st()['view'][0]=='meet')
    base([M(f'm{i}',f'2026-{1+i//28:02d}-{1+i%28:02d}','09:00') for i in range(90)]); act('go|meets|'); seen=[]
    for k in range(40):
        seen+=ids(); o=g.evaluate("()=>{const c=document.querySelector('.col');return c.scrollHeight-c.clientHeight}"); last=g.locator('.col [style*="--rh"] > div').last.get_attribute('class')
        if o>1 or last=='gh': ok(f'page {k+1}',False,(o,last)); break
        a,b=g.inner_text('.pgn span').split(' / ')
        if a==b: break
        g.click('.pgn >> text=›')
    ok('90 réunions, page par page, chacune une fois',len(seen)==90==len(set(seen)),len(seen))
    base([]); act('go|meets|'); ok('vide : on peut écrire',gh()==['Aujourd’hui'] and g.locator('.col svg[data-new^="m|"]').count()==1); act('mf|f|old'); ok('aucune passée','Aucune réunion' in g.inner_text('.col'))
    for rh in (22,28):
        base(ms,it); act(f'cfg|rh|{rh}'); act('go|meets|'); o=g.evaluate("()=>{const c=document.querySelector('.col'),r=c.getBoundingClientRect().right;return[c.scrollHeight-c.clientHeight,Math.max(...[...c.querySelectorAll('button,svg')].map(e=>e.getBoundingClientRect().right))-r]}"); ok(f'tient en {rh}',o[0]<=1 and o[1]<=2,o)
    act('cfg|lang|en'); act('go|meets|'); x=g.inner_text('.col'); ok('anglais',gh()[0]=='Today' and 'Past, December 2026' in x and 'coming up' in x and 'Passées' not in x and 'venir' not in x,(gh(),x[:200])); act('cfg|lang|fr'); act('cfg|rh|22')
    # Aujourd'hui : tâches seules à gauche, réunions et notes à droite
    K=lambda i,k:{'id':i,'k':k,'due':T,'first':T,'place':None,'e':e(f'{k}{i}')}
    base(ms[:3],[K(1,'t'),K(2,'n')]); act('go|day|'+T); c=lambda n:[x.split('\n')[0] for x in g.locator(f'.duo>div:nth-child({n}) h3').all_inner_texts()]; ok('colonnes',c(1)==['À faire'] and c(2)==['Réunions','Notes'],(c(1),c(2))); base(ms[:3],[K(1,'t'),K(3,'d')]); act('go|day|'+T); ok('décision du jour, sous les tâches',c(1)==['À faire','Décisions'],c(1))
    print('erreurs',err)
