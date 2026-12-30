# Page de toutes les listes / tous les projets, et points du fond de la couleur de l'encre
import sys
from playwright.sync_api import sync_playwright as P
ACT="a=>{const b=document.createElement('button');b.dataset.a=a;document.body.append(b);b.click();b.remove()}"
with P() as p:
    b=p.chromium.launch(channel='chrome'); g=b.new_context(viewport={'width':1240,'height':1000}).new_page(); g.set_default_timeout(4000); err=[]; g.on('pageerror',lambda e:err.append(str(e))); g.goto(sys.argv[1]); g.wait_for_timeout(500)
    ok=lambda n,v,d='':print('OK ' if v else 'ECHEC',n,'' if v else d); act=lambda a:g.evaluate(ACT,a); st=lambda:g.evaluate("()=>JSON.parse(localStorage.getItem('folio-maquette-1'))"); n=lambda:g.locator('.hb').count(); sub=lambda:g.locator('.sub').inner_text(); h2=lambda:g.locator('h2').inner_text()
    its=lambda k:[i['id'] for i in st()['items'] if i.get('place')==k]
    fit=lambda:g.evaluate("()=>{const c=document.querySelector('.col'),R=c.getBoundingClientRect().right,b=document.querySelector('.bar .ps'),l=[...c.querySelectorAll('.hb,.ps')].filter(e=>!e.closest('.bar')).map(e=>e.getBoundingClientRect().bottom);return[c.scrollHeight-c.clientHeight<=1,!b||b.getBoundingClientRect().top>=Math.max(...l),Math.max(...[...c.querySelectorAll('.hb *,.ps *')].map(e=>e.getBoundingClientRect().right))<=R+1]}")
    g.click('.rail >> text=PROJETS'); ok('titre PROJETS ouvre la page',h2()=='Projets' and n()==4,(h2(),n())); g.click('.rail >> text=BACKLOG'); ok('titre BACKLOG aussi',h2()=='Backlog' and n()==4)
    g.locator('.hn').nth(1).click(); ok('une ligne ouvre sa liste','BACKLOG B02' in g.locator('.eye').inner_text())
    g.click('.rail >> text=PROJETS'); a,c=its('P01'),its('P02'); mt=sum(m.get('place') in('P01','P02') for m in st()['meets']); g.locator('.hd').nth(1).click(); g.locator('.hd').nth(0).click(); ok('deux choisis',g.locator('.bar >> text=Renommer').count()==0 and all(fit()),fit()); g.click('text=Regrouper dans P01')
    s=st(); ok('regroupé : rien de perdu',sorted(its('P01'))==sorted(a+c) and not its('P02') and sum(m.get('place')=='P01' for m in s['meets'])==mt and s['names']['P02']['arch'] and n()==3,(its('P01'),a,c)); ok('dit où sont les notes','P02 dans P01' in sub(),sub()); g.click('.sub >> text=Annuler'); ok('annuler remet tout',its('P01')==a and its('P02')==c and n()==4)
    g.locator('.hd').nth(2).click(); g.click('.bar >> text=Archiver'); g.click('.pop >> text=Annuler'); ok('archiver : on peut renoncer',n()==4); act('hub|P'); ok('sélection vidée en revenant',g.locator('.bar').count()==0)
    g.locator('.hd').nth(2).click(); g.click('.bar >> text=Archiver'); x=its('P03'); g.click('.pop >> text=Les garder actives'); ok('archivé, tâches gardées, reste ici',n()==3 and h2()=='Projets' and set(x)&set(its('B01')),(n(),h2())); ok('lien Archives',g.locator('text=Archives 1').count()==1)
    act('undo'); 
    act('hub|P'); 
    for i in (0,1): g.locator('.hd').nth(i).click()
    g.click('.bar >> text=Archiver'); ok('archiver à plusieurs','2 archivés' in sub() and n()==2,sub()); g.click('.sub >> text=Annuler')
    g.click('.rail >> text=BACKLOG')
    for i in range(4): g.locator('.hd').nth(i).click()
    ok('toujours une liste au moins',g.locator('.bar >> text=Archiver').count()==0); g.click('.bar >> text=Annuler'); ok('annuler vide la sélection',g.locator('.hb.sel').count()==0)
    def write(): z=g.locator('.pop svg.zone').bounding_box(); g.mouse.move(z['x']+20,z['y']+30); g.mouse.down(); g.mouse.move(z['x']+z['width']-10,z['y']+50,steps=8); g.mouse.up(); g.click('.pop >> text=Enregistrer')
    g.locator('.hd').nth(0).click(); g.click('.bar >> text=Renommer'); write(); ok('renommé, reste ici',h2()=='Backlog' and st()['names']['B01'].get('e'))
    for i in range(9): act('name|+B'); write()
    ok('13 listes, reste ici',len([k for k in st()['names'] if k[0]=='B'])>=13 and h2()=='Backlog',(len(st()['names']),h2()))
    for rh in (22,28):
        act(f'cfg|rh|{rh}'); act('hub|B'); g.locator('.hd').nth(0).click(); ok(f'beaucoup de listes, {rh} : tient, par pages',all(fit()) and n()<13,(fit(),n())); g.locator('#dev').screenshot(path=f'hub{rh}.png')
    # Archives : rouvrir, supprimer, annuler ; puis réunion écrite dans un projet
    act('cfg|rh|22'); act('hub|P'); ok('actif : pas de Supprimer',g.locator('.hd').nth(1).click() is None and g.locator('.bar >> text=Supprimer').count()==0); g.click('.bar >> text=Archiver'); g.click('.pop >> text=Les archiver avec'); g.click('text=Archives 1'); ok('Archives ouvre les projets archivés',h2()=='Projets archivés' and n()==1,(h2(),n())); g.locator('#dev').screenshot(path='arch1.png')
    x=its('P02'); s0=st(); mt=[m['id'] for m in s0['meets'] if m.get('place')=='P02']; g.locator('.hd').nth(0).click(); g.click('.bar >> text=Supprimer'); ok('demande avant',f'{len(x)} ligne' in g.locator('.pop').inner_text() and n()==1,g.locator('.pop').inner_text()); g.locator('#dev').screenshot(path='arch2.png'); g.click('.pop >> text=Annuler'); ok('renoncer ne supprime rien',its('P02')==x)
    g.click('.bar >> text=Supprimer'); g.locator('.pop >> text=Supprimer').last.click(); s=st(); ok('supprimé avec ses lignes et ses notes','P02' not in s['names'] and not its('P02') and 'P02' not in s['zones'] and len(s['items'])==len(s0['items'])-len(x),(len(s['items']),len(s0['items']),x)); ok('réunions gardées, sans projet',mt and all(m.get('place') is None for m in s['meets'] if m['id'] in mt) and len(s['meets'])==len(s0['meets']),mt)
    for v in ('go|day|2026-12-28','go|day|2026-12-22','go|all|','go|notes|','go|rev|2026-12-21','go|books|','go|home|','go|meet|'+mt[0],'back','back','back'): act(v)
    ok('tous les écrans tiennent sans lui',not err,err)
    for _ in range(3):
        if 'P02' not in st()['names']: act('undo')
    ok('annuler le ramène entier',its('P02')==x and [m['id'] for m in st()['meets'] if m.get('place')=='P02']==mt,its('P02')); act('hub|Pa'); g.locator('.hd').nth(0).click(); g.click('.bar >> text=Rouvrir'); act('hub|P'); ok('rouvert',n()==4,n())
    act('go|proj|P02'); t=g.locator('.col').inner_text(); ok('titre Tâches','Prochaines actions' not in t and 'Tâches' in t); nb=len(st()['meets']); z=g.locator('svg[data-new^="m|"]').first.bounding_box(); g.mouse.move(z['x']+20,z['y']+12); g.mouse.down(); g.mouse.move(z['x']+150,z['y']+18,steps=8); g.mouse.up(); g.wait_for_timeout(1700)
    m=st()['meets'][-1]; ok('réunion écrite dans le projet',len(st()['meets'])==nb+1 and m['place']=='P02' and m['d']=='2026-12-28',m); g.click(f'[data-a="dpick|meet|{m["id"]}"]'); g.click('.pop >> [data-a="dset|2026-12-30"]'); m=st()['meets'][-1]; ok('sa date se change sur place',m['d']=='2026-12-30' and h2()=='Budget 2027',m); act('go|day|2026-12-30'); ok('elle est dans son jour',g.locator(f'[data-a="go|meet|{m["id"]}"]').count()>0)
    for rh in (22,28):
        act(f'cfg|rh|{rh}')
        for k in ('P01','P02','P03','P04'): act('go|proj|'+k); o=g.evaluate("()=>{const c=document.querySelector('.col');return c.scrollHeight-c.clientHeight}"); ok(f'{k} {rh} tient',o<=1,o)
    act('cfg|rh|22'); act('go|proj|P02'); g.locator('#dev').screenshot(path='proj.png')
    # Déplacer en cours : le titre de la barre n'est pas une destination
    act('go|day|2026-12-28'); act('edit'); g.click('.rail >> text=PROJETS'); ok('pendant Déplacer : page saine',g.locator('.mb,.hb').count()>0 and not err,err)
    act('rmend') if g.locator('.mb').count() else 0; act('cfg|bg|dots'); act('go|note|m1~1'); k=g.evaluate("()=>[document.querySelector('pattern *').getAttribute('fill'),getComputedStyle(document.querySelector('path.ink')||document.body).stroke]"); ok('points de la couleur de l’encre',k[0]=='#1f1f1f',k); g.locator('#dev').screenshot(path='points.png')
    print('erreurs',err)
