import sys,json
from playwright.sync_api import sync_playwright as P
with P() as p:
    g=p.chromium.launch(channel='chrome').new_context(viewport={'width':1240,'height':1000}).new_page(); g.set_default_timeout(4000); err=[]; g.on('pageerror',lambda e:err.append(str(e)))
    g.goto(sys.argv[1]); g.wait_for_timeout(600); ok=lambda n,v:print('OK ' if v else 'ECHEC',n); st=lambda:json.loads(g.evaluate("localStorage.getItem('folio-maquette-1')")); it=lambda i:next(x for x in st()['items'] if x['id']==i)
    act=lambda a:g.evaluate("a=>{const b=document.createElement('button');b.dataset.a=a;document.body.append(b);b.click();b.remove()}",a); bg=lambda:g.evaluate("()=>(c=>c.textDecorationLine=='line-through'?'gradient':c.backgroundImage)(getComputedStyle(document.querySelector('.bigink .ttl :is(svg,.tw)')))")
    for k in 'tdn':
        i=next(x['id'] for x in st()['items'] if x['k']==k and not x.get('done')); act(f'go|item|{i}'); ok(k+' : ouverte, case vide',g.locator('.bigink .bx.on').count()==0 and bg()=='none')
        g.click('.bigink .chk'); ok(k+' : cochée dans la fiche, barrée, on y reste '+str(st()['view']),it(i)['done'] and [str(x) for x in st()['view']]==['item',str(i)] and g.locator('.bigink.fait .bx.on').count()==1 and 'gradient' in bg()); g.locator('#dev').screenshot(path=f'fiche_{k}.png')
        o=g.evaluate("()=>{const c=document.querySelector('.col'),b=document.querySelector('.bigink .chk').getBoundingClientRect(),s=document.querySelector('.bigink .ttl :is(svg,.tw)').getBoundingClientRect();return [c.scrollHeight-c.clientHeight,s.left-b.right,b.width]}"); ok(f'tient, sans chevauchement {o}',o[0]<=1 and o[1]>=-1 and o[2]>=30)
        g.click('.bigink .chk'); ok(k+' : rouverte',not it(i).get('done') and bg()=='none')
    print('erreurs',err)
