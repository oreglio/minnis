import sys
from playwright.sync_api import sync_playwright as P
# Toutes les combinaisons : rien ne deborde, la ligne vide est toujours la
with P() as p:
    b=p.chromium.launch(channel='chrome'); g=b.new_context(viewport={'width':1240,'height':1000}).new_page(); g.goto(sys.argv[1]); g.wait_for_timeout(500); bad=[];n=0
    for rh in (22,28):
      for late in (0,1,2,5):
        for ms in (0,1,2,5):
          for k in (0,1,2,6):
           for nk in ((0,2) if k in (1,6) else (0,1,2,5)):
            hb=(0,2,5,9)[n%4 if n%5 else 0]; s=g.evaluate("""([rh,late,ms,k,nk,hb])=>{const T='2026-12-28',e=[{t:'Essai de phrase',x:0,y:15,s:17}],S={today:T,n:900,tool:'pen',bg:'grid',rh,side:'R',view:['day',T],back:[],zones:{},items:[],meets:[]};let i=1;
              for(let j=0;j<late;j++)S.items.push({id:i++,k:'t',due:'2026-12-24',first:'2026-12-24',place:null,e});for(let j=0;j<9;j++)S.items.push({id:i++,k:'t',due:T,first:T,place:null,e});
              for(let j=0;j<k;j++)S.items.push({id:i++,k:'d',due:T,first:T,place:null,e});for(let j=0;j<nk;j++)S.items.push({id:i++,k:'n',due:T,first:T,place:null,e});for(let j=0;j<ms;j++)S.meets.push({id:'m'+j,d:T,h:'09:00',place:null,e});S.hbv=1;S.hab={};for(let j=0;j<hb;j++)S.hab['h'+j]={id:'h'+j,e,days:[0,1,2,3,4,5,6],from:T,to:null,log:{}};localStorage.setItem('folio-maquette-1',JSON.stringify(S))}""",[rh,late,ms,k,nk,hb])
            g.reload(wait_until='domcontentloaded'); g.wait_for_selector('.duo'); n+=1
            r=g.evaluate("""()=>{const c=document.querySelector('.col').getBoundingClientRect(),h=Math.max(...[...document.querySelectorAll('.col>*')].map(e=>e.getBoundingClientRect().bottom));return [h<=c.bottom+2,['n','t'].every(k=>document.querySelector('.duo svg[data-new^="'+k+'|"]'))]}""")
            if not r[0] or not r[1] and not hb: bad.append((rh,late,ms,k,nk,hb,r))
    print(n,'combinaisons, defauts :',bad); print('ECHEC' if bad or not n else 'OK','combinaisons')
