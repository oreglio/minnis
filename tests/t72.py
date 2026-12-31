# My pages: profiles, blocks on and off, order, opening page. Nothing overflows, and no task ever disappears
import sys, json, re, random, itertools; from pathlib import Path; from playwright.sync_api import sync_playwright as P
src=(Path(__file__).parent/'t69.py').read_text(); STUB=re.search(r'STUB="""(.*?)"""',src,re.S)[1]; O=sys.argv[2] if len(sys.argv)>2 else '.'
ok=lambda n,v,d='':print('OK ' if v else 'ECHEC',n,'' if v else str(d)[:600]); err=[]; T='2027-01-14'
HOME=['note','prio','now','resume','hab','meet','week','proj']; DAY=['strip','late','prio','hab','todo','meet','notes','week','proj']
def data(many=1):
    t=lambda i,x,due,**k:[f'c1/i/{i}',dict(id=i,k='t',due=due,first=due,place=None,e=[dict(t=x,x=0,y=15,s=17)])|k]
    R=[t(1,'Vieux bail','2027-01-04',place='P01'),t(2,'Mairie prioritaire','2027-01-08',pri=True),t(3,'Finir le devis',T,pri=True,place='P02'),t(4,'Appeler le notaire',T,place='P01'),t(5,'Relire le contrat',T),t(6,'Trier les photos',None,w='2027-01-11'),t(7,'Acheter le pain',T,done=T)]
    if many: R+=[t(20+i,f'Tâche numéro {i} assez longue pour la ligne',T,place='B01') for i in range(9)]+[t(40+i,f'Retard {i}','2027-01-1%d'%i,place='P03') for i in range(4)]
    R+=[[f'c1/i/{i}',dict(id=i,k=k,due=T,first=T,place=None,e=[dict(t=x,x=0,y=15,s=17)])] for i,k,x in ((60,'n','Idée pour le logo'),(61,'d','On garde la salle B'))]
    R+=[[f'c1/m/m{i}',dict(id=f'm{i}',d=T,h=h,place=None,e=[dict(t=x,x=0,y=15,s=17)])] for i,h,x in ((80,'10:00','Point équipe'),(81,'14:30','Chez le notaire'))]
    R+=[['c1/x/names',dict(B01=dict(t='À trier'),P01=dict(t='Déménagement'),P02=dict(t='Site'),P03=dict(t='Séminaire'))],['c1/x/hab',{f'h{i}':dict(id=f'h{i}',e=[dict(t=n,x=0,y=15,s=17)],days=[0,1,2,3,4,5,6],**{'from':'2027-01-01'},to=None,log={}) for i,n in ((90,'Lire'),(91,'Marcher'))}],['c1/z/m80/0',[dict(p=[20,20,60,40,90,22])]]]
    return [['meta',dict(today=T,n=200,tool='pen',bg='grid',rh=22,side='R',view=['home',''],back=[],books=[dict(id='c1',n=dict(t='Work')),dict(id='c2',n=dict(t='Perso'))],book='c1',lang='fr',hbv=1,pw=1.25)]]+R
