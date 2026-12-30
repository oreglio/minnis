# Un texte tapé reste entier (< > " &) et ne devient jamais du code, sur aucun écran ni aucune fenêtre
import sys, json; from playwright.sync_api import sync_playwright as P
X='"><img src=x onerror=window.pirate=1>'+"'><b class=pirate>"
STUB="""window.Folio=new Proxy({load:()=>JSON.stringify(JSON.parse(localStorage.k||'[]').map(([k,v])=>[k,JSON.parse(v)])),save:j=>{const m=new Map(JSON.parse(localStorage.k||'[]')),c=JSON.parse(j);for(const k of c.del||[])m.delete(k);for(const[k,v]of c.put||[])m.set(k,v);localStorage.k=JSON.stringify([...m]);return''},onTrial:()=>false},{get:(t,k)=>k in t?t[k]:()=>''})"""
with P() as p:
    err=[]; g=p.chromium.launch(channel='chrome').new_context(locale='fr-FR',viewport={'width':1240,'height':1654}).new_page(); g.set_default_timeout(4000); g.on('pageerror',lambda e:err.append(str(e))); g.add_init_script(STUB); g.goto(sys.argv[1]); g.wait_for_timeout(400)
    ok=lambda n,c,x='':print('OK' if c else 'ECHEC',n,'' if c else x); T=g.evaluate("new Date().toLocaleDateString('sv')"); M=g.evaluate("()=>{const d=new Date();d.setDate(d.getDate()-(d.getDay()+6)%7);return d.toLocaleDateString('sv')}")
    g.evaluate("""([X,d,M])=>{const m=new Map(JSON.parse(localStorage.k)),e=[{i:1,t:X,x:0,y:15,s:17}],q=JSON.parse(m.get('meta')),S=(k,v)=>m.set(k,JSON.stringify(v));
      q.books=[{id:'c1',n:{t:X}},{id:'c2',n:{t:X}},{id:'c3',n:{t:X},arch:d}];q.inbox=[{id:800,e,d,b:'c1'}];q.n=2000;S('meta',q);
      for(const c of ['c1','c2','c3']){S(c+'/x/names',{B01:{t:X},P01:{t:X},P02:{t:X,e},P03:{t:X,arch:d}});S(c+'/x/hab',{h90:{id:'h90',e,days:[0,1,2,3,4,5,6],from:M,to:null,log:{}}});
        S(c+'/m/m900',{id:'m900',d,h:'10:00',place:'P01',e});S(c+'/z/m900/0',e);S(c+'/z/P01/0',e);S(c+'/z/i901/0',e);S(c+'/z/rev'+M+'/0',e);S(c+'/x/zt',{m900:d,P01:d,i901:d});
        for(let i=901;i<910;i++)S(c+'/i/'+i,{id:i,k:i==907?'d':i==908?'n':'t',due:i==905?null:i==906?'2026-01-05':d,first:d,place:i%2?'P01':'B01',e,tx:{s:'',t:X},tv:1,done:i==904?d:undefined,pri:i==903?1:undefined})}
      localStorage.k=JSON.stringify([...m])}""",[X,T,M]); g.reload(); g.wait_for_timeout(500)
    act=lambda a:g.evaluate("a=>{const b=document.createElement('button');b.dataset.a=a;document.body.append(b);b.click();b.remove()}",a)
    sale=lambda:g.evaluate("()=>window.pirate||document.querySelectorAll('.pirate,#dev img,#pop img').length||0"); bad=[]; n=0
    V=['home|','day|'+T,'list|'+T,'week|'+M,'cal|'+T,'all|','notes|','meets|','books|','bl|B01','proj|P01','proj|P03','meet|m900','item|901','inbox|','hab|','rev|'+M,'find|','cfg|','proj|','bl|']
    for v in V:
        act('go|'+v); g.wait_for_timeout(30); n+=1
        if sale(): bad.append(v); g.evaluate("window.pirate=0")
        if v=='find|': g.fill('#q','img'); g.wait_for_timeout(250); sale() and bad.append('recherche')
        # chaque bouton qui ouvre une fenêtre, sans rien valider
        for a in g.evaluate("()=>[...new Set([...document.querySelectorAll('#dev [data-a]')].map(e=>e.dataset.a))].filter(a=>/^(bks|pick|name|when|move|mv|menu|rk|hb|arch|syn|more|pop)/.test(a)).slice(0,25)"):
            act('go|'+v); act(a); n+=1
            if sale(): bad.append(v+' > '+a); g.evaluate("window.pirate=0")
            act('popx')
    act('go|day|'+T); act('foc'); sale() and bad.append('focus'); [act(f'fot|{i}') for i in (901,902)]; act('ulgo'); sale() and bad.append('ultrafocus')
    ok(f'{n} écrans et fenêtres : rien ne s’exécute',n>40 and not bad,(n,bad)); act('go|bl|B01'); ok('texte affiché en entier',X in g.evaluate("document.querySelector('#dev').textContent"),g.inner_text('#dev')[:200]); ok('erreurs',not err,err[:4])
