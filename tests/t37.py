# Monter une tâche dans les priorités et l’en redescendre : choisir, puis « Mettre ici »
import sys,json
from playwright.sync_api import sync_playwright as P
with P() as p:
    g=p.chromium.launch(channel='chrome').new_context(viewport={'width':1240,'height':1000},has_touch=True).new_page(); g.set_default_timeout(4000); err=[]; g.on('pageerror',lambda e:err.append(str(e))); g.goto(sys.argv[1]); g.wait_for_timeout(600); T='2026-12-28'; m=g.mouse
    ok=lambda n,v,d='':print('OK ' if v else 'ECHEC',n,'' if v else d); st=lambda:json.loads(g.evaluate("localStorage.getItem('folio-maquette-1')")); it=lambda i:next(x for x in st()['items'] if x['id']==i)
    def act(a): g.evaluate("a=>{const b=document.createElement('button');b.dataset.a=a;document.body.append(b);b.click();b.remove()}",a)
    def base(v,n,pr,rh=22,late=0):
        s=st(); s.update(ln={},ord={},rh=rh,meets=[],tool='pen'); s['items']=[{'id':900+k,'k':'t','due':'2026-12-22' if k>=n-late else T,'first':'2026-12-22' if k>=n-late else T,'place':None,'pri':k<pr,'e':[{'p':[0,5,60+k*9,12]}]} for k in range(n)]+[{'id':800,'k':'d','due':T,'first':T,'place':None,'e':[{'p':[0,5,90,12]}]}]
        act('rmend'); g.evaluate("s=>localStorage.setItem('folio-maquette-1',s)",json.dumps(s)); g.reload(); g.wait_for_timeout(250); act(f'go|{v}|{T}')
    I=lambda i:g.locator(f'.row[data-pk="i|c1|{i}"] .ik'); put=lambda:g.locator('.put'); mm=lambda:g.locator('.mb b').inner_text()
    top=lambda i:g.evaluate("i=>{const e=document.querySelector(`.col .row[data-pk=\"i|c1|${i}\"]`);let h=e.closest('.pr3')?'pri':'';if(!h)for(const x of document.querySelectorAll('.col h3'))if(x.compareDocumentPosition(e)&4)h=x.innerText.split('\\n')[0].trim();return h}",i)
    for v,P3 in (('day','pri'),):
        base(v,6,2); g.locator('.tabs >> text=Déplacer').tap(); ok(f'{v} : rien tant que rien n’est choisi',put().count()==0); I(902).tap(); g.wait_for_timeout(50); g.locator('#dev').screenshot(path=f'mi_{v}.png'); ok(f'{v} : un seul « Mettre ici », sur les priorités',put().count()==1 and put().get_attribute('data-a')=='pkpri|1'); put().tap(); ok(f'{v} : montée',it(902)['pri'] and top(902)==P3 and it(902)['due']==T,(it(902),top(902)))
        I(903).tap(); put().tap(); ok(f'{v} : pas plus de trois, et c’est dit','Trois priorités' in mm() and not it(903)['pri'],mm()); I(903).tap()
        I(900).tap(); ok(f'{v} : « Mettre ici » sur À faire',put().count()==1 and put().get_attribute('data-a')=='pkpri|'); put().tap(); ok(f'{v} : redescendue',not it(900)['pri'] and top(900)=='À faire' and it(900)['due']==T,top(900)); g.locator('.mb >> text=Annuler').tap(); ok(f'{v} : Annuler',it(900)['pri'])
        I(900).tap(); I(903).tap(); ok(f'{v} : une de chaque, les deux blocs',put().count()==2); I(900).tap(); I(903).tap(); I(800).tap(); ok(f'{v} : une décision : pas proposé',put().count()==0); g.locator('.mb >> text=Terminé').tap(); ok(f'{v} : rien ensuite',put().count()==0)
        base(v,5,0,22,1); g.locator('.tabs >> text=Déplacer').tap(); I(904).tap(); put().first.tap(); ok(f'{v} : reportée, pour aujourd’hui',it(904)['pri'] and it(904)['due']==T and it(904)['first']=='2026-12-22' and top(904)==P3,(it(904),top(904)))
    # lasso, sans cadre au départ
    base('list',6,0); g.locator('.nb [aria-label^="Lasso"]').tap(); b=[g.locator(f'.row:has([data-a="chk|{i}"]) .ik svg').bounding_box() for i in (901,902)]; x0=b[0]['x']-6; x1=max(q['x']+q['width'] for q in b)+10; y0=b[0]['y']-4; y1=b[1]['y']+b[1]['height']+4; m.move(x0,y0); m.down(); [m.move(a,c,steps=8) for a,c in ((x1,y0),(x1,y1),(x0,y1),(x0,y0+3))]; m.up(); g.wait_for_timeout(100); ok('lasso : le cadre apparaît',g.locator('.pr3 .put').count()==1); put().tap(); ok('lasso : deux montées',it(901)['pri'] and it(902)['pri'] and g.locator('.pr3 .row:not(.new)').count()==2)
    for v in ('day',):
        for rh in (22,28):
            for n,pr in ((3,0),(12,0),(12,3)):
                base(v,n,pr,rh); g.locator('.tabs >> text=Déplacer').tap(); g.locator('.row[data-pk^="i|c1|9"] .ik').last.tap(); g.wait_for_timeout(40); o=g.evaluate("()=>{const c=document.querySelector('.col'),h=[...document.querySelectorAll('.put')].map(e=>{const a=e.getBoundingClientRect(),b=e.parentNode.getBoundingClientRect();return a.right-b.right});return[c.scrollHeight-c.clientHeight,Math.max(0,...h)]}"); ok(f'tient {v} {rh} {n}/{pr}',max(o)<=1,o)
    print('erreurs',err)