with P() as p:
    br=p.chromium.launch(channel='chrome')
    def page(meta={},many=1,now=T+'T10:00:00'):
        g=br.new_context(viewport={'width':1240,'height':1654},locale='fr-FR').new_page(); g.set_default_timeout(4000); g.clock.set_fixed_time(now); g.on('pageerror',lambda e:err.append(str(e))); R=data(many); R[0][1].update(meta)
        g.add_init_script("if(!localStorage.k)localStorage.k=%s;"%json.dumps(json.dumps([[k,json.dumps(v)] for k,v in R]))+STUB); g.goto(sys.argv[1]); g.wait_for_timeout(400); return g
    act=lambda g,a:(g.evaluate("a=>{const b=document.createElement('button');b.dataset.a=a;document.body.append(b);b.click();b.remove()}",a),g.wait_for_timeout(15)); meta=lambda g:json.loads(dict(json.loads(g.evaluate("localStorage.k")))['meta'])
    over=lambda g:g.evaluate("()=>{const c=document.querySelector('.col');return [c.scrollHeight-c.clientHeight,c.scrollWidth-c.clientWidth]}"); text=lambda g:g.inner_text('.col')
    g=page(); act(g,'go|mine|home'); ok('page opens, usual profile on',g.locator('.prof .on b').inner_text()=='Équilibré' and g.locator('.blk .bx.on').count()==3,g.inner_text('.prof')); ok('preview shows the real page, inert',g.locator('.pvw').get_attribute('inert') is not None and 'Appeler le notaire' in g.inner_text('.pvw') and g.locator('.pvw [data-a],.pvw .zone,.pvw [data-new]').count()==0); ok('no Move button here',g.locator('.ed').count()==0)
    before=g.locator('.blk').all_inner_texts(); g.click('.blk >> text=Reprendre'); ok('one tap hides',meta(g)['pg']=={'home':['note','now']} and 'sur mesure' in g.inner_text('.cnt') and 'Reprendre' not in g.inner_text('.pvw'),meta(g).get('pg')); g.click('.blk >> text=Reprendre'); ok('one more shows it at its place',meta(g)['pg']['home']==['note','now','resume'] and g.locator('.prof .on').count()==1)
    g.locator('.blk',has_text='Maintenant').locator('[aria-label=Monter]').click(); ok('up',meta(g)['pg']['home']==['now','note','resume']); ok('and the preview follows',g.inner_text('.pvw').index('Maintenant')<g.inner_text('.pvw').index('Noter vite')); g.screenshot(path=f'{O}/pages-accueil.png')
    for k in ('simple','full','usual'):
        act(g,'pgpf|'+k)
        for v in ('home','day'):
            act(g,'go|mine|'+v); a=over(g); g.screenshot(path=f'{O}/pages-{k}-{v}-reglage.png'); act(g,'go|'+(v+'|' if v=='home' else 'day|'+T)); b=over(g); ok(f'{k}, {v}: fits',a[0]<=0 and a[1]<=0 and b[0]<=0 and b[1]<=0,(a,b)); g.screenshot(path=f'{O}/pages-{k}-{v}.png')
    ok('usual: nothing kept','pg' not in meta(g))
    # Every task due stays reachable, whatever is hidden, as long as one list of tasks is there
    random.seed(4); act(g,'cfg|hdn|'); bad=[]; n=0
    for many,rh in ((1,22),(0,22),(1,28)) if len(sys.argv)<4 else (((1,22),(0,22),(1,28))[int(sys.argv[3])],):
        h=page({'rh':rh},many)
        for v,ALL in (('home',HOME),('day',DAY)):
            combos=[[k] for k in ALL]+[ALL,ALL[::-1]]+[random.sample(ALL,random.randint(2,len(ALL))) for _ in range(35)]
            for c in combos:
                m=meta(h); h.evaluate("c=>{const m=new Map(JSON.parse(localStorage.k)),x=JSON.parse(m.get('meta'));x.pg=c;m.set('meta',JSON.stringify(x));localStorage.k=JSON.stringify([...m])}",{v:c}); h.reload(); h.wait_for_selector('.col'); act(h,'go|'+('home|' if v=='home' else 'day|'+T)); o=over(h); act(h,'go|mine|'+v); tight='pleine' in text(h); n+=1; act(h,'go|'+('home|' if v=='home' else 'day|'+T))
                if o[1]>0 or (o[0]>0 and not tight): bad.append((many,rh,c,o,tight))
                if not many and ('todo' in c or 'now' in c):
                    for w in ('Vieux bail','Mairie prioritaire','Finir le devis','Appeler le notaire'):
                        if w not in text(h) and not re.search(r'de plus|Tout voir',text(h)): bad.append(('LOST',w,c))
    ok(f'{n} pages: nothing overflows, no task lost',not bad,(len(bad),bad[:6]))
    if len(sys.argv)>3 and sys.argv[3]!='0': print('erreurs',err); sys.exit()
    # Writing on the home page
    g=page({},0); z=g.locator('.col [data-new^="t|"]').first; b=z.bounding_box(); g.mouse.move(b['x']+20,b['y']+20); g.mouse.down()
    for i in range(1,9): g.mouse.move(b['x']+20+i*12,b['y']+(8 if i%2 else 30))
    g.mouse.up(); g.clock.set_fixed_time(T+'T10:00:05'); g.wait_for_timeout(1700); ids=[k for k,_ in json.loads(g.evaluate("localStorage.k")) if '/i/' in k]; ok('a line written on Home is a task for today',len(ids)==10 and json.loads(dict(json.loads(g.evaluate("localStorage.k")))[ids[-1]])['due']==T,ids)
    # Postponed tasks: in To do when their box is hidden, with their mark
    g=page({'pg':{'day':['todo']}},0); act(g,'go|day|'+T); ok('hidden box: postponed ones in To do',all(w in text(g) for w in ('Vieux bail','Mairie prioritaire')) and g.locator('.col .re').count()==2,text(g)); g.click('.row:has-text("Vieux bail") .bx'); g.wait_for_timeout(60); ok('ticked there',json.loads(dict(json.loads(g.evaluate("localStorage.k")))['c1/i/1'])['done']==T)
    # Sections win over blocks
    g=page({'hp':'1','hbv':'','pg':{'home':['note','proj','hab'],'day':['todo','proj']}}); ok('hidden section: not on Home','Projets' not in text(g) and 'Habitudes' not in text(g)); act(g,'go|mine|home'); ok('and said why',g.locator('.blk.off:has-text("Sections")').count()==2,g.locator('.blk').all_inner_texts()); g.locator('.blk:has-text("Projets") button').first.click(); g.wait_for_timeout(50); ok('one tap opens Sections','Sections' in g.inner_text('.pop'))
    # Opening page
    for op,want in (('',['home','']),('day',['day','2027-01-15']),('week',['week','2027-01-11']),('last',['all',''])):
        g=page({'op':op,'view':['all','']},0,'2027-01-15T08:00:00'); ok(f'next day, opens on {op or "home"}',meta(g)['view']==want,meta(g)['view'])
    g=page({'op':'last','view':['day','2027-01-14']},0,'2027-01-15T08:00:00'); ok('last page was the day: the new day',meta(g)['view']==['day','2027-01-15']); g=page({'op':'day','view':['all','']},0); ok('same day: where it was left',meta(g)['view']==['all',''])
    # Damaged or later data
    g=page({'pg':{'home':['now','now','later','note'],'day':'x'}}); ok('unknown blocks ignored',text(g).count('Maintenant')==1); act(g,'go|day|'+T); ok('unreadable list: the usual page','Mes priorités' in text(g)); act(g,'undo')
    print('erreurs',err)
