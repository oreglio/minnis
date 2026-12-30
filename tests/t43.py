# Essai au hasard : des milliers d'actions, et après chacune l'état doit rester cohérent
import sys,json,os,subprocess,tempfile
from playwright.sync_api import sync_playwright as P
JS=r'''async ([seed,steps])=>{
 const {actions:A,addDays:add,mondayOf:mon,pages:P,postponedCount:rc,render,save,session:X,tasksOfDay:dayTasks,tasksOfWeek:inWeek,weekOf:wOf,lateTasks:lates,openPlaceTasks:T}=folio_test;
 let r=seed;const R=n=>{r=(Math.imul(r^r>>>15,2246822519)+0x9E3779B9)|0;return ((r^r>>>13)>>>0)%n},pick=l=>l[R(l.length)],bad=new Map,log=[],J=JSON.stringify;
 const say=(k,d)=>{if(!bad.has(k))bad.set(k,{n:0,ex:d,log:log.slice(-6)});bad.get(k).n++};
 const core=()=>{const{view,back,tool,n,...x}=folio_test.state;return J(x)};
 const days=()=>Array.from({length:45},(_,i)=>add(folio_test.state.today,i-15)),ids=x=>x.map(i=>i.id);
 const check=()=>{const all=[...folio_test.state.items,...Object.values(folio_test.state.shelf).flatMap(x=>x.items||[])];
  const seen=new Set;for(const i of folio_test.state.items){if(seen.has(i.id))say('numéro en double',i);seen.add(i.id)}
  const D_=new Map(days().map(d=>[d,new Set(ids(dayTasks(d)))])),W_=new Map;for(const i of folio_test.state.items)if(i.w)W_.set(wOf(i),new Set(ids(inWeek(wOf(i)))));
  for(const i of folio_test.state.items){const c={...i,e:0};if(i.due&&i.w)say('un jour et une semaine à la fois',c);if(i.place&&!folio_test.state.names[i.place])say('rangée dans une liste qui n’existe pas',c);
   if(i.done&&i.done>folio_test.state.today)say('faite dans le futur',c);if(i.due===undefined||i.due==='')say('date mal vide',c);if(i.k!='t'&&i.w)say('décision ou note à la semaine',c);
   if(i.k!='t')continue;const on=[...D_].filter(([d,s])=>s.has(i.id)).map(x=>x[0]),g=!i.done&&i.place&&folio_test.state.names[i.place]?.arch;
   if(g){if(on.length)say('projet archivé mais visible au jour',{c,on});continue}
   if(i.done){const e=i.done==folio_test.state.today&&i.due>folio_test.state.today?[i.done,i.due]:[i.done];if(i.done>=add(folio_test.state.today,-15)&&J(on)!=J(e.filter(d=>D_.has(d))))say('faite : pas seulement au jour où c’est fait',{c,on})}
   else{const e=i.due?[i.due<folio_test.state.today?folio_test.state.today:i.due]:[];if(J(on)!=J(e.filter(d=>D_.has(d))))say('ouverte : pas à une seule date',{c,on,e});
    if(i.w&&!W_.get(wOf(i))?.has(i.id))say('absente de sa semaine',c);if(i.w&&wOf(i)<mon(folio_test.state.today))say('restée dans une semaine passée',c)}
   if(!(rc(i)>=0)||rc(i)>400)say('compte de reports absurde',{c,n:rc(i)});if(i.h?.some(([q,d,t])=>!q||d>folio_test.state.today||q==t))say('historique tordu',c)}
  for(const m of folio_test.state.meets)if(m.place&&!folio_test.state.names[m.place])say('réunion dans un projet qui n’existe pas',m);
  for(const[id,x]of Object.entries(folio_test.state.shelf))if(id==folio_test.state.book)say('carnet ouvert et rangé à la fois',id);
  if(folio_test.state.books.filter(b=>b.id!=folio_test.state.book).some(b=>!folio_test.state.shelf[b.id]))say('carnet perdu',folio_test.state.books.map(b=>b.id));
  const want=folio_test.state.items.filter(i=>i.k=='t'&&!i.done&&!(i.place&&folio_test.state.names[i.place]?.arch)).length;X.tasksFilter={f:'open',p:null,g:'date',n:0};const n=+(P.all().match(/Ouvertes (\d+)/)||[])[1];if(n!=want)say('Tâches : le compte est faux',{n,want});
 };
 const total=()=>folio_test.state.items.length+Object.values(folio_test.state.shelf).reduce((n,x)=>n+(x.items?.length||0),0);
 const Q=()=>pick(['',folio_test.state.today,add(folio_test.state.today,1),add(folio_test.state.today,3),add(folio_test.state.today,9),add(folio_test.state.today,20),'W'+mon(folio_test.state.today),'W'+add(mon(folio_test.state.today),7),'W'+add(mon(folio_test.state.today),14)]);
 const go=()=>{const i=pick(folio_test.state.items),c=Object.keys(folio_test.state.names).filter(k=>/^[BP]\d/.test(k)),op=c.filter(k=>!folio_test.state.names[k].arch),V=pick([['home',''],['day',folio_test.state.today],['day',add(folio_test.state.today,R(12)-6)],['week',mon(add(folio_test.state.today,R(20)-6))],['all',''],['proj',pick(c.filter(k=>k[0]=='P'))],['bl',pick(c.filter(k=>k[0]=='B'))],['hub','P'],['rev',mon(folio_test.state.today)],['cal',folio_test.state.today],['notes','']].filter(v=>v[1]!==undefined));
  const some=()=>{X.pickedTasks=new Set(ids(folio_test.state.items.filter(()=>!R(6))))},pks=()=>{X.movePicks=new Set(folio_test.state.items.filter(()=>!R(7)).map(i=>'i|'+folio_test.state.book+'|'+i.id));if(!R(3)){const b=folio_test.state.books.find(b=>b.id!=folio_test.state.book&&!b.arch);if(b)for(const i of folio_test.state.shelf[b.id].items)if(!R(6))X.movePicks.add('i|'+b.id+'|'+i.id)}};
  const o={dater(){A.setd(i.id,Q())},cocher(){A.chk(i.id)},ranger(){A.pick('item',i.id);A.choose(pick([...op,'']))},type(){A.kset(i.id,pick(['t','d','n']))},priorité(){A.set(i.id,'pri',R(2)?1:'')},
   lot(){some();X.pickedTasks.size&&A.bulk(pick(['0','1','7','x','ok','pri']))},lotdate(){some();const q=Q();X.pickedTasks.size&&q&&A.bulk('on',q)},lotrange(){some();X.pickedTasks.size&&A.bulk('place',pick([...op,'']))},
   glisser(){X.moveMode=true;pks();if(X.movePicks.size)R(2)?A.mvto('day',add(folio_test.state.today,R(9)-1)):A.mvto('week',mon(add(folio_test.state.today,R(18))));X.moveMode=false;X.movePicks.clear()},glisserdans(){X.moveMode=true;pks();if(X.movePicks.size)A.mvto('place',pick(op));X.moveMode=false;X.movePicks.clear()},
   aujourdhui(){A.plan(i.id)},deplanifier(){A.unplan(i.id)},toutdeplanifier(){A.unall(pick(op))},toutgarder(){A.keepall()},
   point(){const l=[...lates(),...T().filter(i=>!i.done&&i.due==folio_test.state.today)].slice(0,8);if(l.length){for(const i of l)if(R(2))A.tri(i.id,pick(['ok','0','1','7','x']));A.trigo(ids(l).join(','))}},
   archiver(){const k=pick(op);if(k[0]=='B'&&op.filter(x=>x[0]=='B').length<2)return;A.arch(k);if(X.popup?.t=='arch')A.archgo(R(2)?pick(op.filter(x=>x[0]=='B'&&x!=k)):'')},rouvrir(){const k=c.find(k=>folio_test.state.names[k].arch);k&&A.unarch(k)},
   carnet(){const b=pick(folio_test.state.books.filter(b=>!b.arch));A.open(b.id)},autrecarnet(){const b=folio_test.state.books.find(b=>b.id!=folio_test.state.book&&!b.arch);some();if(b&&X.pickedTasks.size&&X.pickedTasks.size<folio_test.state.items.length)A.mvgo(b.id)},
   répéter(){i.k=='t'&&!i.done&&A.rset(i.id,pick(['','d','w']))},demain(){A.next()}};
  const w=pick(['dater','dater','dater','cocher','cocher','cocher',...Object.keys(o)]);folio_test.state.view=V;log.push(w+' '+(i?.id||''));const n0=total();o[w]();return[w,n0]};
 const every_=()=>[...folio_test.state.items,...Object.values(folio_test.state.shelf).flatMap(x=>x.items||[])];
 let done=0,un=0;const cnt={};
 for(let k=0;k<steps;k++){if(folio_test.state.items.length<8)A.open(folio_test.state.books.find(b=>b.id!=folio_test.state.book).id);const b0=core(),h0=X.history.length,was=J(X.history[h0-1]||0);const old=new Map(every_().map(i=>[i.id,[i.k,rc(i)]])),nx=new Set(every_().map(i=>i.nx).filter(Boolean)),bk=folio_test.state.book;let w,n0;try{[w,n0]=go();cnt[w]=(cnt[w]||0)+1}catch(e){say('plantage : '+e.message,log.slice(-1));continue}
  const n1=total(),now_=every_(),has_=new Set(now_.map(i=>i.id));if(w!='autrecarnet'&&[...old.keys()].some(id=>!has_.has(id)&&!nx.has(id))&&w!='glisserdans')say('tâche perdue par « '+w+' »',{n0,n1});if(n1>n0&&!['cocher','lot','point'].includes(w)&&n1-n0>0)say('tâche en double par « '+w+' »',{n0,n1});
  try{X.popup=null;render()}catch(e){say('affichage : '+e.message,[folio_test.state.view,log.slice(-1)])}
  for(const i of now_){const o=old.get(i.id);if(o&&o[0]=='t'&&i.k=='t'&&rc(i)<o[1])say('le nombre de reports a baissé',{w,...i,avant:o[1],après:rc(i)})}
  check();done++;
  if(!R(5)&&w!='carnet'&&core()!=b0&&J(X.history[X.history.length-1])!=was){A.undo();if(core()!=b0){const a=JSON.parse(b0),z=JSON.parse(core());say('annuler ne revient pas pareil après « '+w+' »',Object.keys({...a,...z}).filter(k=>J(a[k])!=J(z[k])))}un++;check()}
  if(!(k%50)){const v=folio_test.state.view;try{for(const x of [['home',''],['day',folio_test.state.today],['list',folio_test.state.today],['week',mon(folio_test.state.today)],['all',''],['rev',mon(folio_test.state.today)],['cal',folio_test.state.today],['hub','P'],['hub','B'],['tri','']]){folio_test.state.view=x;render()}}catch(e){say('affichage : '+e.message,folio_test.state.view)}folio_test.state.view=v;await new Promise(r=>setTimeout(r))}
 }
 // Ce que la tablette enregistrerait : une vraie sauvegarde ne doit jamais être prise pour abîmée
 const recs=()=>{const S=folio_test.state,F=['items','meets','zones','zt','names','ocr','ln','zp','ord','hab'],m={...S};delete m.shelf;F.forEach(f=>delete m[f]);const l=[['meta',m]];for(const b of S.books){const x=b.id==S.book?S:S.shelf[b.id];for(const i of x.items)l.push([b.id+'/i/'+i.id,i]);for(const i of x.meets)l.push([b.id+'/m/'+i.id,i]);for(const f of F.slice(3))if(x[f])l.push([b.id+'/x/'+f,x[f]]);for(const k in x.zones)l.push([b.id+'/z/'+k+'/0',x.zones[k]])}return JSON.parse(JSON.stringify(l))};
 folio_test.state.view=['home',''];save();return{done,un,cnt,today:folio_test.state.today,bad:[...bad],core:core(),damage:folio_test.findDamage(recs())}}'''
