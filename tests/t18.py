# Aucun bouton ne doit en recouvrir un autre ni sortir de la page
import sys
from playwright.sync_api import sync_playwright as P
J="""()=>{const pg=document.querySelector('#dev').getBoundingClientRect(),clip=e=>{let r=e.getBoundingClientRect(),q={l:r.left,t:r.top,r:r.right,b:r.bottom};for(let p=e.parentElement;p&&p.id!='dev';p=p.parentElement)if(getComputedStyle(p).overflowY!='visible'){const c=p.getBoundingClientRect();q={l:Math.max(q.l,c.left),t:Math.max(q.t,c.top),r:Math.min(q.r,c.right),b:Math.min(q.b,c.bottom)}}return q};
const L=[...document.querySelectorAll('#dev button')].map(e=>[e,clip(e)]).filter(x=>x[1].r-x[1].l>1&&x[1].b-x[1].t>1),bad=[];for(let i=0;i<L.length;i++){const[a,p]=L[i];if(p.r>pg.right+1||p.l<pg.left-1)bad.push('sort: '+a.innerText);for(let j=i+1;j<L.length;j++){const[b,q]=L[j];if(a.contains(b)||b.contains(a))continue;const w=Math.min(p.r,q.r)-Math.max(p.l,q.l),h=Math.min(p.b,q.b)-Math.max(p.t,q.t);if(w>2&&h>2)bad.push(a.innerText.slice(0,20)+' / '+b.innerText.slice(0,20))}}const E=document.querySelector('#dev .col>.eye'),B=document.querySelector('#dev .col>.tabs');if(E&&B){const R=document.createRange();R.selectNodeContents(E);if(R.getBoundingClientRect().right>B.getBoundingClientRect().left-3)bad.push('titre sous les boutons')}const m=document.querySelector('#dev .mb');if(m){const r=m.getBoundingClientRect(),b=m.querySelector('b').getBoundingClientRect(),n=b.right,f=m.querySelector('button').getBoundingClientRect().left;if(n>f||[...m.children].some(e=>e.getBoundingClientRect().right>r.right+1))bad.push('bandeau')}return bad.filter(x=>!document.querySelector('#dev .mb')||!/Tableau|Liste|Semaine|Bilan|Work|Déplacer|Archiver|Renommer/i.test(x))}"""
with P() as p:
    g=p.chromium.launch(channel='chrome').new_context(viewport={'width':1240,'height':1000}).new_page(); g.set_default_timeout(4000); g.goto(sys.argv[1]); g.wait_for_timeout(600); bad=[];n=0
    def nav(*a): g.evaluate("a=>{const b=document.createElement('button');b.dataset.a='go|'+a.join('|');document.body.append(b);b.click();b.remove()}",list(a))
    def chk(w):
        global n; n+=1; r=g.evaluate(J); r and bad.append((w,r[:4]))
    for rh in ('Standard','Aéré'):
        nav('cfg',''); g.click(f'#dev >> text={rh}')
        for v in [('home',''),('inbox',''),('day','2026-12-28'),('list','2026-12-28'),('day','2026-12-30'),('tri',''),('week','2026-12-28'),('rev','2026-12-28'),('cal','2026-12-28'),('all',''),('notes',''),('find',''),('books',''),('bl','B02'),('proj','P02'),('meet','m1'),('item','2'),('note','i2~1'),('cfg','')]: nav(*v); chk((rh,)+v)
        nav('all',''); L=g.locator('.row.all .ik'); 
        for i in range(min(11,L.count())):
            L.nth(i).click()
            if i in(0,1,10): chk((rh,'selection',i+1))
            if i==0 and rh=='Standard': g.locator('#dev').screenshot(path='v1.png')
        nav('week','2026-12-28'); z=g.locator('#dev .col .row:not(.new)>button:first-child').first.bounding_box(); g.mouse.move(z['x']+8,z['y']+9); g.mouse.down(); g.wait_for_timeout(2120); g.mouse.up(); g.locator('.row[data-pk] .ik').first.click(); g.wait_for_timeout(50); g.click('[aria-label=Descendre]'); chk((rh,'bandeau')); g.locator('#dev [aria-label=Supprimer]').first.click(); chk((rh,'bandeau apres suppression'))
        if rh=='Standard': g.locator('#dev').screenshot(path='v2.png')
    print(n,'ecrans, defauts :',bad); print('ECHEC' if bad or not n else 'OK','ecrans')
