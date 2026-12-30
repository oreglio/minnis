# Suite de tablette.py : alignement, lendemain, restauration, gros carnet. Essai sur un émulateur (jamais sur la vraie tablette) : version de test, stylet simulé.
import json, subprocess, sys, time, urllib.request
import websocket
ADB = [sys.argv[1], '-s', sys.argv[2]]; OUT = sys.argv[3]; PKG = 'app.minnis.test'
assert sys.argv[2].startswith('emulator-')
def adb(*a, b=False):
    r = subprocess.run(ADB + list(a), capture_output=True); return r.stdout if b else r.stdout.decode().strip()
sh = lambda c: adb('shell', c)
from echecs import note
ok = lambda n, v, d='': note(n, v) or print('OK ' if v else 'ECHEC', n, '' if v else d)
def shot(n): open(f'{OUT}/{n}.png', 'wb').write(adb('exec-out', 'screencap', '-p', b=True))
def start():
    sh(f'am start -W -n {PKG}/app.folio.carnet.MainActivity'); time.sleep(2)
    pid = sh(f'pidof {PKG}'); adb('forward', 'tcp:9333', f'localabstract:webview_devtools_remote_{pid}')
sh('settings put global hide_error_dialogs 1; settings put secure immersive_mode_confirmations confirmed; wm size 1920x2560; wm density 300; settings put system screen_off_timeout 1800000; svc power stayon true')
adb('install', '-r', '-t', sys.argv[4]); sh(f'pm clear {PKG}; logcat -c; rm -f /sdcard/Download/Minnis/minnis-* /sdcard/Download/Minnis/folio-*'); adb('root'); time.sleep(2); adb('wait-for-device'); start()
class Page:
    need = '!!window.folio'
    def __init__(self):
        for _ in range(30):
            try:
                u = json.load(urllib.request.urlopen('http://127.0.0.1:9333/json'))[0]['webSocketDebuggerUrl']
                self.w = websocket.create_connection(u, timeout=20, suppress_origin=True); self.n = 0
                if self.evaluate(self.need): return
            except Exception as e: self.e = e
            time.sleep(.4)
        raise RuntimeError(f'page injoignable {getattr(self, "e", "")}')
    def evaluate(self, code, *arg):
        c = f'({code})({json.dumps(arg[0]) if arg else ""})' if arg or code.startswith('()=>') else code
        self.n += 1; self.w.send(json.dumps({'id': self.n, 'method': 'Runtime.evaluate', 'params': {'expression': c, 'returnByValue': True}}))
        while True:
            m = json.loads(self.w.recv())
            if m.get('id') == self.n: break
        r = m['result']
        if 'exceptionDetails' in r: raise RuntimeError(r['exceptionDetails'])
        return r['result'].get('value')