F=tempfile.mkdtemp()+'/essai.html'; subprocess.run(['node',os.path.join(os.path.dirname(os.path.abspath(__file__)),'../ui/build.mjs'),'--test',F],check=True,stdout=subprocess.DEVNULL)
with P() as p:
    b=p.chromium.launch(channel='chrome'); ok=lambda n,v,d='':print('OK ' if v else 'ECHEC',n,'' if v else d); tot=0
    for seed in (int(x) for x in (sys.argv[3].split(',') if len(sys.argv)>3 else '1,2,3'.split(','))):
        g=b.new_context(viewport={'width':1240,'height':1000}).new_page(); err=[]; g.on('pageerror',lambda e:err.append(str(e))); g.goto('file://'+F); g.wait_for_timeout(500)
        r=g.evaluate(JS,[seed,500]); tot+=r['done']; ok(f"graine {seed} : {r['done']} actions, {r['un']} annulées, jusqu’au {r['today']}",not r['bad'] and not err and r['done']>450,err)
        ok(f'graine {seed} : sauvegarde jugée saine',r['damage']=='',r['damage'])
        for k,v in r['bad']: print('   ×',v['n'],k,json.dumps(v['ex'],ensure_ascii=False)[:420],v['log'])
        g.reload(); g.wait_for_timeout(300); z=g.evaluate("()=>{const{view,back,tool,n,...x}=folio_test.state;return JSON.stringify(x)}"); ok(f'graine {seed} : pareil après relance',json.loads(z)==json.loads(r['core']))
