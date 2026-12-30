import sys,json
part=sys.argv[3]
from playwright.sync_api import sync_playwright as P
with P() as p:
    b=p.chromium.launch(channel='chrome'); g=b.new_context(viewport={'width':1240,'height':1000}).new_page(); g.set_default_timeout(4000); err=[]; g.on('pageerror',lambda e:err.append(str(e)))
    g.goto(sys.argv[1]); g.wait_for_timeout(700); d=g.locator('#dev'); ok=lambda n,v:print('OK ' if v else 'ECHEC',n)
    st=lambda:json.loads(g.evaluate("localStorage.getItem('folio-maquette-1')"))
    B=lambda k:g.locator(f'#dev .row.new:has(svg[data-new^="{k}|"]) button'); N=lambda k:B(k).count()
    def nav(*a): g.evaluate("a=>{const b=document.createElement('button');b.dataset.a='go|'+a.join('|');document.body.append(b);b.click();b.remove()}",list(a))
    def press(k,ms):
        z=B(k).last.bounding_box(); g.mouse.move(z['x']+8,z['y']+z['height']/2); g.mouse.down(); g.wait_for_timeout(ms); g.mouse.up(); g.wait_for_timeout(80)
    S=lambda:sorted(set(g.locator('#dev .row.new .bx').all_inner_texts()))
    def scrib(k,wait):
        z=g.locator(f'svg[data-new^="{k}|"]').first.bounding_box(); m=g.mouse; y=z['y']+z['height']/2; m.move(z['x']+8,y); m.down(); [m.move(z['x']+8+i*6,y+(-6 if i%2 else 6)) for i in range(1,12)]; m.up(); g.wait_for_timeout(wait)
    for v,ks in ((('day','2026-12-28'),'tnm'),(('list','2026-12-28'),'tnm'),(('day','2026-12-30'),'d'),(('week','2026-12-28'),'t'),(('proj','P01'),'tnd'),(('bl','B01'),'t'))[{'a':slice(0,1),'b':slice(1,3),'c':slice(3,6),'z':slice(0,0)}[part]]:
        for k in ks:
            nav(*v); n=N(k); B(k).first.click(); a=N(k); press(k,2150); m=S(); B(k).last.click(); c=N(k); press(k,2150); m=m==['−'] and S()==['+']; ok(f'{v[0]} {k} : {n} {a} {c}',a==n+1 and c==n and m)
    if part!='z': print('erreurs',err); sys.exit()
    nav('day','2026-12-28'); press('n',2150); [B('n').first.click() for _ in range(N('n')+1)]; ok('derniere ligne gardee',N('n')==1)
    n=N('t'); B('t').first.click(); B('t').first.click(); ok('plusieurs enlevees de suite',N('t')==n-2); d.screenshot(path='q5.png'); nav('list','2026-12-28'); ok('changer de page garde le mode',S()==['−']); g.click('.mb >> text=Terminé'); ok('Terminé remet les +',S()==['+']); nav('day','2026-12-28'); B('t').first.click(); B('t').first.click()
    x=N('m'); B('n').first.click(); press('n',2150); B('n').first.click(); ok('la ligne enlevee ne passe pas au bloc voisin',N('n')==1 and N('m')<=x); press('n',2150); n=N('t'); press('t',900); ok('appui moyen = ajout, pas de suppression',N('t')==n+1)
    k=len(st()['items']); scrib('n',50); B('n').first.click(); g.wait_for_timeout(1500); ok('ecrit puis + : garde, sans ligne en trop',len(st()['items'])==k+1 and N('n')==1)
    B('n').first.click(); B('n').first.click(); x=N('n'); k=g.locator('.duo .bx.n:not(.new .bx)').count(); scrib('n',1500); ok('ecrire consomme la ligne ajoutee, la note reste visible',N('n')==x-1 and g.locator('.duo .bx.n:not(.new .bx)').count()==k+1); d.screenshot(path='q1.png')
    for _ in range(6): B('n').last.click()
    o=g.evaluate("()=>{const c=document.querySelector('.col');return [c.scrollHeight>c.clientHeight,c.scrollTop]}"); z=B('n').last.bounding_box(); f=g.locator('.ft').bounding_box(); ok(f'page longue : defile {o}, ligne visible',z['y']+z['height']<=f['y']+2)
    d.screenshot(path='q2.png'); z=B('n').last.bounding_box(); g.mouse.move(z['x']+8,z['y']+12); g.mouse.down(); g.wait_for_timeout(700); d.screenshot(path='q3.png'); g.mouse.up()
    g.reload(); g.wait_for_timeout(400); ok('persiste',N('n')>=7); nav('proj','P01'); d.screenshot(path='q4.png')
    ok('plus de losange',g.evaluate("()=>[...document.querySelectorAll('.bx')].every(e=>getComputedStyle(e).transform=='none')")); print('erreurs',err)
