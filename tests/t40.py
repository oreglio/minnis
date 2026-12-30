# Synchro : réglage, fenêtre, confirmations, carnets ; page À ranger et note rapide sur une ligne (Android simulé)
import sys,json; from playwright.sync_api import sync_playwright as P
ok=lambda n,v,d='':print('OK ' if v else 'ECHEC',n,'' if v else str(d)[:400]); ACT="a=>{const b=document.createElement('button');b.dataset.a=a;document.body.append(b);b.click();b.remove()}"; err=[]
STUB="""window.DB=new Map;window.LOG=[];window.ST={on:false,busy:false,err:'',at:0,off:[],host:'exemple.test',code:'008J4CT4ANK7F24SNAXWSQFEZW'};
window.Folio=new Proxy({load:()=>'[]',save:()=>'',sync:()=>NOSYNC?'':JSON.stringify(ST),syncQr:()=>'101/010/111',syncDo:w=>{LOG.push(w)},syncOff:w=>{LOG.push(w);ST.off=JSON.parse(w)}},{get:(t,k)=>k in t?t[k]:()=>''});window.NOSYNC=false"""
with P() as p:
    g=p.chromium.launch(channel='chrome').new_context(locale='fr-FR',viewport={'width':1240,'height':1000}).new_page(); g.set_default_timeout(4000); g.on('pageerror',lambda e:err.append(str(e))); g.add_init_script(STUB); g.goto(sys.argv[1]); g.wait_for_timeout(400); act=lambda a:g.evaluate(ACT,a); L=lambda:g.evaluate('LOG'); T=lambda:g.inner_text('#dev')
    act('go|cfg|'); ok('éteinte par défaut','Téléphone et ordinateur' in T()); g.click('text=Téléphone et ordinateur'); ok('explique avant d’activer','cocher et ajouter' in g.inner_text('.pop') and 'exemple.test' in g.inner_text('.pop') and g.locator('.qr').count()==0 and L()==[]); g.click('.pop >> text=Activer'); ok('activer',L()==['start'])
    g.evaluate("()=>{ST.on=true;ST.at=Date.now();folio.sync()}"); ok('QR, code et adresse',g.locator('.qr path').get_attribute('d').count('M')==6 and '008J4-CT4AN-K7F24-SNAXW-SQFEZ-W' in g.inner_text('.pop') and 'À jour,' in g.inner_text('.pop'))
    g.click('.pop >> text=Perso'); ok('garder un carnet sur la tablette',L()[-1]=='["c2"]' and '✓' not in g.locator('.pop [data-a="syb|c2"]').inner_text()); n=len(L()); act('syb|c1'); ok('toujours un carnet envoyé',len(L())==n)
    for t,w in (('Arrêter','stop'),('Changer le code','renew')):
        n=len(L()); g.click('.pop >> text='+t); ok(t+' : demande d’abord',len(L())==n); g.click('.pop >> text=Annuler'); ok('annuler',len(L())==n); g.click('.pop >> text='+t); g.locator('.pop .go .on').click(); ok(t,L()[-1]==w)
    g.evaluate("()=>{ST.err='Pas de réseau. L’envoi reprendra tout seul.';folio.sync()}"); ok('erreur visible','Pas de réseau' in g.inner_text('.pop')); act('cfg|lang|en'); act('syp'); ok('anglais',not any(x in g.inner_text('.pop') for x in ('réseau','Carnets','Arrêter','Ordinateur','À jour')),g.inner_text('.pop')); act('popx'); ok('réglages tiennent',g.evaluate("()=>{const c=document.querySelector('.col');return c.scrollHeight-c.clientHeight}")<=1); act('cfg|lang|fr')
    g.evaluate("()=>{NOSYNC=true;folio.sync()}"); ok('sans serveur : pas de réglage','Synchro' not in T())
    g.goto(sys.argv[1]); act('go|home|')
    for i in range(12):
        z=g.locator('.qk svg').bounding_box(); g.mouse.move(z['x']+20,z['y']+20); g.mouse.down(); [g.mouse.move(z['x']+20+j*9,z['y']+(12 if j%2 else 30)) for j in range(1,12)]; g.mouse.up(); act('keepq')
    H=g.evaluate("()=>[document.querySelector('.qk').offsetHeight/document.querySelector('.pg').offsetWidth,(c=>c.scrollHeight-c.clientHeight)(document.querySelector('.col'))]"); ok('note rapide sur une ligne',H[0]<.09 and H[1]<=1,H)
    for h in (22,28):
        act(f'cfg|rh|{h}'); act('go|inbox|'); q=g.evaluate("()=>{const r=s=>document.querySelector(s).getBoundingClientRect();return[r('.act').top-r('.grp').bottom,r('.ft').top-r('.act').bottom]}"); ok(f'À ranger pleine, lignes {h} : actions à part',q[0]>=0 and q[1]>=0,q)
    ok('rien de choisi, résumé présent','ligne' in g.inner_text('.act') and g.locator('.act button').count()==2); print('erreurs',err)
