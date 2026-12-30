# Dates libres, heures, répétitions, épaisseur, duplication. Partie : a, b ou c
import sys,json
from playwright.sync_api import sync_playwright as P
part=sys.argv[3]
with P() as p:
    g=p.chromium.launch(channel='chrome').new_context(viewport={'width':1240,'height':1000},has_touch=True).new_page(); g.set_default_timeout(4000); err=[]; g.on('pageerror',lambda e:err.append(str(e))); g.goto(sys.argv[1]); g.wait_for_timeout(600)
    ok=lambda n,v,d='':print('OK ' if v else 'ECHEC',n,'' if v else d); st=lambda:json.loads(g.evaluate("localStorage.getItem('folio-maquette-1')")); it=lambda i:next((x for x in st()['items'] if x['id']==i),None); mt=lambda i:next(x for x in st()['meets'] if x['id']==i)
    def nav(*a): g.evaluate("a=>{const b=document.createElement('button');b.dataset.a='go|'+a.join('|');document.body.append(b);b.click();b.remove()}",list(a))
    def act(a): g.evaluate("a=>{const b=document.createElement('button');b.dataset.a=a;document.body.append(b);b.click();b.remove()}",a)
    shot=lambda n:g.locator('#dev').screenshot(path=f'y{n}.png'); h2=lambda:g.locator('h2').inner_text(); D=lambda t:g.locator('.dg button').get_by_text(t,exact=True).click()
    if part=='a':
        nav('item','4'); g.click('.one >> text=Aujourd'); shot(1); ok('jours passes sans effet',g.locator('.dg button').count()==4 and g.locator('.dg i',has_text='27').count()==1); g.click('.pop >> text=›'); g.click('.pop >> text=›'); D('17'); ok('tache au 17 fevrier',it(4)['due']=='2027-02-17' and 'mer. 17 février' in g.locator('.one').inner_text(),it(4)); shot(2)
        nav('all',''); g.locator('.row.all .sl').first.click(); shot(3); g.click('.bar >> text=Date'); g.click('.pop >> text=›'); D('9'); ok('selection au 9 janvier',any(i.get('due')=='2027-01-09' for i in st()['items']))
        nav('meet','m2'); shot(4); g.click('.bigink >> text=10:00'); shot(5); g.click('.pop >> text=15 h'); ok('heure',mt('m2')['h']=='15:00'); g.click('.pop >> text=:30'); ok('minutes, puis ferme',mt('m2')['h']=='15:30' and g.locator('.pop').count()==0)
        g.click('.bigink >> text=lun. 28'); g.locator('.dg button').get_by_text('30',exact=True).click(); ok('reunion au 30',mt('m2')['d']=='2026-12-30')
        nav('day','2026-12-28'); z=g.locator('svg[data-new^="m|"]').first.bounding_box(); g.mouse.move(z['x']+20,z['y']+8); g.mouse.down(); [g.mouse.move(z['x']+20+k*9,z['y']+8+(k%2)*8) for k in range(8)]; g.mouse.up(); g.wait_for_timeout(1500); g.click('.duo >> text=heure'); g.click('.pop >> text=9 h'); g.click('.pop >> text=Fermer'); ms=[m for m in st()['meets'] if m['d']=='2026-12-28']; ok('nouvelle reunion : heure depuis la ligne',sorted(m['h'] for m in ms)==['09:00','14:00'],ms); ok('rangees par heure',g.locator('.duo').inner_text().index('09:00')<g.locator('.duo').inner_text().index('14:00')); shot(6)
        g.click('.tabs >> text=Déplacer'); shot(7); g.locator('.row[data-pk^="m|"] .ik').first.click(); g.click('.dl >> text=mar. 29'); ok('deplacer une reunion marche encore',any(m['d']=='2026-12-29' for m in st()['meets']))
    if part=='b':
        L=lambda:[i for i in st()['items'] if i.get('e') and i['e'][0].get('t')=='Appeler l’imprimeur']
        nav('item','4'); g.click('.one >> text=Répéter'); shot(8); g.click('.pop >> text=Chaque lundi'); shot(9); act('chk|4'); l=L(); ok('cochee : la suivante lundi 4 janvier',len(l)==2 and l[1]['due']=='2027-01-04' and not l[1].get('done') and l[1]['rep']['k']=='w',l)
        act('chk|4'); ok('decochee : la suivante disparait',len(L())==1 and not it(4)['done']); act('chk|4'); act('chk|4'); act('chk|4'); ok('cocher trois fois ne double pas',len(L())==2,L())
        n=L()[1]['id']; act(f'chk|{n}'); ok('et ainsi de suite',L()[2]['due']=='2027-01-11',L())
        for k,w in (('d','2026-12-29'),('wd','2026-12-29'),('w2','2027-01-11'),('m','2027-01-28')):
            i=20 if False else 3; act(f'rset|{i}|{k}'); act(f'chk|{i}'); x=it(it(i)['nx']); ok(f'repetition {k}',x['due']==w and not x.get('pri'),x); act(f'chk|{i}')
        for a,k,aft,w in (('2027-01-31','m','2027-01-31','2027-02-28'),('2027-01-31','m','2027-02-28','2027-03-31'),('2027-01-01','wd','2027-01-01','2027-01-04'),('2026-12-21','w','2027-01-13','2027-01-18')):
            act(f'setd|3|{aft}'); g.evaluate("([a,k])=>{}",[a,k]); act('rset|3|'+k); s=st(); [i for i in s['items'] if i['id']==3][0]['rep']['a']=a; g.evaluate("s=>localStorage.setItem('folio-maquette-1',s)",json.dumps(s)); g.reload(); g.wait_for_timeout(300); act('chk|3'); x=it(it(3)['nx']); ok(f'{k} depuis {a}, apres {aft}',x['due']==w,x['due']); act('chk|3')
        act('rset|3|'); act('chk|3'); ok('ne plus repeter',not it(3).get('nx'))
        nav('all',''); g.locator('.row.all').first.locator('.sl').click(); 
        nav('cfg',''); shot(10); g.click('.col button >> text=Épais'); ok('trait epais',st()['pw']==1.8 and g.evaluate("getComputedStyle(document.querySelector('.pg')).getPropertyValue('--pw')")=='1.8'); o=g.evaluate("(()=>{const c=document.querySelector('.col');return c.scrollHeight-c.clientHeight})()"); ok('reglages tiennent',o<=1,o)
    if part=='c':
        nav('books',''); shot(11); g.locator('.bkc',has_text='Work').locator('text=Dupliquer').click(); shot(12); a=st(); g.click('.pop >> text=Tout copier')
        def nom():
            z=g.locator('svg[data-name]').bounding_box(); g.mouse.move(z['x']+30,z['y']+20); g.mouse.down(); [g.mouse.move(z['x']+30+k*20,z['y']+20+(k%2)*20) for k in range(8)]; g.mouse.up(); g.click('.pop >> text=Enregistrer')
        nom(); b=st(); src=b['shelf']['c1']; ok('copie complete, ouverte',len(b['books'])==3 and b['book']==b['books'][2]['id'] and all(json.dumps(b[k])==json.dumps(a[k]) for k in('items','meets','zones','names')) and not b['books'][0].get('arch'))
        act('del|4'); c=st(); ok('la copie est independante',not any(i['id']==4 for i in c['items']) and any(i['id']==4 for i in c['shelf']['c1']['items'])); shot(13)
        act('dup|c1'); g.click('.pop >> text=Seulement'); nom(); d=st(); ok('projets et listes, vides',len(d['books'])==4 and d['items']==[] and d['meets']==[] and set(d['names'])==set(a['names'])); shot(14)
        nav('books',''); g.reload(); g.wait_for_timeout(1200); ok('garde apres relance',len(st()['books'])==4)
        # doigt : jour suivant, puis semaine, mois ; ni trop court, ni vertical, ni juste apres le stylet
        act('open|c1')
        def sw(dx,dy=0,sel='h2',ms=120): g.evaluate("""([dx,dy,s,ms])=>new Promise(k=>{const e=document.querySelector(s),r=e.getBoundingClientRect(),x=r.left+r.width/2+0,y=r.top+8,t=(a,b)=>new Touch({identifier:1,target:e,clientX:a,clientY:b});e.dispatchEvent(new TouchEvent('touchstart',{bubbles:true,touches:[t(x,y)],changedTouches:[t(x,y)]}));setTimeout(()=>{e.dispatchEvent(new TouchEvent('touchend',{bubbles:true,touches:[],changedTouches:[t(x+dx,y+dy)]}));k()},ms)})""",[dx,dy,sel,ms])
        sw(-300); ok('jour suivant','Mardi 29' in h2(),h2()); sw(300); ok('retour','Aujourd' in h2()); sw(-60); sw(-200,200); sw(-300,0,'h2',900); ok('petit, oblique ou lent : rien','Aujourd' in h2(),h2())
        nav('week','2026-12-28'); sw(-300); ok('semaine suivante',st()['view'][1]=='2027-01-04'); nav('cal','2026-12-28'); sw(-300); ok('mois suivant','Janvier' in h2()); sw(300); ok('mois precedent','Décembre' in h2())
        nav('hab','w2026-12-28'); sw(-300); ok('habitudes : semaine suivante',st()['view'][1]=='w2027-01-04',st()['view']); sw(300); sw(300); ok('puis précédente',st()['view'][1]=='w2026-12-21',st()['view']); nav('hab',''); sw(-300); ok('depuis la semaine en cours',st()['view'][1]=='w2027-01-04',st()['view']); nav('hab','m2026-12-01'); sw(-300); ok('mois suivant des habitudes',st()['view'][1]=='m2027-01-01',st()['view'])
        nav('note','m2~1'); act('addp|m2'); sw(300,0,'.eye'); ok('page 1',st()['view'][1]=='m2~1',st()['view']); sw(300,0,'.eye'); ok('pas de page 0',st()['view'][1]=='m2~1')
        nav('day','2026-12-28'); sw(-300,0,'svg[data-new]'); ok('doigt qui ecrit : pas de saut','Aujourd' in h2())
        g.evaluate("document.querySelector('h2').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerType:'pen',pointerId:9}))"); sw(-300); ok('paume juste apres le stylet : rien','Aujourd' in h2()); g.wait_for_timeout(1600); sw(-300,0,'svg[data-new]'); ok('stylet connu : on glisse aussi sur les lignes','Mardi' in h2())
    print('erreurs',err)
