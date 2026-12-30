import sys,json
from playwright.sync_api import sync_playwright as P
with P() as p:
    g=p.chromium.launch(channel='chrome').new_context(viewport={'width':1240,'height':1000}).new_page(); g.set_default_timeout(4000); err=[]; g.on('pageerror',lambda e:err.append(str(e))); g.goto(sys.argv[1]); g.wait_for_timeout(600)
    ok=lambda n,v,d='':print('OK ' if v else 'ECHEC',n,'' if v else d); st=lambda:json.loads(g.evaluate("localStorage.getItem('folio-maquette-1')")); it=lambda i:next(x for x in st()['items'] if x['id']==i)
    R='.row[data-pk^="i|"]'; x=lambda:g.evaluate("document.getElementById('dl').scrollLeft")
    g.click('.ft >> text=Aujourd'); g.click('.tabs >> text=Déplacer'); T=g.locator('.dl button').all_inner_texts(); ok('31 jours, mois ecrit sur le 1er',len(T)==31 and T[0]=='Auj.' and T[4]=='ven. 1 janvier' and T[-1]=='mer. 27',T)
    g.locator('#dev').screenshot(path='s1.png'); b=g.locator('.dl').bounding_box(); g.mouse.move(b['x']+80,b['y']+10); g.mouse.wheel(900,0); g.wait_for_timeout(400); a=x(); ok('defile',a>300,a)
    i=int(g.locator(R).first.get_attribute('data-pk').split('|')[2]); g.locator(R+' .ik').first.click(); ok('choisir une ligne ne ramene pas au debut',abs(x()-a)<2,(a,x())); g.locator('#dev').screenshot(path='s2.png')
    g.click('.dl >> text=lun. 18'); ok('vers le 18 janvier',it(i)['due']=='2027-01-18'); a=x(); g.click('.dl >> text=lun. 18'); ok('le jour s ouvre, la barre reste',abs(x()-a)<2 and 'Lundi 18' in g.locator('h2').inner_text(),(a,x()))
    o=g.evaluate("(()=>{const l=[...document.querySelectorAll('.dl button')];return l.filter(e=>e.scrollWidth>e.clientWidth+1).length+(document.querySelector('.ft').scrollWidth>document.querySelector('.ft').clientWidth+1)})()"); ok('rien ne deborde',o==0,o)
    g.click('.mb >> text=Terminé'); g.click('.ft >> text=Aujourd'); g.click('.tabs >> text=Déplacer'); ok('rouvert : repart d aujourd hui',x()==0,x()); print('erreurs',err)
