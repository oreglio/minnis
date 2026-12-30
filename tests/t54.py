# Une tâche tapée au clavier s’affiche comme une tâche passée en « Aa » : même police, même taille, même bord gauche
import sys, json; from playwright.sync_api import sync_playwright as P
STUB="""window.READS=[];window.Folio=new Proxy({load:()=>JSON.stringify(JSON.parse(localStorage.k||'[]').map(([k,v])=>[k,JSON.parse(v)])),save:j=>{const m=new Map(JSON.parse(localStorage.k||'[]')),c=JSON.parse(j);for(const k of c.del||[])m.delete(k);for(const[k,v]of c.put||[])m.set(k,v);localStorage.k=JSON.stringify([...m]);return ''},reader:()=>window.RS||'ready',read:j=>{READS.push(JSON.parse(j))},lastBackup:()=>'',status:()=>'Folio',calendars:()=>'[]',fast:()=>true,agenda:()=>false},{get:(t,k)=>k in t?t[k]:()=>''})"""
with P() as p:
    g=p.chromium.launch(channel='chrome').new_context(viewport={'width':1240,'height':1654}).new_page(); err=[]; g.on('pageerror',lambda e:err.append(str(e))); g.add_init_script(STUB); g.goto(sys.argv[1]); g.wait_for_timeout(400); T=g.evaluate("new Date().toLocaleDateString('sv')")
    act=lambda a:g.evaluate("a=>{const b=document.createElement('button');b.dataset.a=a;document.body.append(b);b.click();b.remove()}",a); g.click('body',position={'x':5,'y':5})
    ok=lambda n,c,x='':print('OK' if c else 'ECHEC',n,'' if c else x)
    for fw in ('','plexcond+','inter','plexmono'):
        g.evaluate("""([d,fw])=>{const m=new Map(JSON.parse(localStorage.k||'[]')),M=JSON.parse(m.get('meta')),I=(id,o)=>m.set('c1/i/'+id,JSON.stringify({id,k:'t',due:d,first:d,place:'B01',e:[{t:'Même titre',x:0,y:15,s:17}],...o}));I(901,{e:[{t:'x',x:0,y:15,s:17}],tx:{s:'',t:'Même titre'},tv:1});I(902,{});M.fw=fw;m.set('meta',JSON.stringify(M));localStorage.k=JSON.stringify([...m])}""",[T,fw]); g.reload(); g.wait_for_timeout(600)
        for v in ('home|','day|'+T,'all|','bl|B01'):
            act('go|'+v); g.wait_for_timeout(60); r=g.evaluate("[...document.querySelectorAll('.col .tw')].filter(e=>/même titre/i.test(e.textContent)).map(e=>{const r=e.getBoundingClientRect(),c=getComputedStyle(e);return [Math.round(r.left),Math.round(r.height*10)/10,c.fontSize,c.fontFamily].join(' ')})"); ok(f'{fw or "caveat"} {v[:4]} : pareil',len(r)==2 and r[0]==r[1],r)
        s=[]
        for i in (901,902): act(f'go|item|{i}'); g.wait_for_timeout(60); s.append(g.evaluate("(()=>{const e=document.querySelector('.ttl .tw');return e&&getComputedStyle(e).fontSize})()"))
        ok(f'{fw or "caveat"} fiche : pareil',s[0] and s[0]==s[1],s)
    fs=['']+g.evaluate("[...new Set([...document.fonts].map(f=>f.family.replace(/['\"]/g,'')).filter(f=>f.startsWith('F-')).map(f=>f.slice(2)))]"); bad=[]
    for fn in [x+y for x in fs for y in ('','+')]:
        g.evaluate("""([d,fn])=>{const m=new Map(JSON.parse(localStorage.k||'[]')),M=JSON.parse(m.get('meta'));m.set('c1/m/m950',JSON.stringify({id:'m950',d,h:'20:00',place:null,e:[{t:'Réunion',x:0,y:15,s:17}]}));M.fw='';M.fn=fn;m.set('meta',JSON.stringify(M));localStorage.k=JSON.stringify([...m])}""",[T,fn]); g.reload(); g.wait_for_timeout(350); act('go|home|'); g.wait_for_timeout(120)
        r=g.evaluate("(()=>{const b=[...document.querySelectorAll('.row.hm button>b')].find(e=>e.textContent=='20:00');if(!b)return null;const t=b.closest('.row').querySelector('.tw'),q=document.createRange();q.selectNodeContents(b);const u=document.querySelector('.col').getBoundingClientRect().width/388;return (t.getBoundingClientRect().left-q.getBoundingClientRect().right)/u})()"); (r is None or r<1.5) and bad.append((fn,r))
        fn=='outfit' and g.screenshot(path=sys.argv[2]+'/hm.png',clip={'x':0,'y':100,'width':760,'height':700})
    X="[...document.querySelectorAll('.row.hm .tw')].map(e=>Math.round(e.getBoundingClientRect().left*10)/10)"; a=g.evaluate(X); ok('accueil avec réunion : titres alignés',len(a)==3 and len(set(a))==1,a)
    g.evaluate("(()=>{const m=new Map(JSON.parse(localStorage.k));m.delete('c1/m/m950');localStorage.k=JSON.stringify([...m])})()"); g.reload(); g.wait_for_timeout(350); act('go|home|'); b=g.evaluate(X); ok('accueil sans réunion : plus serré, et aligné',len(b)==2 and len(set(b))==1 and b[0]<a[0],(a,b)); g.screenshot(path=sys.argv[2]+'/hm2.png',clip={'x':0,'y':100,'width':760,'height':600})
    ok(f'accueil : l’heure ne touche pas le titre, {len(fs)*2} polices',not bad,bad)
    for fw in ('','outfit','plexcond+','playwrite+'):
        g.evaluate("""([d,fw])=>{const m=new Map(JSON.parse(localStorage.k)),M=JSON.parse(m.get('meta'));m.set('c1/i/902',JSON.stringify({id:902,k:'t',due:d,first:d,place:'B01',e:[{t:'Préparer la réunion de jeudi, À Évry, français et goûter, la page à relire',x:0,y:15,s:17}]}));M.fw=fw;M.fn='';m.set('meta',JSON.stringify(M));localStorage.k=JSON.stringify([...m])}""",[T,fw]); g.reload(); g.wait_for_timeout(450); act('go|item|902'); g.wait_for_timeout(100)
        r=g.evaluate("(()=>{const e=document.querySelector('.ttl .tw'),a=e.getBoundingClientRect(),b=document.querySelector('.bigink').getBoundingClientRect(),h=parseFloat(getComputedStyle(e).fontSize);return [a.top>=b.top-1&&a.bottom<=b.bottom+1,Math.round((a.height/h-.16)/1.35*10)/10]})()"); ok(f'titre long, {fw or "caveat"} : deux lignes, dans son cadre',r[0] and r[1]==2,r)
    print('erreurs',err)
