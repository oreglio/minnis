# Bouton du stylet : gommer partout
import sys,json
from playwright.sync_api import sync_playwright as P
with P() as p:
    g=p.chromium.launch(channel='chrome').new_context(viewport={'width':1240,'height':1000}).new_page(); g.set_default_timeout(4000); err=[]; g.on('pageerror',lambda e:err.append(str(e))); g.goto(sys.argv[1]); g.wait_for_timeout(600)
    ok=lambda n,v,d='':print('OK ' if v else 'ECHEC',n,'' if v else d); st=lambda:json.loads(g.evaluate("localStorage.getItem('folio-maquette-1')")); it=lambda i:next((x for x in st()['items'] if x['id']==i),None)
    def act(a): g.evaluate("a=>{const b=document.createElement('button');b.dataset.a=a;document.body.append(b);b.click();b.remove()}",a)
    def pen(x0,x1,y,b=1,zz=0):
        g.evaluate("""([a,b,y,B,Z])=>{const at=x=>document.elementFromPoint(x,y),T=at(a);const V=T.closest('svg')||T,f=(t,x,i)=>(t=='pointerdown'?T:V).dispatchEvent(new PointerEvent(t,{bubbles:true,cancelable:true,pointerId:1,pointerType:'pen',clientX:x,clientY:y+(i%2?Z:-Z),buttons:t=='pointerup'?0:B,pressure:.5}));const s=Element.prototype.setPointerCapture;Element.prototype.setPointerCapture=()=>{};f('pointerdown',a,0);for(let i=1;i<=12;i++)f('pointermove',a+(b-a)*i/12,i);f('pointerup',b,12);T.closest('[data-a]')?.dispatchEvent(new MouseEvent('click',{bubbles:true}));Element.prototype.setPointerCapture=s}""",[x0,x1,y,b,zz]); g.wait_for_timeout(80)
    bb=lambda s:g.locator(s).first.bounding_box(); M=lambda r:r['y']+r['height']/2; bar=lambda:g.locator('.mb b').inner_text() if g.locator('.mb b').count() else ''
    Z='.col svg[data-new^="t|"]'
    act('go|all|'); z=bb(Z); y=M(z); n=len(st()['items'])
    pen(z['x']+20,z['x']+90,y,1,4); pen(z['x']+140,z['x']+200,y,1,4); pen(z['x']+140,z['x']+200,y,32); g.wait_for_timeout(1500); s=st(); i=s['items'][-1]; ok('ligne en cours : un trait gommé sur deux',len(s['items'])==n+1 and len(i['e'])==1,i['e'])
    z=bb(Z); pen(z['x']+20,z['x']+90,M(z),1,4); pen(z['x']+10,z['x']+100,M(z),32); g.wait_for_timeout(1500); ok('tout gommé avant la fin : aucune ligne créée',len(st()['items'])==n+1)
    z=bb(Z); pen(z['x']+20,z['x']+90,M(z),32); g.wait_for_timeout(1500); ok('gommer une ligne vide n’écrit rien',len(st()['items'])==n+1)
    z=bb(Z); pen(z['x']+20,z['x']+70,M(z),1,4); pen(z['x']+140,z['x']+200,M(z),1,4); g.wait_for_timeout(1500); i=st()['items'][-1]['id']
    R=f'.row:has([data-a="chk|{i}"]) .ik :is(svg,.tw)'; r=bb(R); pen(r['x']+r['width']*.7,r['x']+r['width']*.98,M(r),32); ok('ligne rangée : un trait gommé',len(it(i)['e'])==1 and st()['view'][0]=='all' and bar()=='Gommé',(it(i)['e'],bar())); ok('pas sélectionnée',g.locator('.row.sel').count()==0); g.locator('#dev').screenshot(path='gm1.png')
    g.click('.mb >> text=Annuler'); ok('annuler',len(it(i)['e'])==2); r=bb(R); pen(r['x']-2,r['x']+r['width']+2,M(r),2); ok('tout gommé : supprimée',it(i) is None and bar()=='Ligne supprimée',bar()); g.click('.mb >> text=Annuler'); ok('annuler la rend',it(i) is not None); act('del|%d'%i)
    act('go|all|'); r=bb('.row:has([data-a="chk|2"]) .ik :is(svg,.tw)'); pen(r['x']+3,r['x']+r['width']-3,M(r),32); ok('tâche avec notes : gardée',it(2) is not None and 'notes' in bar(),bar()); g.click('.mb >> text=OK'); ok('OK ferme',bar()=='' and g.locator('.row:has([data-a="chk|2"]) .ik .tw').is_visible())
    act('go|meet|m1'); w=next(x for x in st()['items'] if x.get('src',{}) and x['src']['z']=='m1'); a=json.dumps(st()['zones']['m1']); r=bb(f'.row:has([data-a="chk|{w["id"]}"]) .ik :is(svg,.tw)'); pen(r['x']+3,r['x']+r['width']-3,M(r),32); ok('issue d’une réunion : notes intactes',json.dumps(st()['zones']['m1'])==a and 'réunion' in bar(),bar())
    z=bb('svg[data-z]'); q=len(st()['zones']['m1']); yy=z['y']+z['height']*.92; pen(z['x']+150,z['x']+300,yy,1,3); ok('note écrite',len(st()['zones']['m1'])==q+1); pen(z['x']+150,z['x']+300,yy,32); ok('note gommée, outil inchangé',len(st()['zones']['m1'])==q and st().get('tool')=='pen')
    act('go|day|2026-12-28'); m=len(st()['meets']); z=bb('svg[data-new^="m|"]'); pen(z['x']+20,z['x']+70,M(z),1,3); g.wait_for_timeout(1500); k=st()['meets'][-1]['id']; r=bb(f'.ik[data-a="go|meet|{k}"] :is(svg,.tw)'); pen(r['x']-2,r['x']+r['width']+2,M(r),32); ok('réunion gommée : supprimée, pas ouverte',len(st()['meets'])==m and st()['view'][0]=='day',(len(st()['meets']),m,st()['view']))
    r=bb('.row [data-a^="go|item|"].ik :is(svg,.tw)'); pen(r['x']+5,r['x']+8,M(r),1); ok('sans bouton : la ligne s’ouvre comme avant',st()['view'][0]=='item',st()['view'])
    act('go|home|'); 
    r=bb('.row:has([data-a^="xchk"]) .ik :is(svg,.tw)'); h=g.locator('.row:has([data-a^="xchk"]) [data-a^="xchk"]').first.get_attribute('data-a').split('|'); f=lambda:[x for x in (st()['items'] if h[1]==st()['book'] else st()['shelf'][h[1]]['items']) if str(x['id'])==h[2]]; pen(r['x']+3,r['x']+r['width']-3,M(r),32); ok('Accueil : gommé ou expliqué',bar()!='' and (not f() or 'notes' in bar()),(bar(),h)); g.locator('#dev').screenshot(path='gm2.png')
    act('name|+P'); z=bb('svg[data-name]'); pen(z['x']+30,z['x']+150,M(z),1,5); pen(z['x']+30,z['x']+150,M(z),32); c=len(st()['names']); g.click('.pop >> text=Enregistrer'); ok('nom gommé : rien à enregistrer',len(st()['names'])==c); act('popx')
    act('barch|c1'); act('open|c1'); act('go|all|'); r=bb('.row.all .ik :is(svg,.tw)'); a=json.dumps(st()['items']); pen(r['x']+3,r['x']+r['width']-3,M(r),32); ok('carnet archivé : intact',json.dumps(st()['items'])==a)
    print('erreurs',err)
