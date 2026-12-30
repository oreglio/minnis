# Un seul « quand » (jour, semaine ou rien) ; type d’une ligne ; réécrire
import sys,json
from playwright.sync_api import sync_playwright as P
with P() as p:
    g=p.chromium.launch(channel='chrome').new_context(viewport={'width':1240,'height':1000}).new_page(); g.set_default_timeout(4000); err=[]; g.on('pageerror',lambda e:err.append(str(e))); g.goto(sys.argv[1]); g.wait_for_timeout(600)
    m=g.mouse; ok=lambda n,v,d='':print('OK ' if v else 'ECHEC',n,'' if v else d); st=lambda:json.loads(g.evaluate("localStorage.getItem('folio-maquette-1')")); it=lambda i:next(x for x in st()['items'] if x['id']==i)
    def act(a): g.evaluate("a=>{const b=document.createElement('button');b.dataset.a=a;document.body.append(b);b.click();b.remove()}",a)
    def put(fn): s=st(); fn(s); g.evaluate("s=>localStorage.setItem('folio-maquette-1',s)",json.dumps(s)); g.reload(); g.wait_for_timeout(400)
    shot=lambda n:g.locator('#dev').screenshot(path=f'q{n}.png'); T='2026-12-28'; ink=lambda k:[{'p':[0,5,40+k*3,12]}]
    I=lambda i,due=None,place=None,**k:{'id':i,'k':'t','due':due,'first':due,'place':place,'e':ink(i%20),**k}
    ids=lambda:sorted(set(g.locator('.col [data-a^="chk|"]').evaluate_all("l=>l.filter(b=>!b.closest('.plf')).map(b=>+b.dataset.a.split('|')[1])")))
    def where(i):
        r=[]
        for v in ('day|2026-12-28','day|2026-12-30','week|2026-12-28','week|2027-01-04','bl|B01','proj|P01'):
            act('go|'+v)
            if i in ids(): r.append(v.replace('2026-',''))
        return r
    def draw(loc):
        z=loc.bounding_box(); y=z['y']+z['height']/2; m.move(z['x']+25,y); m.down(); [m.move(z['x']+25+k*9,y+(k%2)*8-4) for k in range(9)]; m.up()
    def base(s): s['meets']=[]; s['ln']={}; s['ord']={}; s['rh']=28; s['items']=[I(900+k,T) for k in range(11)]+[I(920,'2026-12-30'),I(921,None,'B01'),I(922,None,'B01'),I(923,None,'P01'),I(924,T,'B01')]
    put(base)
    act(f'go|week|{T}'); ok('la semaine ne répète plus les jours',ids()==[],ids()); ok('le jour montre son compte','12 à faire' in g.locator('.strip .p').first.inner_text(),g.locator('.strip .p').first.inner_text()); shot('w0')
    draw(g.locator('.col svg[data-new^="t|"]').first); g.wait_for_timeout(1500); n=st()['items'][-1]; ok('écrite dans la semaine : sans jour',n.get('w')==T and n['due'] is None and n['first']==T,n); n=n['id']; ok('à un seul endroit',where(n)==['week|12-28'],where(n))
    act(f'go|day|{T}'); shot('d0'); ok('Aujourd’hui : lien vers la semaine','Semaine : 1' in g.locator('.mo2').inner_text()); g.click('.mo2 >> text=Semaine'); g.locator('.row button.tag',has_text='Aujourd').click(); ok('placée aujourd’hui, annulable',it(n)['due']==T and 'w' not in it(n) and 'Annuler' in g.locator('.sub').inner_text(),it(n)); ok('a quitté la semaine',where(n)==['day|12-28'],where(n))
    def mv(v,i,dest): act('go|'+v); g.click('.tabs >> text=Déplacer'); g.locator(f'.row[data-pk="i|c1|{i}"] .ik').click(); g.click(dest); act('rmend')
    mv(f'list|{T}',900,'#rw >> text=S53'); ok('jour vers semaine',it(900).get('w')==T and where(900)==['week|12-28'],(it(900),where(900)))
    mv(f'week|{T}',900,'.strip >> text=mer. 30'); ok('semaine vers mercredi',it(900)['due']=='2026-12-30' and where(900)==['day|12-30'] and it(900)['first']=='2026-12-30',it(900))
    mv('day|2026-12-30',900,'#rw >> text=S01'); ok('vers S01',it(900).get('w')=='2027-01-04' and where(900)==['week|2027-01-04'],where(900))
    # backlog
    act('go|bl|B01'); ok('backlog : seulement le non planifié',ids()==[921,922],ids()); ok('… le reste en bas',g.locator('.plf [data-a="chk|924"]').count()==1); shot('bl')
    mv('bl|B01',921,'#rw >> text=S53'); ok('planifiée : quitte la liste',where(921)==['week|12-28'] and it(921)['place']=='B01',where(921)); act('go|item|921'); g.click('.one >> text=Cette semaine'); shot('when'); g.click('.pop >> text=Sans date'); ok('sans date : revient dans sa liste',where(921)==['bl|B01'] and 'w' not in it(921),where(921))
    mv(f'list|{T}',901,'#rb >> text=B01'); ok('jour vers backlog : sans date',it(901)['due'] is None and where(901)==['bl|B01'])
    mv(f'list|{T}',902,'#rp >> text=P01'); ok('projet : garde son jour, et le montre',where(902)==['day|12-28','proj|P01'],where(902))
    act('go|item|923'); g.click('.one >> text=Sans date'); g.click('.pop >> text=Semaine prochaine'); act('go|proj|P01'); ok('projet : dit la semaine','S01' in g.locator('.row',has=g.locator('[data-a="chk|923"]')).inner_text())
    # page Tâches
    act('go|all|'); act('tog|903'); act('tog|904'); g.click('.bar >> text=Date'); shot('bulk'); g.click('.pop >> text=Cette semaine'); ok('en masse : cette semaine',all(it(i).get('w')==T for i in (903,904)) and 'cette semaine' in g.locator('.sub').inner_text(),g.locator('.sub').inner_text()); act('tf|f|none'); ok('elles ne sont pas « sans date »',903 not in ids()); act('tf|f|open'); shot('all')
    # cochée, reportée
    act(f'go|week|{T}'); act('chk|903'); ok('cochée : reste affichée',903 in ids()); ok('… seulement là',where(903)==['week|12-28'],where(903)); act('go|week|2027-01-04'); act('chk|900'); ok('cochée en avance : reste dans sa semaine',900 in ids() and where(900)==['week|2027-01-04'],where(900))
    put(lambda s:s['items'].append({**I(930),'w':'2026-12-21','first':'2026-12-21'})); ok('semaine passée : reportée toute seule',where(930)==['week|12-28'],where(930)); act(f'go|week|{T}'); ok('… et dite','↻ S52' in g.locator('.row',has=g.locator('[data-a="chk|930"]')).inner_text()); shot('w1'); act('go|rev|2026-12-21'); ok('… dans le bilan de S52',930 in ids()); act(f'go|rev|{T}'); ok('pas dans « reporté » de cette semaine',904 not in ids(),ids())
    act('rset|904|w'); ok('répéter : prend un jour',it(904)['due']==T and 'w' not in it(904),it(904))
    s=st(); ok('jamais deux « quand »',not [i for i in s['items'] if i.get('due') and i.get('w')])
    # type
    def kind(i,t): act(f'go|item|{i}'); g.click('.col>.tabs .p'); g.click(f'.pop .kb >> text={t}'); return g.locator('.mb').inner_text()
    act('go|item|905'); g.click('.col>.tabs .p'); shot('kind'); g.click('.pop >> text=Fermer'); r=kind(905,'Décision'); shot('conf'); ok('confirme','Rangée dans Décisions, aujourd’hui' in r,r); g.click('.mb >> text=Voir'); h=lambda i:g.evaluate("i=>{const e=document.querySelector(`.col [data-a=\"chk|${i}\"]`);let h='';for(const x of document.querySelectorAll('.col h3'))if(e&&x.compareDocumentPosition(e)&4)h=x.innerText.split('\\n')[0];return h}",i); ok('« Voir » y mène',h(905)=='Décisions',h(905)); act(f'go|week|{T}'); ok('dans la semaine aussi',h(905)=='Décisions prises',h(905))
    for i in (922,904): kind(i,'Note'); act(f'go|day|{T}'); ok(f'note {i} : retrouvée aujourd’hui',h(i)=='Notes',(h(i),it(i)))
    kind(906,'Décision'); g.click('.mb >> text=Annuler'); ok('annuler',it(906)['k']=='t'); kind(905,'Tâche'); act(f'go|day|{T}'); ok('redevient une tâche',it(905)['k']=='t' and it(905)['due']==T)
    # réécrire
    act('go|item|907'); w0=it(907)['e']; g.click('.ttl'); g.wait_for_timeout(100); shot('rew'); g.click('.pop >> text=Annuler'); ok('annuler ne change rien',it(907)['e']==w0); g.click('.bigink >> text=Réécrire'); draw(g.locator('.pop svg.zone')); g.wait_for_timeout(100); ok('rien avant Enregistrer',it(907)['e']==w0); g.click('.pop >> text=Enregistrer'); x=it(907); ok('complétée, le reste intact',len(x['e'])==2 and x['due']==T and 'Réécrite' in g.locator('.mb').inner_text(),x); g.click('.mb >> text=Annuler'); ok('annulable',it(907)['e']==w0)
    g.click('.ttl'); g.click('.pop >> text=Effacer tout'); g.click('.pop >> text=Enregistrer'); ok('jamais vide',it(907)['e']==w0 and g.locator('.pop').count()==1); draw(g.locator('.pop svg.zone')); g.click('.pop >> text=Enregistrer'); ok('réécrite',len(it(907)['e'])==1 and it(907)['e']!=w0)
    # venue d’une réunion
    act('reset'); g.wait_for_timeout(200); z=st()['zones']['m1']; act('go|item|2'); shot('it'); g.click('.ttl'); draw(g.locator('.pop svg.zone')); g.click('.pop >> text=Enregistrer'); ok('réunion : ses notes ne changent pas, le lien reste',st()['zones']['m1']==z and it(2)['src']['z']=='m1' and g.locator('.one >> text=Réunion').count()==1); g.click('.one >> text=Réunion'); ok('un repère de moins, la ligne reste sortie de la réunion',g.locator('.zone g[data-a="go|item|2"]').count()==0 and g.locator('.col [data-a="chk|2"]').count()==1)
    # tout tient
    for rh in (22,28):
        act(f'cfg|rh|{rh}')
        for v in (f'day|{T}',f'week|{T}','week|2026-12-21','item|2','item|5','bl|B01','all|'): act('go|'+v); o=g.evaluate("()=>{const c=document.querySelector('.col'),r=c.getBoundingClientRect().right;return[c.scrollHeight-c.clientHeight,Math.max(...[...c.querySelectorAll('button,svg')].filter(e=>e.offsetParent!==null||e.tagName=='svg').map(e=>e.getBoundingClientRect().right))-r]}"); ok(f'tient {rh} {v}',o[0]<=1 and o[1]<=2,o)
    print('erreurs',err)
