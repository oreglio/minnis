# Settings: sections hidden and shown again, the languages, updates from GitHub
import sys, json, re; from playwright.sync_api import sync_playwright as P
DATES={w.lower().strip('.') for l in re.findall(r"list\(\s*'([^']+)'",open(__file__.rsplit('/',1)[0]+'/../ui/src/i18n/languages.js').read()) for w in l.split()}
date=lambda w:all(x in DATES or len(x)==1 or x=='de' for x in re.findall(r'[^\W\d_]+(?:-feira)?',w.lower()))
O=sys.argv[2] if len(sys.argv)>2 else '.'
STUB="""window.CALLS=[];window.READER={lang:'fr-FR',st:'ready'};window.M={st:'',on:true,src:'github',auto:false,v:'0.44'};window.Folio=new Proxy({load:()=>JSON.stringify(JSON.parse(localStorage.k||'[]').map(([k,v])=>[k,JSON.parse(v)])),save:j=>{const m=new Map(JSON.parse(localStorage.k||'[]')),c=JSON.parse(j);for(const k of c.del||[])m.delete(k);for(const[k,v]of c.put||[])m.set(k,v);localStorage.k=JSON.stringify([...m]);return ''},sync:()=>'',maj:()=>JSON.stringify(M),majDo:w=>{CALLS.push(w);if(w=='daily')M.auto=true;if(w=='manual')M.auto=false},reader:()=>READER.st,readerLang:()=>READER.lang,readIn:(t,g)=>{CALLS.push('readIn '+t+' '+g);if(g)READER.lang=t},read:()=>{},lastBackup:()=>'',status:()=>'Minnis',calendars:()=>'[]',fast:()=>true,agenda:()=>false},{get:(t,k)=>k in t?t[k]:()=>''})"""
ok=lambda n,v,d='':print('OK ' if v else 'ECHEC',n,'' if v else str(d)[:400]); err=[]
with P() as p:
    b=p.chromium.launch(channel='chrome')
    def new(locale='fr-FR'):
        g=b.new_context(viewport={'width':1240,'height':1654},locale=locale).new_page(); g.set_default_timeout(4000); g.clock.set_fixed_time('2027-01-14T10:00:00'); g.on('pageerror',lambda e:err.append(str(e))); g.on('console',lambda m:'erreur' in m.text and err.append(m.text[:300])); g.add_init_script(STUB+";window.folioMiss=new Set()"); g.goto(sys.argv[1]); g.wait_for_timeout(400); return g
    g=new(); act=lambda a:(g.evaluate("a=>{const b=document.createElement('button');b.dataset.a=a;document.body.append(b);b.click();b.remove()}",a),g.wait_for_timeout(60)); N=lambda s:g.locator(s).count(); T=lambda s='.pg':g.inner_text(s); shot=lambda n:g.screenshot(path=f'{O}/reglages-{n}.png'); base=lambda:[x for x in json.loads(g.evaluate('localStorage.k')) if x[0]!='meta']; fits=lambda:g.evaluate("()=>{const c=document.querySelector('.col');return c.scrollHeight-c.clientHeight}")
    # A project with a task for today
    act('cfg|pw|1.8'); act('cfg|pw|1.25')
    g.evaluate("""()=>{const m=new Map(JSON.parse(localStorage.k));m.set('c1/x/names',JSON.stringify({B01:{t:'À trier'},P01:{t:'Site'}}));m.set('c1/i/901',JSON.stringify({id:901,k:'t',due:'2027-01-14',first:'2027-01-14',place:'P01',e:[{t:'Appeler Léa',x:0,y:15,s:17}]}));localStorage.setItem('k2',JSON.stringify([...m]))}"""); g.add_init_script("if(localStorage.k2){localStorage.k=localStorage.k2;delete localStorage.k2}"); g.reload(); g.wait_for_timeout(400)
    TODAY='go|day|2027-01-14'; act(TODAY); ok('at first: all shown',N('#rp')==1 and N('.bk')==1 and N('.pj')==1,T()[:200]); before=base()
    act('go|cfg|'); ok('settings fit',fits()<=1,fits()); shot('page'); g.click('.col >> text=Sections'); ok('window',T('.pop h3')=='Sections'); shot('sections'); ok('it fits',g.evaluate("()=>{const p=document.querySelector('.pop').getBoundingClientRect();return [...document.querySelectorAll('.pop .p')].every(b=>b.getBoundingClientRect().right<=p.right&&b.scrollWidth<=b.clientWidth+1)}"))
    g.click('.pop [data-a="cfg|hp|1"]'); ok('projects hidden, the window stays',N('#rp')==0 and N('.pop')==1); g.click('.pop [data-a="cfg|hc|1"]'); ok('notebooks hidden, and it says which is shown',N('.bk')==0 and 'Seul le carnet ouvert' in T('.pop')); g.click('.pop [data-a="hbv|2"]'); ok('habits: tab',N('.pop')==1 and 'Habitudes' in T('.ft')); g.click('.pop [data-a="hbv|"]'); ok('habits: hidden','Habitudes' not in T('.ft')); act('popx')
    act(TODAY); shot('jour'); ok('day: no project cards, the task is still there',N('.pj')==0 and 'Appeler Léa' in T('.col'),T('.col')[:300]); act('go|item|901'); ok('its project still shows on it','P01' in T('.col'))
    act('pick|item|901'); ok('filing: lists only',N('.pop [data-a="choose|P01"]')==0 and N('.pop [data-a="choose|B01"]')==1 and N('.pop [data-a="name|+P"]')==0); shot('ranger'); act('popx'); act('go|hub|B'); ok('Backlog: no Projects tab',N('.tabs .p')==0)
    act('go|notes|'); ok('notes: no Projects filter',N('[data-a="nf|f|p"]')==0); act('go|all|'); ok('tasks: by list',N('[data-a="tf|g|place"] >> text=Liste')==1)
    for v in ('home|','inbox|','find|','wks|','week|2027-01-11','cal|2027-01-14','rev|2027-01-11','proj|P01','hub|P','books|'): act('go|'+v)
    ok('every page opens',not err,err); ok('nothing erased',base()==before); g.reload(); g.wait_for_timeout(400); act(TODAY); ok('kept after a restart',N('#rp')==0 and N('.bk')==0)
    act('cfg|hp|'); act('cfg|hc|'); act(TODAY); ok('shown again',N('#rp')==1 and N('.bk')==1 and N('.pj')==1)
    # Languages
    act('go|cfg|'); g.click('.col [data-a="lang"]'); names=g.locator('.pop .lgs .p').all_inner_texts(); ok('eight languages',len(names)==8 and names[0]=='Français',names); shot('langues'); ok('French read in French: nothing to offer',N('[data-a=rdlang]')==0); g.click('.pop >> text=Čeština'); ok('chosen at once',g.evaluate("document.documentElement.lang")=='cs' and N('.pop')==1); ok('reading is asked to follow','readIn cs-CZ false' in g.evaluate('CALLS')); ok('offers to read in Czech',N('[data-a=rdlang]')==1); shot('tcheque'); g.click('[data-a=rdlang]'); ok('downloads','readIn cs-CZ true' in g.evaluate('CALLS')); act('lang'); ok('then nothing left to offer',N('[data-a=rdlang]')==0); act('popx')
    for L in ('de','es','it','pt','nl','cs','en'):
        act('cfg|lang|'+L); g.evaluate('folioMiss.clear()'); bad=[]
        for v in ('home|','day|2027-01-14','week|2027-01-11','rev|2027-01-11','wks|','cal|2027-01-14','all|','meets|','notes|','find|','cfg|','hub|B','hub|P','item|901','inbox|','books|','pol|','news|'):
            act('go|'+v)
            if fits()>1: bad.append(v+' too tall')
            o=g.evaluate("()=>{const R=e=>e.getBoundingClientRect(),c=R(document.querySelector('.pg'));return [...document.querySelectorAll('.p,.rt,.ft button')].filter(b=>b.offsetParent&&(R(b).right>c.right+1||b.scrollWidth>b.clientWidth+2)).map(b=>b.innerText.trim())}")
            if o: bad.append((v,o[:4]))
            x=g.evaluate("()=>{const E=document.querySelector('.eye'),B=document.querySelector('.col>.tabs');if(!E||!B||!B.children.length)return 0;const r=document.createRange();r.selectNodeContents(E);return Math.round(r.getBoundingClientRect().right-B.getBoundingClientRect().left)}")
            if x>0: bad.append((v,'heading under buttons',x))
            if v in ('home|','day|2027-01-14','cfg|','all|'): shot(f'{L}-{v.split("|")[0]}')
        for a in ('sec','lang','majp','when|901','rep|901','pick|item|901','bks','kind|901'):
            act(a)
            if N('.pop'):
                o=g.evaluate("()=>{const R=e=>e.getBoundingClientRect(),c=R(document.querySelector('.pop'));return [...document.querySelectorAll('.pop .p')].filter(b=>R(b).right>c.right+1||b.scrollWidth>b.clientWidth+2).map(b=>b.innerText.trim())}")
                if o: bad.append((a,o))
                if a in ('sec','majp'): shot(f'{L}-{a}')
            act('popx')
        miss=[w for w in g.evaluate('[...folioMiss]') if not date(w) and not re.search(r'^(Aa|Navigation|Focus|Backlog|MINNIS|BACKLOG)$|Minnis$|^[A-Z]\d\d|Work|Perso|Site|À trier|Léa',w)]; ok(L+': all fits',not bad,bad); ok(L+': all translated',not miss,miss)
    act('cfg|lang|fr')
    # Updates
    act('go|cfg|'); g.click('.col [data-a=majp]'); ok('asked because it was opened','check' in g.evaluate('CALLS')); shot('maj'); ok('manual by default',N('.pop [data-a="majdo|manual"].on')==1 and 'GitHub' in T('.pop')); g.click('.pop [data-a="majdo|daily"]'); ok('once a day',N('.pop [data-a="majdo|daily"].on')==1); g.evaluate("()=>{Object.assign(M,{st:'new',name:'0.45',notes:['One','Two'],size:17e6});folio.sync()}"); act('majp'); ok('a new version, and its button','Version 0.45' in T('.pop') and N('.pop [data-a="majdo|go"]')==1); shot('maj-dispo'); g.click('.pop [data-a="majdo|go"]'); ok('starts','go' in g.evaluate('CALLS'))
    g.evaluate("()=>{M.src='server';M.st='none';delete M.name;folio.sync()}"); act('majp'); ok('private server: no GitHub',N('.pop [data-a="majdo|daily"]')==0 and 'GitHub' not in T('.pop')); act('popx')
    # First start in the language of the device
    for loc,L,w in (('cs-CZ','cs','K roztřídění'),('de-AT','de','Zu sortieren'),('ja-JP','en','To sort')):
        g=new(loc); ok(loc+': first start',g.evaluate("document.documentElement.lang")==L and w in g.evaluate('localStorage.k||""'),g.evaluate("document.documentElement.lang"))
    print('erreurs',err)
