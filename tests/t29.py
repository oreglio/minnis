# Icônes : stylo normal, gras, lasso ; barre partagée en trois
import sys,json
from playwright.sync_api import sync_playwright as P
with P() as p:
    g=p.chromium.launch(channel='chrome').new_context(viewport={'width':1240,'height':1000}).new_page(); g.set_default_timeout(4000); err=[]; g.on('pageerror',lambda e:err.append(str(e))); g.goto(sys.argv[1]); g.wait_for_timeout(600)
    ok=lambda n,v,d='':print('OK ' if v else 'ECHEC',n,'' if v else d); st=lambda:json.loads(g.evaluate("localStorage.getItem('folio-maquette-1')")); it=lambda i:next((x for x in st()['items'] if x['id']==i),None)
    def act(a): g.evaluate("a=>{const b=document.createElement('button');b.dataset.a=a;document.body.append(b);b.click();b.remove()}",a)
    m=g.mouse; bb=lambda s,i=0:g.locator(s).nth(i).bounding_box(); bar=lambda:g.locator('.mb b').inner_text() if g.locator('.mb b').count() else ''; shot=lambda n:g.locator('#dev').screenshot(path=f'li{n}.png')
    L='.nb [aria-label^="Lasso"]'; G='.nb [aria-label="Stylo gras"]'; F='.nb [aria-label="Stylo normal"]'; on=lambda s:'on' in g.locator(s).get_attribute('class').split()
    def zig(s): z=bb(s); x,y=z['x']+20,z['y']+z['height']/2; m.move(x,y); m.down(); [m.move(x+k*9,y+(k%2)*8-4) for k in range(9)]; m.up(); return x-8,y-14,x+90,y+14
    def loop(x0,y0,x1,y1): m.move(x0,y0); m.down(); [m.move(a,b,steps=8) for a,b in ((x1,y0),(x1,y1),(x0,y1),(x0,y0+3))]; m.up(); g.wait_for_timeout(80)
    def tour(*ids):
        r=[bb(f'.row .ik[data-a$="|{i}"] :is(svg,.tw)') for i in ids]; loop(min(q['x'] for q in r)-8,min(q['y'] for q in r)-4,max(q['x']+q['width'] for q in r)+8,max(q['y']+q['height'] for q in r)+4)
    act('go|day|2026-12-28'); shot(1); h=[bb(s)['height'] for s in ('#rw','#rb','#rp')]; ok('trois parts égales',max(h)-min(h)<=1.5,h); o=[bb('.rail'),bb('#rp')]; ok('la barre tient',o[1]['y']+o[1]['height']<=o[0]['y']+o[0]['height']+1); ok('stylo normal au départ',on(F) and not on(G) and not on(L))
    g.click(G); T='.col svg[data-new^="t|"]'; zig(T); g.wait_for_timeout(1500); a=st()['items'][-1]; ok('trait gras gardé',a['e'][0].get('b')==1 and on(G),a); w=lambda i:g.evaluate("i=>parseFloat(getComputedStyle(document.querySelector(`.row:has([data-a='chk|${i}']) .ik .ink`)).strokeWidth)",i)
    g.click(F); zig(T); g.wait_for_timeout(1500); b=st()['items'][-1]; ok('trait normal à côté',not b['e'][0].get('b') and w(a['id'])>w(b['id'])*2,(w(a['id']),w(b['id']))); shot(2)
    # lasso sur des lignes
    n=len(st()['items']); g.click(L); ok('lasso actif',on(L)); tour(a['id'],b['id']); ok('deux lignes choisies',bar().startswith('2 choisies') and g.locator('.row.pk').count()==2,bar()); shot(3); ok('barre entière',g.evaluate("(()=>{const b=document.querySelector('.mb'),r=b.getBoundingClientRect();return b.scrollWidth<=b.clientWidth+1})()"))
    g.click('.mb >> text=Fait'); ok('faites',bool(it(a['id']).get('done') and it(b['id']).get('done')) and bar()=='2 faites',bar()); g.click('.mb >> text=Annuler'); ok('annuler',not it(a['id']).get('done'))
    tour(a['id'],b['id']); g.click('.mb >> text=Supprimer'); ok('supprimées',len(st()['items'])==n-2 and bar()=='2 supprimées'); g.click('.mb >> text=Annuler'); ok('un seul Annuler les rend',len(st()['items'])==n)
    tour(a['id'],b['id']); g.click('#rb >> text=B03'); ok('déplacées dans B03',it(a['id'])['place']==it(b['id'])['place']=='B03'); g.click('.mb >> text=Terminé'); ok('Terminé rend le stylo',on(F) and bar()=='')
    # un toucher en mode lasso
    act('go|day|2026-12-28'); g.click(L); r=bb('.col .row:has([data-a^="chk"]) .ik :is(svg,.tw)'); m.click(r['x']+10,r['y']+5); g.wait_for_timeout(80); ok('toucher une ligne la choisit',bar().startswith('1 choisie') and st()['view'][0]=='day',bar()); shot(4); ok('barre entière, une ligne',g.evaluate("(()=>{const b=document.querySelector('.mb');return b.scrollWidth<=b.clientWidth+1})()")); g.click('.mb >> text=Terminé')
    g.click(L); g.click('.strip >> text=mar. 29'); ok('les boutons marchent en lasso',st()['view'][1]=='2026-12-29')
    act('go|day|2026-12-28'); g.click(L); k=len(st()['items']); z=bb(T); loop(z['x']+100,z['y']+3,z['x']+180,z['y']+15); g.wait_for_timeout(1500); ok('rien d’entouré : dit, rien d’écrit',"Rien" in bar() and len(st()['items'])==k,bar()); g.click('.mb >> text=OK'); g.click(L); ok('re-toucher éteint',on(F))
    # Tâches
    act('go|all|'); g.click(L); R=[bb('.row.all .ik :is(svg,.tw)',i) for i in (0,1)]; loop(R[0]['x']-8,R[0]['y']-4,R[1]['x']+R[1]['width']+8,R[1]['y']+R[1]['height']+4); ok('Tâches : deux cochées, barre complète',g.locator('.row.sel').count()==2 and '2 sélectionnées' in g.locator('.bar').inner_text()); shot(5); g.click('.bar >> text=Demain'); ok('puis stylo',on(F))
    # notes de projet
    act('go|note|P01~1'); q=len(st()['zones'].get('P01',[])); g.click(G); z=bb('svg[data-z]'); C=[]
    for i in range(3): x=z['x']+100+i*60; y=z['y']+z['height']*.8; m.move(x,y); m.down(); m.move(x+30,y+20,steps=4); m.move(x+40,y,steps=3); m.up()
    ok('trois traits gras',[e.get('b') for e in st()['zones']['P01'][-3:]]==[1,1,1]); g.click(L); loop(z['x']+90,y-12,z['x']+215,y+32); ok('deux traits entourés',g.locator('.sheet .bigink path').count()==2); shot(6); g.click('.sheet >> text=Gommer'); ok('gommés',len(st()['zones']['P01'])==q+1 and bar()=='2 traits gommés',(len(st()['zones']['P01']),q,bar())); g.click('.mb >> text=Annuler'); ok('annuler les rend',len(st()['zones']['P01'])==q+3)
    # réunion : tâche ou gomme
    act('go|meet|m1'); w=next(x for x in st()['items'] if (x.get('src') or {}).get('z')=='m1'); g.click(L); t=bb(f'svg[data-z] [data-e="{w["src"]["ids"][0]}"]'); loop(t['x']-6,t['y']-6,t['x']+t['width']+6,t['y']+t['height']+4); ok('réunion : la fiche s’ouvre',g.locator('.sheet').count()==1); shot(7); c=len(st()['zones']['m1']); g.click('.sheet >> text=Gommer'); ok('gommé, la tâche garde son texte',len(st()['zones']['m1'])<c and len(it(w['id'])['e'])>0); g.click('.mb >> text=Annuler'); ok('annulé',len(st()['zones']['m1'])==c)
    act('cfg|side|L'); act('go|day|2026-12-28'); shot(8); act('cfg|side|R')
    act('name|+P'); g.wait_for_timeout(50); 
    act('popx'); act('barch|c1'); act('open|c1'); act('go|bl|B01'); a=json.dumps(st()['items'])
    if not on(L): g.click(L)
    z=bb('.col .row .ik :is(svg,.tw)'); loop(z['x']-8,z['y']-4,z['x']+z['width']+8,z['y']+z['height']+4); ok('archivé : intact, pas de sélection',json.dumps(st()['items'])==a and g.locator('.row.pk').count()==0)
    print('erreurs',err)
