# Essai sur un émulateur (jamais sur la vraie tablette) : version de test, stylet simulé.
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
adb('install', '-r', '-t', sys.argv[4]); sh(f'pm clear {PKG}; logcat -c; rm -f /sdcard/Download/Minnis/minnis-* /sdcard/Download/Minnis/folio-*'); start()
class Page:
    def __init__(self):
        for _ in range(30):
            try:
                u = json.load(urllib.request.urlopen('http://127.0.0.1:9333/json'))[0]['webSocketDebuggerUrl']
                self.w = websocket.create_connection(u, timeout=20, suppress_origin=True); self.n = 0
                if self.evaluate("!!window.folio"): return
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
    r = rect('#dev'); ok('page plein écran 1920x2560', abs(r[2]-1920) < 3 and abs(r[3]-2560) < 3, r)
    d = db(); ok('carnet vide, vraie date', d['meta']['today'] == sh('date +%F') and not [x for x in d if '/i/' in x or '/z/' in x], d.keys()); shot('a1')
    print('   ', ev('Folio.status()'))
    # une tâche au stylet
    ev("document.querySelector('.ft [data-a^=\"go|day\"]').click()"); time.sleep(.5)
    pen(zig('svg[data-new^="t"]'), up=False); q = ev("(()=>{const n=[...document.querySelectorAll('.zone .ink')].at(-1);return [Folio.inking(),n&&n.getAttribute('d')]})()")
    ok('encre rapide pendant le trait, page au repos', q == [True, None], q)
    x, y = zig('svg[data-new^="t"]')[-1]; sh(f'input stylus motionevent UP {x:.0f} {y:.0f}'); time.sleep(2.2)
    it = [v for k2, v in db().items() if '/i/' in k2]; ok('ligne écrite = une tâche en base', len(it) == 1 and it[0]['due'] == d['meta']['today'] and len(it[0]['e'][0]['p']) >= 16, it)
    adb('pull', f'/sdcard/Android/data/{PKG}/files/enote.png', f'{OUT}/enote.png'); shot('a2')
    # réunion : 230 traits, donc 3 blocs
    pen(zig('svg[data-new^="m"]')); time.sleep(2.2); ev("document.querySelector('.col [data-a^=\"go|meet\"]').click()"); time.sleep(.6)
    pen(zig('svg[data-free]', w=900)); time.sleep(.8); shot('a3')
    z = [x for x in db() if '/z/' in x]; ok('note de réunion en base', len(z) == 1, z)
    t = time.time(); ev("""()=>{const z=document.querySelector('svg[data-free]'),r=z.getBoundingClientRect(),f=(t,x,y)=>z.dispatchEvent(new PointerEvent(t,{bubbles:true,pointerId:1,pointerType:'mouse',clientX:x,clientY:y,buttons:1}));z.setPointerCapture=()=>{};
      for(let i=0;i<229;i++){const x=r.left+20+i%40*12,y=r.top+60+Math.floor(i/40)*30;f('pointerdown',x,y);f('pointermove',x+8,y+15);f('pointerup',x+8,y+15)}}"""); dt = time.time()-t
    z = {x: len(v) for x, v in db().items() if '/z/' in x}; ok(f'230 traits en 3 blocs ({dt/229*1000:.0f} ms par trait)', sorted(z.values()) == [30, 100, 100], z)
    # fermeture forcée puis relance
    n = len(db()); sh(f'am force-stop {PKG}'); start(); g = page(); ev = g.evaluate
    d2 = db(); ok('fermeture forcée : rien de perdu', len(d2) == n and sum(len(v) for x, v in d2.items() if '/z/' in x) == 230, len(d2))
    ok('note relue à l’écran', ev("document.querySelectorAll('svg[data-free] .ink').length") == 230 or ev("document.querySelector('.col').innerHTML.length") > 300)
    # écrire puis quitter aussitôt
    ev("document.querySelector('.ft [data-a^=\"go|day\"]').click()"); time.sleep(.5); pen(zig('svg[data-new^="t"]')); sh('input keyevent HOME'); time.sleep(1.5); sh(f'am force-stop {PKG}'); start(); g = page(); ev = g.evaluate
    ok('écrire puis quitter aussitôt : gardé', len([1 for x in db() if '/i/' in x]) == 2, [x for x in db() if '/i/' in x])
    # appui long au stylet et au doigt
    ev("document.querySelector('.ft [data-a^=\"go|day\"]').click()"); time.sleep(.5)
    for how in ('stylus', 'touchscreen'):
        x, y, w, h = rect('svg[data-new^="t"]'); sh(f'input {how} swipe {x+300:.0f} {y+h/2:.0f} {x+301:.0f} {y+h/2:.0f} 2300'); time.sleep(.5)
        ok(f'appui de 2 s ({how})', ev("!!document.querySelector('.mb')") and len([1 for x in db() if '/i/' in x]) == 2); ev("document.querySelector('[data-a=rmend]')?.click()"); time.sleep(5.2 if how == 'stylus' else .2)
    # sauvegarde, effacement, restauration
    ev("document.querySelector('.ft [data-a^=\"go|cfg\"]').click()"); time.sleep(.4); ev("document.querySelector('[data-a=nsave]').click()"); time.sleep(1.5); shot('a4')
    f = sh('ls /sdcard/Download/Minnis').split(); f = [x for x in f if 'manuel' in x]; ok('sauvegarde dans Téléchargements/Minnis', f and 'Enregistré' in ev("document.querySelector('.col').innerText"), f)
    if f:
        s = json.loads(sh(f'cat /sdcard/Download/Minnis/{f[-1]}')); a = db(); ok('sauvegarde complète', {x for x, _ in s['rec']} == set(a), len(s['rec']))
    # retour
    ev("document.querySelector('.ft [data-a^=\"go|cal\"]').click()"); time.sleep(.4); sh('input keyevent BACK'); time.sleep(.6); ok('retour : page précédente', 'Réglages' in ev("document.querySelector('#dev h2').innerText"))
    # date qui change en arrière-plan : la tâche doit suivre
    log = sh("logcat -d -s Folio:* FauxEnote:* AndroidRuntime:E"); bad = [l for l in log.splitlines() if ' W Folio' in l or ' E ' in l or 'page :' in l or 'hors' in l]
    ok('journal sans erreur', not bad, bad[:6]); print('   ', [l.split('FauxEnote: ')[1] for l in log.splitlines() if 'FauxEnote: ' in l][:14])
