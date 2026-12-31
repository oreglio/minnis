# Anglais : tous les écrans et toutes les fenêtres, sans rien laisser en français ; réglages par groupes
import sys,json,re
from playwright.sync_api import sync_playwright as P
FK="""window.Folio=new Proxy({load:()=>'[]',save:()=>'',fast:()=>true,lastBackup:()=>'2026-12-28',status:()=>'Minnis 0.6 / AiPaper, Android 13 / WebView 120 / Encre rapide active, 34 traits / Bouton du stylet vu (outil 2, boutons 32)',agenda:()=>true,calendars:()=>'[{"id":"1","name":"Perso","account":"x"}]',events:()=>'[]',reader:()=>'missing',rubbing:()=>false,inking:()=>false},{get:(o,k)=>o[k]||(()=>'')})"""
ACT="a=>{const b=document.createElement('button');b.dataset.a=a;document.body.append(b);b.click();b.remove()}"
with P() as p:
    b=p.chromium.launch(channel='chrome'); g=b.new_context(locale='fr-FR',viewport={'width':1240,'height':1000}).new_page(); g.set_default_timeout(4000); err=[]; g.on('pageerror',lambda e:err.append(str(e))); g.goto(sys.argv[1]); g.wait_for_timeout(600)
    ok=lambda n,v,d='':print('OK ' if v else 'ECHEC',n,'' if v else d); act=lambda a:g.evaluate(ACT,a); tx=lambda:g.evaluate("()=>document.querySelector('#dev').innerText")
    T='2026-12-28'; fr0=(act(f'go|day|{T}'),tx())[1]
    FR=re.compile(r"\b(le|la|les|des|une|pour|dans|avec|sans|tâches?|réunions?|carnets?|aujourd|semaine|lundi|mardi|choisis|touche|rien|aucune?|ouvertes?|faites?|sur|ta|tes|ton|mes|mon|ma|lun|mar|mer|jeu|ven|sam|dim|décembre|janvier)\b|’hui",re.I)
    NOMS=re.compile(r"Refonte du site|Travail|Équipe|Idées|En attente|Séminaire|Recrutement|Déménagement|Maison|Un jour|Perso|Work 2026|Budget 2027|\b(?:Mon|MON)(?= \d|$)")
    def left(): return [t for t in g.evaluate("()=>{const r=[],w=document.createTreeWalker(document.querySelector('#dev'),4);while(w.nextNode()){const n=w.currentNode;if(!n.parentElement.closest('.hw,.tw')&&n.data.trim())r.push(n.data.trim())}for(const e of document.querySelectorAll('#dev [aria-label],#dev [placeholder]'))r.push(e.getAttribute('aria-label')||e.getAttribute('placeholder'));return r}") if FR.search(NOMS.sub('',t)) and t!='Français']
    fit=lambda:g.evaluate("()=>{const c=document.querySelector('.col'),R=c.getBoundingClientRect().right,p=document.querySelector('.pop'),m=document.querySelector('.mb');return[c.scrollHeight-c.clientHeight,Math.max(...[...c.querySelectorAll('button,h2,h3,.sub')].map(e=>e.getBoundingClientRect().right))-R,p?p.scrollWidth-p.clientWidth:0,m?m.scrollWidth-m.clientWidth:0]}")
    g.locator('.ft >> text=Réglages').click(); hw=g.evaluate("()=>localStorage.getItem('folio-maquette-1')"); g.click('.ln [data-a=lang]'); g.click('.pop >> text=English'); g.click('.pop [data-a=popx]'); ok('tout de suite en anglais','Settings' in tx() and g.evaluate("document.documentElement.lang")=='en'); ok('quatre groupes',g.locator('.grp h3').all_inner_texts()[:3] and [x.split('\n')[0].strip() for x in g.locator('.grp h3').all_inner_texts()]==['Writing','Display','Open notebook','Demo'],g.locator('.grp h3').all_inner_texts()); g.locator('#dev').screenshot(path='en_cfg.png')
    V=[('home',''),('inbox',''),('day',T),('day','2026-12-30'),('day','2026-12-22'),('list',T),('tri',''),('week',T),('week','2026-12-21'),('week','2027-01-04'),('rev',T),('rev','2026-12-21'),('cal',T),('all',''),('notes',''),('find',''),('books',''),('bl','B01'),('bl','B02'),('proj','P02'),('hub','B'),('hub','P'),('hub','Pa'),('meet','m1'),('meet','m2'),('item','2'),('item','5'),('item','7'),('note','i2~1'),('note','m1~1'),('cfg','')]
    bad=[]; big=[]
    for rh in (22,28):
        act(f'cfg|rh|{rh}')
        for v in V:
            act('go|'+'|'.join(v)); l=left(); bad+=[(v,x) for x in l]; o=fit(); max(o)>1 and big.append((rh,v,o))
            if rh==22 and v[0] in('home','day','all','item'): g.locator('#dev').screenshot(path=f'en_{v[0]}.png')
    ok(f'{len(V)} écrans sans français',not bad,bad[:12]); ok('tout tient',not big,big[:6])
    bad=[]; big=[]; act('go|home|')
    for v,a in ((('item','4'),'when|4'),(('item','4'),'rep|4'),(('item','4'),'kind|4'),(('item','4'),'rew|4'),(('item','4'),'pick|item|4'),(('meet','m1'),'mtime|m1'),(('meet','m1'),'dpick|meet|m1'),(('proj','P02'),'arch|P02'),(('proj','P02'),'name|P02'),(('books',''),'dup|c1'),(('books',''),'name|+Kc1'),(('cfg',''),'bdate|from'),(('cfg',''),'bdate|to'),(('day',T),'edit'),(('list',T),'edit')):
        act('go|'+'|'.join(v)); act(a); bad+=[(a,x) for x in left()]; o=fit(); max(o)>1 and big.append((a,o)); act('rmend' if a=='edit' else 'popx')
    # gestes et messages
    def step(n,*l):
        for a in l: act(a)
        bad.extend((n,x) for x in left()); o=fit(); max(o)>1 and big.append((n,o))
    step('choisir','go|day|'+T,'edit','pk|i|c1|4'); step('déplacée','mvto|week|2027-01-04'); step('annuler','undo'); act('rmend'); step('cocher','go|all|','tog|4','tog|3'); 
    for k in ('0','pri','1','x','ok'): act('go|all|'); act('tog|4'); act('tog|20'); step('bulk '+k,'bulk|'+k)
    act('go|all|'); act('tog|4'); step('ranger','pick|bulk'); step('rangée','choose|B02'); act('tog|4'); act('dpick|bulk'); step('semaine','dset|W2027-01-04'); ok('semaine dite en anglais','for week 01' in tx(),g.locator('.sub').inner_text())
    act('go|proj|P03'); act('arch|P03'); act('archgo|'); step('archives','hub|Pa','hsel|P03'); step('supprimer ?','hdel'); step('supprimé','hdelok'); act('undo'); act('undo')
    for k in 'dnt': step('type '+k,'go|item|3',f'kset|3|{k}')
    step('déplanifier','go|bl|B02','unall|B02'); step('archivé','go|proj|P04','arch|P04','archgo|B01','go|books|'); step('dates','blen|6','go|cfg|')
    ok('fenêtres et messages sans français',not bad,bad[:12]); ok('ils tiennent',not big,big[:6])
    act('go|item|4'); act('when|4'); ok('fermer une fenêtre ≠ revenir en arrière','Close' in tx()); act('rew|4'); ok('fenêtre : Cancel',g.locator('.pop >> text=Cancel').count()==1); act('popx'); act('kset|4|n'); ok('retour arrière : Undo',g.locator('.mb >> text=Undo').count()==1)
    ok('ton écriture ne change pas','Préparer l’ordre du jour de jeudi' in g.evaluate("()=>{const b=document.createElement('button');b.dataset.a='go|item|3';document.body.append(b);b.click();b.remove();return document.querySelector('#dev').textContent}"))
    act('go|find|'); g.fill('#q','zzzz'); g.wait_for_timeout(100); ok('recherche en direct',not left() and 'Nothing found' in tx(),left())
    g.reload(); g.wait_for_timeout(500); act('go|day|'+T); ok('gardé après fermeture','Today' in tx()); g.evaluate("s=>localStorage.setItem('folio-maquette-1',s)",hw); g.reload(); g.wait_for_timeout(400); act('go|day|'+T); ok('retour au français, identique',tx()==fr0)
    # dans l’app : réglages complets, fond manquant compris
    g=b.new_context(locale='fr-FR',viewport={'width':1000,'height':1340}).new_page(); g.on('pageerror',lambda e:err.append(str(e))); g.add_init_script(FK); g.goto(sys.argv[1]); g.wait_for_timeout(500); act('go|cfg|')
    for l in ('fr','en'):
        act('cfg|lang|'+l)
        for rh in (22,28): act(f'cfg|rh|{rh}'); act('blen|24'); o=fit(); ok(f'app, réglages {l} {rh} : tient',max(o)<=1,o)
    ok('app : rien en français',not left(),left()); ok('ligne technique entière','34 strokes' in tx() and 'Pen button seen' in tx() and 'AiPaper' in tx()); act('ag'); ok('agendas',not left(),left()); act('popx'); act('go|find|'); ok('lecture',not left(),left()); g.evaluate("folio.tell('Restauration refusée : test')"); act('go|cfg|'); ok('message de l’app','Restore refused' in tx(),tx()[-300:])
    print('erreurs',err)
