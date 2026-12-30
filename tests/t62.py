# Nouveautés : la page, ouverte depuis la fenêtre des mises à jour
import sys; from playwright.sync_api import sync_playwright as P
D=sys.argv[2] if len(sys.argv)>2 else '.'
V=__import__('re').search(r'versionName = "([^"]+)"',open(__import__('os').path.dirname(__import__('os').path.abspath(__file__))+'/../app/build.gradle.kts').read())[1]
STUB="""window.CALLS=[];window.M={st:'none',on:true,v:'0.36'};window.Folio=new Proxy({load:()=>'[]',save:j=>'',sync:()=>JSON.stringify({on:true,at:Date.now(),off:[]}),maj:()=>JSON.stringify(M),majDo:w=>{CALLS.push(w)},reader:()=>'ready',lastBackup:()=>'',status:()=>'Minnis',calendars:()=>'[]',fast:()=>true,agenda:()=>false},{get:(t,k)=>k in t?t[k]:()=>''})"""
with P() as p:
    g=p.chromium.launch(channel='chrome').new_context(locale='fr-FR',viewport={'width':1240,'height':1654}).new_page(); g.set_default_timeout(4000); err=[]; g.on('pageerror',lambda e:err.append(str(e))); g.add_init_script(STUB+";window.folioMiss=new Set()"); g.goto(sys.argv[1]); g.wait_for_timeout(400)
    ok=lambda n,v,d='':print('OK ' if v else 'ECHEC',n,'' if v else str(d)[:400]); act=lambda a:g.evaluate("a=>{const b=document.createElement('button');b.dataset.a=a;document.body.append(b);b.click();b.remove()}",a)
    fit=lambda:g.evaluate("()=>{const c=document.querySelector('.col');return c.scrollHeight-c.clientHeight}"); T=lambda s:g.inner_text(s)
    for L,news,old,new,first in (('fr','Toutes les nouveautés','Plus anciennes','Plus récentes','Les nouveautés de chaque version'),('en','See all changes','Older','Newer','What changed in each version')):
        act('cfg|lang|'+L); act('go|cfg|'); act('majp'); g.wait_for_timeout(150); g.screenshot(path=f'{D}/news-pop-{L}.png'); g.click(f'.pop >> text={news}'); g.wait_for_timeout(150)
        ok(L+' : la page s’ouvre, la fenêtre se ferme',g.locator('.pop').count()==0 and first in T('.nws'),T('.col')); ok(L+' : version en tête',T('.nws b >> nth=0')==V); g.screenshot(path=f'{D}/news-{L}.png')
        seen=[]; n=0; tops=[]
        while True:
            n+=1; ok(f'{L} : page {n} tient',fit()<=1,fit()); tops.append(g.locator('.nws b').first.inner_text()); seen+=g.locator('.nws b').all_inner_texts()
            if not g.locator(f'.col >> text={old}').count() or n>9: break
            g.click(f'.col >> text={old}'); g.wait_for_timeout(120)
        ok(L+' : toutes, une seule fois',len(seen)==len(set(seen)) and seen[-1]=='0.4',seen); g.click(f'.col >> text={new}'); g.wait_for_timeout(100); ok(L+' : page d’avant',g.locator('.nws b').first.inner_text()==tops[-2])
        act('go|news|zz'); ok(L+' : page inconnue, la première',T('.nws b >> nth=0')==V); g.click('.col .tabs button'); ok(L+' : retour aux réglages',g.locator('.nws').count()==0 and g.locator('.grp').count()>2)
    act('go|news|'); miss=g.evaluate('[...folioMiss]'); ok('rien d’oublié en anglais',not any('ouvea' in m or 'Plus ' in m for m in miss),miss); print('erreurs',err)
