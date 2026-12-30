# « Aa » sur le nom d’un carnet, ouvert ou non
import sys, json; from playwright.sync_api import sync_playwright as P
STUB="""window.READS=[];window.Folio=new Proxy({load:()=>JSON.stringify(JSON.parse(localStorage.k||'[]').map(([k,v])=>[k,JSON.parse(v)])),save:j=>{const m=new Map(JSON.parse(localStorage.k||'[]')),c=JSON.parse(j);for(const k of c.del||[])m.delete(k);for(const[k,v]of c.put||[])m.set(k,v);localStorage.k=JSON.stringify([...m]);return ''},reader:()=>window.RS||'ready',read:j=>{READS.push(JSON.parse(j))},lastBackup:()=>'',status:()=>'Folio',calendars:()=>'[]',fast:()=>true,agenda:()=>false},{get:(t,k)=>k in t?t[k]:()=>''})"""
with P() as p:
    err=[]; g=p.chromium.launch(channel='chrome').new_context(locale='fr-FR',viewport={'width':1240,'height':1654}).new_page(); g.set_default_timeout(4000); g.on('pageerror',lambda e:err.append(str(e))); g.add_init_script(STUB); g.goto(sys.argv[1]); g.wait_for_timeout(400); T=g.evaluate("new Date().toLocaleDateString('sv')"); Yd=g.evaluate("(()=>{const x=new Date();x.setDate(x.getDate()-1);return x.toLocaleDateString('sv')})()")
    act=lambda a:g.evaluate("a=>{const b=document.createElement('button');b.dataset.a=a;document.body.append(b);b.click();b.remove()}",a)
    def reads(): r=g.evaluate('READS.flat()'); g.evaluate('READS.length=0'); return r
    def lu(r,t): g.evaluate("l=>folio.read(l)",[{'b':x['b'],'k':x['k'],'sig':x['sig'],'t':t,'a':''} for x in r]); g.wait_for_timeout(120)
    g.evaluate("""([d,y])=>{const m=new Map(JSON.parse(localStorage.k||'[]')),M=JSON.parse(m.get('meta')),z=x=>({p:[x,20,x+8,4,x+16,20,x+20,8]}),I=(id,t,o)=>m.set('c1/i/'+id,JSON.stringify({id,k:'t',due:d,first:d,place:'P01',e:[{t,x:0,y:15,s:17}],...o}));I(901,'Taux impôts à changer',{due:y,first:y});I(902,'Check tri emails',{due:y,first:y});I(903,'DL opé banque',{pri:true});I(904,'Appeler Zoé',{});I(905,'Relancer le devis',{done:d});I(906,'Payer la cantine',{done:d});m.set('c1/x/names',JSON.stringify({B01:{t:'À trier'},P01:{e:[z(0),z(30),z(60),z(90)]},B02:{e:[z(0),z(30)]}}));M.fw='plexcond+';M.fn='outfit';M.hdn=0;m.set('meta',JSON.stringify(M));localStorage.k=JSON.stringify([...m])}""",[T,Yd]); g.reload(); g.wait_for_timeout(600)
    ok=lambda n,c,x='':print('OK' if c else 'ECHEC',n,'' if c else x)
    g.evaluate("""()=>{const m=new Map(JSON.parse(localStorage.k)),M=JSON.parse(m.get('meta')),z=x=>({p:[x,20,x+8,4,x+16,20,x+20,8]});M.books=[{id:'c1',n:{e:[z(0),z(30)]}},{id:'c2',n:{e:[z(0),z(30),z(60)]}},{id:'c3',n:{t:'Tapé'}}];for(const c of ['c2','c3'])m.set(c+'/x/names',JSON.stringify({B01:{t:'À trier'}}));m.set('meta',JSON.stringify(M));localStorage.k=JSON.stringify([...m])}"""); g.reload(); g.wait_for_timeout(600)
    B=lambda k:next(b['n'] for b in next(json.loads(v) for q,v in g.evaluate('JSON.parse(localStorage.k)') if q=='meta')['books'] if b['id']==k)
    card=lambda k:g.locator(f'.bkc:has([data-a="open|{k}"])'); p0=[]
    fit=lambda:g.evaluate("[...document.querySelectorAll('.bkc .p')].every(e=>{const q=e.getBoundingClientRect(),c=e.closest('.bkc').getBoundingClientRect();return q.left>=c.left&&q.right<=c.right&&q.bottom<=c.bottom})")
    def conv(k,t):
        global p0
        card(k).locator('text=Aa').click(); ok(k+' : lecture en cours','Lecture…' in card(k).inner_text()); p0+=reads(); r=[x for x in p0 if x['k']=='k'+k][-1:]; ok(k+' : lecture demandée',len(r)==1 and r[0]['b']==k,r); lu(r,t)
    act('go|books|'); ok('nom tapé : pas de « Aa »','Aa' not in card('c3').inner_text() and card('c1').locator('text=Aa').count()==1); e1,e2=B('c1')['e'],B('c2')['e']
    conv('c1','Travail'); ok('ouvert : en texte, encre gardée','TRAVAIL' in card('c1').inner_text() and B('c1')['e']==e1 and B('c1')['tv']==1,B('c1'))
    conv('c2','Maison'); ok('autre carnet : en texte aussi','MAISON' in card('c2').inner_text() and B('c2')['e']==e2); ok('boutons dans la carte',fit()); g.screenshot(path='bk_a.png')
    card('c2').locator('text=Corriger').click(); ok('l’original est montré',g.locator('.pop .orig svg').count()==1); g.fill('#tx','Maison bleue'); g.click('.pop >> text=Enregistrer'); ok('corrigé, sur la même page','MAISON BLEUE' in card('c2').inner_text())
    card('c2').locator('text=Aa').click(); ok('retour à l’écriture',card('c2').locator('.t svg').count()==1); card('c2').locator('text=Aa').click(); ok('correction gardée','MAISON BLEUE' in card('c2').inner_text())
    act('go|day|'+T); ok('en haut de page','TRAVAIL' in g.inner_text('.eye .bk')); g.screenshot(path='bk_b.png'); g.click('.eye .bk'); ok('dans le menu des carnets','MAISON BLEUE' in g.inner_text('.pop')); g.screenshot(path='bk_c.png'); act('bkgo|c2'); ok('ouvert, son nom suit','MAISON BLEUE' in g.inner_text('.eye .bk')); act('bkgo|c1')
    def vide(t='Autre'):
        while r:=reads(): lu(r,t)
    def new(d=0):
        z=g.locator('svg[data-name]').bounding_box(); y=z['y']+z['height']/2
        for x in (40+d,90): g.mouse.move(z['x']+x,y+10); g.mouse.down(); g.mouse.move(z['x']+x+20,y-15); g.mouse.move(z['x']+x+35,y+10); g.mouse.up()
        act('nameok'); g.wait_for_timeout(120)
    act('go|books|'); act('name|Cc2'); new(); ok('renommé sans « Aa » : l’écriture',card('c2').locator('.t svg').count()==1 and 'av' not in B('c2') and 'tx' not in B('c2')); vide()
    g.click('.nb [aria-label="Passer en texte ce que j’écris"]'); act('name|Cc2'); new(9); ok('« Aa » allumé : en attente',B('c2').get('av')==1,B('c2')); r=[x for x in reads() if x['k']=='kc2']; lu(r,'Jardin'); ok('passe seul en texte','JARDIN' in card('c2').inner_text() and 'av' not in B('c2'),(r,B('c2')))
    act('name|+C'); new(17); n=[b['id'] for b in next(json.loads(v) for q,v in g.evaluate('JSON.parse(localStorage.k)') if q=='meta')['books']][-1]; r=[x for x in reads() if x['k']=='k'+n]; ok('nouveau carnet : lu tout seul',B(n).get('av')==1 and len(r)==1,(n,B(n))); lu(r,'Voyage'); ok('nouveau carnet : en texte',B(n).get('tx',{}).get('t')=='Voyage',B(n))
    act('go|find|'); g.fill('#q','jardin'); g.wait_for_timeout(250); ok('se retrouve par la recherche',g.locator('.hit').count()==1,g.inner_text('#hits')); g.locator('.hit').first.click(); ok('et y mène',g.locator('.bkc').count()==4,g.locator('.bkc').count())
    g.reload(); g.wait_for_timeout(500); act('go|books|'); ok('gardé après fermeture','JARDIN' in card('c2').inner_text() and 'TRAVAIL' in card('c1').inner_text()); print('erreurs',err)
