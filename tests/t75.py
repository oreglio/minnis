# Faults of the 0.46 review, on the tablet: a stroke kept through a full storage, every list reaches all its lines, a closed notebook stays closed
import sys, json, re; from pathlib import Path; from playwright.sync_api import sync_playwright as P
D=Path(__file__).parent; STUB=re.search(r'STUB="""(.*?)"""',(D/'t59.py').read_text(),re.S)[1]; T='2027-01-14'; W='2027-01-11'
ok=lambda n,v,d='':print('OK ' if v else 'ECHEC',n,'' if v else str(d)[:600]); err=[]
e=lambda t:[{'t':t,'x':0,'y':15,'s':17}]
def data(meta={},rows=[],hab=None):
    m={'n':900,'today':T,'view':['home',''],'back':[],'book':'c1','books':[{'id':'c1','n':{'t':'Travail'}}],'lang':'fr','rh':22,'side':'R','bg':'grid','pw':1.25,'tool':'pen',**meta}
    return [['meta',m],['c1/x/names',{'B01':{'t':'Divers'},'P01':{'t':'Site'}}],*([['c1/x/hab',hab]] if hab else []),*[[f"c1/{'m' if str(r['id'])[0]=='m' else 'i'}/{r['id']}",r] for r in rows]]
with P() as p:
    b=p.chromium.launch(channel='chrome')
    def page(R):
        g=b.new_context(viewport={'width':1240,'height':1654},locale='fr-FR').new_page(); g.set_default_timeout(4000); g.clock.set_fixed_time(T+'T10:00:00'); g.on('pageerror',lambda x:err.append(str(x)))
        g.add_init_script("if(!localStorage.k)localStorage.k=%s;"%json.dumps(json.dumps([[k,json.dumps(v)] for k,v in R]))+STUB); g.goto(sys.argv[1]); g.wait_for_selector('.col'); return g
    act=lambda g,a:(g.evaluate("a=>{const b=document.createElement('button');b.dataset.a=a;document.body.append(b);b.click();b.remove()}",a),g.wait_for_timeout(60)); db=lambda g:{k:json.loads(v) for k,v in json.loads(g.evaluate("localStorage.k"))}
    # A stroke whose save failed, then another one: a sudden stop loses neither
    g=page(data())
    def trait(x):
        z=g.locator('.col svg[data-new^="t|"]').first.bounding_box(); g.mouse.move(z['x']+x,z['y']+18); g.mouse.down()
        for i in range(1,9): g.mouse.move(z['x']+x+i*9,z['y']+(8 if i%2 else 30))
        g.mouse.up(); g.wait_for_timeout(50)
    act(g,'go|day|'+T); trait(20); ok('first stroke kept',len(db(g).get('draft',[]))==1); g.evaluate("window.FULL=1"); act(g,'go|day|'+T); ok('its task could not be saved',g.locator('#unsaved').count()==1 and not [k for k in db(g) if '/i/' in k])
    g.evaluate("window.FULL=0"); trait(20); g.evaluate("addEventListener('pagehide',e=>e.stopImmediatePropagation(),true)"); g.evaluate("window.FULL=1"); g.reload(); g.wait_for_selector('.col'); n=sum('/i/' in k for k in db(g)); ok('sudden stop: both strokes are there',n==2,(n,list(db(g))))
    # Each list, too long for the page: its own buttons lead to all its lines
    task=lambda i,**k:dict({'id':i,'k':'t','due':None,'first':None,'place':None,'e':e(f'L{i}.')},**k)
    LONG={'week':[task(i,w=W) for i in range(100,135)],'todo':[task(i,due=T,first=T) for i in range(100,135)],'now':[task(i,due=T,first=T) for i in range(100,135)],'late':[task(i,due='2027-01-12',first='2027-01-12') for i in range(100,135)],
          'notes':[task(i,k='n',due=T,first=T) for i in range(100,135)],'meet':[{'id':f'm{i}','d':T,'h':'','place':None,'e':e(f'L{i}.')} for i in range(100,135)]}
    for view,names in (('home',('now',)),('day',('todo','week','late','notes','meet'))):
        for name in names:
            for more in ([],[x for x in names if x!=name]) if len(names)>1 else ([],):
                g=page(data({'pg':{view:[name,*more]}},LONG[name])); act(g,'go|'+('home|' if view=='home' else 'day|'+T)); seen=set()
                for _ in range(40):
                    n=len(seen); seen|=set(re.findall(r'L(\d+)\.',g.inner_text('.col'))); q=g.locator('.col button').filter(has_text=re.compile(r'de plus|Tout voir|Page suivante|reportée|Suivant')); 
                    if not q.count() or (_ and n==len(seen)): break
                    q.last.click(); g.wait_for_timeout(40)
                ok(f'{view}, {name}{" with others" if more else ""}: all 35 can be reached',len(seen)==35,(len(seen),g.inner_text('.col')[:300]))
    # A closed notebook: a habit cannot be paused
    hab={'h5':{'id':'h5','e':e('Lire'),'days':[0,1,2,3,4,5,6],'from':W,'to':None,'log':{}}}
    g=page(data({'books':[{'id':'c1','n':{'t':'Travail'},'arch':1},{'id':'c2','n':{'t':'Perso'}}]},[],hab)); act(g,'go|habit|h5'); act(g,'hpz|h5'); ok('closed notebook: no pause',not db(g)['c1/x/hab']['h5'].get('off'),db(g)['c1/x/hab'])
    g=page(data({},[],hab)); act(g,'hpz|h5'); ok('open notebook: pause works',bool(db(g)['c1/x/hab']['h5'].get('off')))
    print('erreurs',err)