if True:
    page = Page
    g = page(); ev = g.evaluate
    db = lambda: {k: v for k, v in json.loads(ev('Folio.load()'))}
    k = ev('devicePixelRatio')
    def rect(sel, i=0): return [v*k for v in ev("([s,i])=>{const r=document.querySelectorAll(s)[i].getBoundingClientRect();return[r.left,r.top,r.width,r.height]}", [sel, i])]
    def tap(sel, i=0, how=''):
        x, y, w, h = rect(sel, i); sh(f'input {how} tap {x+w/2:.0f} {y+h/2:.0f}'); time.sleep(.6)
    def pen(pts, up=True):
        c = [f'input stylus motionevent DOWN {pts[0][0]:.0f} {pts[0][1]:.0f}'] + [f'input stylus motionevent MOVE {x:.0f} {y:.0f}' for x, y in pts[1:]]
        if up: c.append(f'input stylus motionevent UP {pts[-1][0]:.0f} {pts[-1][1]:.0f}')
        sh('; '.join(c))
    def zig(sel, i=0, w=500):
        x, y, W, H = rect(sel, i); return [(x+40+j*w/8, y+H*(.25 if j % 2 else .75)) for j in range(9)]
    def relance():
        global g, ev
        sh(f'am force-stop {PKG}'); start(); g = page(); ev = g.evaluate
    items = lambda: [v for x, v in db().items() if '/i/' in x]
    go = lambda a: (ev(f"document.querySelector('.ft [data-a^=\"go|{a}\"]').click()"), time.sleep(.5))
    # alignement encre rapide / page
    go('day'); pen(zig('svg[data-new^="t"]')); time.sleep(.75); shot('b1'); time.sleep(1.4)
    adb('pull', f'/sdcard/Android/data/{PKG}/files/enote.png', f'{OUT}/enote.png')
    dark = lambda f, crop: subprocess.run(['magick', f'{OUT}/{f}', '-background', 'white', '-flatten', '-crop', crop, '+repage', '-colorspace', 'gray', '-threshold', '45%', '-negate', '-trim', '-format', '%@ %w %h %O', 'info:'], capture_output=True, text=True).stdout.split()
    x, y, w, h = rect('svg[data-new^="t"]'); x0, y0 = zig('svg[data-new^="t"]')[0]
    m = ev("(()=>{const s=document.querySelector('.col .row .ik svg');return !!s})()"); ok('la tâche est affichée', m)
    # comparaison pixel à pixel dans la note libre, où l’encre reste en place
    ev("(()=>{const b=document.createElement('button');b.dataset.a='go|bl|B01';document.body.append(b);b.click();b.remove()})()"); time.sleep(.4)
    ev("document.querySelector('.col .row .ik')?.click()"); go('day'); ev("document.querySelector('.col .row .ik').click()"); time.sleep(.7)
    pen(zig('svg[data-free]', w=900)); time.sleep(1.2); shot('b2'); adb('pull', f'/sdcard/Android/data/{PKG}/files/enote.png', f'{OUT}/enote.png')
    x, y, w, h = rect('svg[data-free]'); c = f'{int(w)-8}x{int(h)-8}+{int(x)+4}+{int(y)+4}'; a, b = dark('b2.png', c), dark('enote.png', c)
    n = lambda s: [int(v) for v in s[0].replace('x', '+').split('+')]
    ok('encre rapide et page au même endroit (2 px près)', a and b and all(abs(i-j) <= 2 for i, j in zip(n(a), n(b))), (a, b))
    # gomme au bouton du stylet et outil Gommer
    ev("[...document.querySelectorAll('.tabs [data-a]')].map(b=>b.dataset.a)")
    ev("document.querySelector('[data-a^=\"go|note\"]').click()"); time.sleep(.5); ev("document.querySelector('[data-a=\"tool|rub\"]').click()"); time.sleep(.5)
    px, py = [(q[0], q[1]) for q in [ev("(()=>{const r=document.querySelector('svg[data-free] .ink').getBoundingClientRect();return[r.left+r.width*.5,r.top+r.height*.5]})()")]][0]
    n0 = len(db()); pen([(px*k-150, py*k), (px*k-75, py*k), (px*k, py*k), (px*k+75, py*k), (px*k+150, py*k)]); time.sleep(.6); ok('gommer', not [1 for q in db() if '/z/' in q], [q for q in db() if '/z/' in q])
    go('cfg'); ev("document.querySelector('[data-a=undo]').click()"); time.sleep(.4); ok('annuler rend la note', len([1 for q in db() if '/z/' in q]) == 1)
    # nouveau projet, nom écrit au stylet dans la fenêtre
    ev("document.querySelector('[data-a=\"name|+P\"]').click()"); time.sleep(.6); pen(zig('svg[data-name]', w=400)); time.sleep(.5); shot('b3'); ev("document.querySelector('[data-a=nameok]').click()"); time.sleep(.5); ok('projet nommé au stylet', 'P01' in db()['c1/x/names'] and db()['c1/x/names']['P01'].get('e'))
    # lendemain, app ouverte en arrière-plan puis relancée
    today = db()['meta']['today']; sh('settings put global auto_time 0; input keyevent HOME'); sh(f'date -s "$(date -d @$(( $(date +%s) + 86400 )) +%Y-%m-%dT12:00:00)"'); time.sleep(1); sh(f'am start -n {PKG}/app.folio.carnet.MainActivity'); time.sleep(1.5)
    d = db()['meta']['today']; ok('le lendemain, sans relancer', d > today and d == sh('date +%F'), (today, d)); shot('b4'); go('day'); ok('tâche de la veille reportée', '↻' in ev("document.querySelector('.col').innerText")); 
    # restauration par le sélecteur de fichiers
    go('cfg'); ev("document.querySelector('[data-a=nsave]').click()"); time.sleep(1.5); before = db(); ev("Folio.save(JSON.stringify({put:[],del:JSON.parse(Folio.load()).map(r=>r[0]).filter(q=>q.includes('/i/'))}))"); relance(); ok('(données effacées exprès)', not items())
    go('cfg'); ev("document.querySelector('[data-a=nrest]').click()"); time.sleep(3)
    import re
    def tree(): sh('uiautomator dump /sdcard/u.xml'); return sh('cat /sdcard/u.xml')
    for _ in range(4):
        u = tree(); f = re.search(r'text="minnis-manuel[^"]*"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', u)
        if f: break
        f2 = next((m for n in ('Minnis', 'Downloads?') if (m := re.search(rf'text="{n}"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', u))), None)
        if f2: q = list(map(int, f2.groups())); sh(f'input tap {(q[0]+q[2])//2} {(q[1]+q[3])//2}'); time.sleep(1.5)
    shot('b5')
    if f: q = list(map(int, f.groups())); sh(f'input tap {(q[0]+q[2])//2} {(q[1]+q[3])//2}'); time.sleep(3)
    g = page(); ev = g.evaluate; now = db(); ok('restauration : tout revient', f and {q for q in now} == set(before) and [v for q, v in now.items() if '/i/' in q] == [v for q, v in before.items() if '/i/' in q], (bool(f), len(now), len(before)))
    # vue impossible, puis base illisible : jamais d’écran blanc, jamais d’effacement
    m = db()['meta']; m['view'] = ['meet', 'm999999']; ev('(m)=>{Folio.save(JSON.stringify({put:[["meta",JSON.stringify(m)]],del:[]}))}', m); relance(); ok('page introuvable : retour à l’Accueil', ev("document.querySelector('h2').innerText") == 'Accueil'); sh('logcat -c')
    n1 = len(db()); m = db()['meta']; good = json.dumps(m); m['books'] = 5; ev('(m)=>{Folio.save(JSON.stringify({put:[["meta",JSON.stringify(m)]],del:[]}))}', m); sh(f'am force-stop {PKG}'); start(); time.sleep(1); shot('b6')
    page.need = "true"; g = page(); ev = g.evaluate; ok('base illisible : message et données intactes', 'pas pu s’ouvrir' in ev("document.body.innerText") and len(db()) == n1); ev('(m)=>{Folio.save(JSON.stringify({put:[["meta",m]],del:[]}))}', good); page.need = "!!window.folio"; relance(); ok('réparé après coup', ev("!!document.querySelector('h2')")); sh('logcat -c')
    # un an : 2 000 tâches, 400 notes de 300 traits
    ev("""()=>{const d=i=>{const x=new Date(Date.now()-i%360*864e5);return x.toISOString().slice(0,10)},st=(i,n)=>({i,p:Array.from({length:40},(_,j)=>+(20+(i*7+j*3)%340+j/10).toFixed(1))});let put=[];const f=()=>{Folio.save(JSON.stringify({put,del:[]}));put=[]};
      for(let i=0;i<2000;i++)put.push(['c1/i/'+(5000+i),JSON.stringify({id:5000+i,k:'t',due:d(i),first:d(i),done:i%50?d(i):null,place:null,e:[{p:st(i).p},{p:st(i+1).p}]})]);f();
      for(let m=0;m<400;m++){put.push(['c1/m/m'+(9000+m),JSON.stringify({id:'m'+(9000+m),d:d(m),h:'',place:null,e:[{p:st(m).p}]})]);for(let c=0;c<3;c++)put.push(['c1/z/m'+(9000+m)+'/'+c,JSON.stringify(Array.from({length:100},(_,j)=>st(1e5+m*300+c*100+j)))]);if(m%50==49)f()}f()}"""); relance()
    t = ev("(()=>{const t=n=>{const a=performance.now();n();return Math.round(performance.now()-a)},b=a=>()=>document.querySelector('.ft [data-a^=\"go|'+a+'\"]').click();return{accueil:t(b('home')),jour:t(b('day')),taches:t(b('all')),notes:t(b('notes')),calendrier:t(b('cal'))}})()"); ok('un an de données : pages sous 400 ms', max(t.values()) < 400, t); print('   ', t, 'Mo :', round(ev('Folio.load().length')/1e6, 1))
    relance(); print('    démarrage de la page (ms) :', ev("Math.round(performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd)")); ok('ouverture sans réécrire la base', ev("(()=>{const o=Folio.load().length;return o>1e6})()"))
    log = sh("logcat -d -s Folio:* AndroidRuntime:E"); bad = [l for l in log.splitlines() if ' W Folio' in l or ' E ' in l or 'page :' in l]; ok('journal sans erreur', not bad, bad[:6])
