# Tasks: a tap opens, the circle selects. Circling makes a task in any note, and it keeps its ink whatever happens to the note
import sys, json; from playwright.sync_api import sync_playwright as P
O=sys.argv[2] if len(sys.argv)>2 else '.'
with P() as p:
    g=p.chromium.launch(channel='chrome').new_context(viewport={'width':1240,'height':1654}).new_page(); g.set_default_timeout(4000); err=[]; g.on('pageerror',lambda x:err.append(str(x))); g.goto(sys.argv[1]); g.wait_for_timeout(400)
    m=g.mouse; act=lambda a:(g.evaluate("a=>{const b=document.createElement('button');b.dataset.a=a;document.body.append(b);b.click();b.remove()}",a),g.wait_for_timeout(40)); ok=lambda n,v,d='':print('OK ' if v else 'ECHEC',n,'' if v else str(d)[:400]); S=lambda:json.loads(g.evaluate("localStorage['folio-maquette-1']")); last=lambda:max(S()['items'],key=lambda i:i['id']); view=lambda:S()['view'][:2]; fit=lambda:g.evaluate("()=>{const c=document.querySelector('.col');return c.scrollHeight-c.clientHeight}")
    nsel=lambda:g.locator('.row.sel').count()
    # Tasks
    act('go|all|'); g.locator('.row.all .sl').nth(0).click(); g.locator('.row.all .sl').nth(1).click(); ok('circles select',nsel()==2 and 'Fiche' not in g.inner_text('.bar')); g.screenshot(path=O+'/taches.png'); b=g.locator('.row.all .sl').first.bounding_box(); ok('circle easy to hit',b['width']>=34 and b['height']>=30,b)
    i=int(g.locator('.row.all').nth(2).get_attribute('data-pick')); g.locator('.row.all .ik').nth(2).click(); ok('tap opens',view()==['item',i],view()); g.click('text=‹ Retour'); ok('selection kept on return',nsel()==2 and view()[0]=='all',(nsel(),view())); g.locator('.row.all .sl').nth(0).click(); ok('circle again removes',nsel()==1); act('tognone')
    act('nib|l'); g.locator('.row.all .ik').nth(2).click(); g.wait_for_timeout(80); ok('with the lasso, a tap selects',nsel()==1 and view()[0]=='all'); act('nib|0'); act('tognone')
    tag=g.locator('.row.all .tag').first; q=tag.inner_text(); tag.click(); ok('its project opens',view()[1]==q,(q,view()))
    # Circle: writes a line in a note, circles it
    def write(z):
        act('tool|pen'); b=g.locator(f'svg[data-z="{z}"]').bounding_box(); x=b['x']+b['width']*.45; y=b['y']+b['height']*.62; m.move(x,y); m.down(); [m.move(x+k*9,y+(k%2)*9-4) for k in range(10)]; m.up(); g.wait_for_timeout(120); return x,y
    def circle(x,y): m.move(x-14,y-20); m.down(); [m.move(a,c,steps=8) for a,c in ((x+106,y-20),(x+106,y+22),(x-14,y+22),(x-14,y-16))]; m.up(); g.wait_for_timeout(120)
    s=S(); pl=next(k for k in s['names'] if k[0]=='P' and not s['names'][k].get('arch')); it=next(i for i in s['items'] if i['k']=='t' and not i.get('done') and i.get('place') and not s['zones'].get(f"i{i['id']}")); mon=g.evaluate("()=>document.querySelector('#rw .p').dataset.a.split('|')[2]")
    for name,page,z,place,due,back in (('project',f'go|proj|{pl}',pl,pl,None,'Notes '+pl),('task',f"go|item|{it['id']}",f"i{it['id']}",it['place'],s['today'],'Notes de la tâche'),('review','go|rev|'+mon,'rev'+mon,None,s['today'],'Bilan'),('full page',f'go|note|{pl}~2',pl,pl,None,'Notes '+pl)):
        act(page)
        if name=='full page': ok('full page: button there',g.locator('.tabs >> text=Entourer').count()==1)
        x,y=write(z); act('tool|lasso'); circle(x,y); ok(name+': window',g.locator('.sheet >> text=En faire').count()==1); name=='task' and g.screenshot(path=O+'/entourer.png'); n=len(S()['items']); g.click('.sheet >> text=Créer'); t=last()
        ok(name+': task made, in its place',len(S()['items'])==n+1 and t['src']['z']==z and len(t['src']['ids'])==1 and (t.get('place') or None)==place and (t.get('due') or None)==due,t); ok(name+': says so, pen back','Tâche créée' in g.inner_text('.mb') and S()['tool']=='pen'); g.click('.mb >> text=Voir'); ok(name+': its page links back',view()==['item',t['id']] and g.locator(f'.one >> text=‹ {back}').count()==1 and fit()<=1,(g.inner_text('.one'),fit())); g.locator(f'.one >> text=‹ {back}').click(); ok(name+': link opens the note',view()[0]=='note' and view()[1].split('~')[0]==z and (name!='full page' or view()[1].endswith('~2')),view())
        name=='project' and act('undo'); name=='project' and ok('undo',len(S()['items'])==n)
    # What becomes of it when the note goes
    t=next(i for i in S()['items'] if (i.get('src') or {}).get('z')==f"i{it['id']}"); act(f"go|item|{it['id']}"); act(f"del|{it['id']}"); u=next(i for i in S()['items'] if i['id']==t['id']); ok('task deleted: the other keeps its ink',not u.get('src') and len(u['e'])==1 and len(u['e'][0]['p'])>10,u); act(f"go|item|{t['id']}"); ok('no dead link',g.locator('.one >> text=‹').count()==0)
    t=next(i for i in S()['items'] if (i.get('src') or {}).get('z')==pl); act(f"go|item|{t['id']}"); act(f"set|{t['id']}|place|B01");
    # Archived project: still possible to circle, the task does not vanish into it
    act('arch|'+pl); act('archgo|B01'); act('go|note|'+pl+'~1'); x,y=write(pl); act('tool|lasso'); circle(x,y); g.click('.sheet >> text=Créer'); a=last(); ok('archived project: the task goes to the first list',a['place']=='B01',a)
    act('go|hub|Pa'); act('hdel|'+pl); act('hdelok'); L=[i for i in S()['items'] if i['id'] in (a['id'],)]; ok('project deleted: the task keeps its ink',len(L)==1 and not L[0].get('src') and len(L[0]['e'])==1,L)
    # Settings: the page where the pen is tried makes nothing
    act('go|cfg|'); n=len(S()['items'])
    if g.locator('svg[data-z=cfg]').count(): x,y=write('cfg'); act('tool|lasso'); circle(x,y); ok('pen trial: no task offered',g.locator('.sheet').count()==0)
    act('cfg|lang|en'); act('go|all|'); ok('English','Tap a circle to select' in g.inner_text('.sub'),g.inner_text('.sub')); ok('no error',not err,err[:3])
