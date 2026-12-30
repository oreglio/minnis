# La page d’une habitude : s’ouvre au toucher, chiffres, mois, réglages, réécrire, supprimer ; retour toujours à la grille
import sys, json; from playwright.sync_api import sync_playwright as P
with P() as p:
    g=p.chromium.launch(channel='chrome').new_context(viewport={'width':1240,'height':1654}).new_page(); g.set_default_timeout(4000); err=[]; g.on('pageerror',lambda e:err.append(str(e))); g.goto(sys.argv[1]); g.wait_for_timeout(400)
    ok=lambda n,v,d='':print('OK ' if v else 'ECHEC',n,'' if v else str(d)[:400]); st=lambda:json.loads(g.evaluate("localStorage['folio-maquette-1']")); act=lambda a:g.evaluate("a=>{const b=document.createElement('button');b.dataset.a=a;document.body.append(b);b.click();b.remove()}",a)
    e=lambda t:[{'t':t,'x':0,'y':15,'s':17}]; A=[0,1,2,3,4,5,6]; T='2026-12-28'
    H=lambda i,t,fr,log,days=A,to=None:{'id':i,'e':e(t),'days':days,'from':fr,'to':to,'log':{d:1 for d in log}}
    act('go|all|'); s=st(); s['hbv']=1; s['hab']={'h1':H('h1','Marcher trente minutes avant le petit déjeuner','2026-06-10',['2026-12-20','2026-12-21','2026-12-22','2026-12-26','2026-12-27','2026-08-01']),'h2':H('h2','Piano','2026-12-24',[]),'h3':H('h3','Finie','2026-11-01',['2026-11-02'],to='2026-11-10')}
    g.evaluate("s=>localStorage['folio-maquette-1']=s",json.dumps(s)); g.reload(); g.wait_for_timeout(400); h=lambda k='h1':st()['hab'].get(k); nums=lambda:g.locator('.hst b').all_inner_texts(); view=lambda:st()['view']; months=lambda:g.locator('.hmt b').all_inner_texts()
    fit=lambda:g.evaluate("()=>{const c=document.querySelector('.col'),r=c.getBoundingClientRect();return c.scrollHeight-c.clientHeight<=1&&[...c.querySelectorAll('button,svg,.tw')].every(e=>{const q=e.getBoundingClientRect();return q.right<=r.right+1&&q.left>=r.left-6})}")
    act('go|hab|'); g.click('[data-a="hbe|h1"]'); ok('toucher le nom ouvre la page, sans fenêtre',view()==['habit','h1'] and g.locator('.pop').count()==0,view()); ok('chiffres justes',nums()==['2','3','5 / 29','6'],nums()); ok('tient',fit()); g.locator('#dev').screenshot(path='hbp1.png')
    ok('trois mois, le dernier en cours',months()==['Octobre 2026','Novembre 2026','Décembre 2026'],months()); ok('pas de mois futur',g.locator('[aria-label="Mois suivant"]').count()==0)
    while g.locator('[aria-label="Mois précédent"]').count(): g.click('[aria-label="Mois précédent"]')
    ok('remonte jusqu’au premier mois, pas avant',months()[0]=='Juin 2026',months()); g.click('.col >> text=‹ Retour'); ok('un seul retour suffit',view()[0]=='hab',view())
    g.click('[data-a="hbe|h1"]'); g.click(f'.col [data-a="hck|h1|{T}"]'); ok('cocher depuis la page : la série suit',h()['log'].get(T)==1 and nums()==['3','3','6 / 30','7'],nums()); g.click(f'.col [data-a="hck|h1|{T}"]'); ok('décocher',T not in h()['log'] and nums()[0]=='2')
    g.click('.col [data-a="hday|h1|0"]'); ok('un jour en moins',0 not in h()['days'] and len(h()['log'])==6); act('undo'); ok('annuler reste sur la page',0 in h()['days'] and view()==['habit','h1'],view())
    g.click('.col >> text=Choisir une fin'); g.locator('.pop [data-a="dset|2026-12-31"]').click(); ok('fin choisie, sur la page',h()['to']=='2026-12-31' and g.locator('.pop').count()==0 and view()[0]=='habit'); g.click('.col >> text=Sans fin'); ok('sans fin',h()['to'] is None)
    g.click('.bigink .ttl'); g.click('.pop >> text=Enregistrer'); ok('réécrire revient à la page',g.locator('.pop').count()==0 and view()[0]=='habit')
    act('hbe|h2'); ok('habitude récente : commence à son mois',months()==['Décembre 2026','Janvier 2027','Février 2027'] and nums()==['0','0','0 / 4','0'],(months(),nums())); g.locator('#dev').screenshot(path='hbp2.png')
    act('hbe|h3'); ok('terminée : plus de série en cours',nums()[0]=='0' and nums()[3]=='1',nums())
    act('go|hab|'); act('hbe|h2'); g.click('.col >> text=Autre carnet'); g.locator('.pop [data-a$="|m"]').first.click(); ok('déplacée : retour à la grille',h('h2') is None and view()[0]=='hab',view()); act('undo'); ok('… annulable',h('h2') is not None)
    act('go|hab|'); act('hbe|h1'); act('hbdel|h1'); ok('supprimée : retour à la grille',h() is None and view()[0]=='hab',view()); g.click('.mb >> text=Annuler'); ok('… annulable, historique compris',len(h()['log'])==6)
    act('go|habit|h999'); ok('introuvable : le dit',"Supprimée" in g.inner_text('.col'))
    act('cfg|lang|en'); act('go|habit|h1'); t=g.inner_text('.col'); ok('en anglais',all(x in t for x in ('in a row','best run','last 30 days','in all','Day by day','December 2026','Which days')) and 'Mois' not in t,t); act('cfg|lang|fr')
    act('go|find|'); g.fill('#q','piano'); g.wait_for_timeout(250); g.locator('.hit').first.click(); ok('la recherche ouvre la page',view()[0]=='habit',view()); g.reload(); g.wait_for_timeout(300); ok('gardée après relance',view()[0]=='habit')
    print('erreurs',err)
