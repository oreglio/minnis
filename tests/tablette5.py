# Stylo gras et lasso au stylet. Essai sur un émulateur, jamais sur la vraie tablette.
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
adb('root'); time.sleep(1); adb('wait-for-device')  # écrire dans /dev/input
sh('settings put global hide_error_dialogs 1; settings put secure immersive_mode_confirmations confirmed; wm size 1920x2560; wm density 300; settings put system screen_off_timeout 1800000; svc power stayon true')
adb('install', '-r', '-t', sys.argv[4]); sh(f'pm clear {PKG}; logcat -c; rm -f /sdcard/Download/Minnis/minnis-* /sdcard/Download/Minnis/folio-*'); start()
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

    T = 'svg[data-new^="t"]'; bar = lambda: ev("document.querySelector('.mb b')?.innerText||''"); nib = lambda v: (ev(f"document.querySelector('[data-a=\"nib|{v}\"]').click()"), time.sleep(.5))
    traits = lambda: ev('Folio.status()').split('active, ')[1].split(' ')[0]
    def tour(sel, n=99):
        x0, y0, x1, y1 = [v*k for v in ev("([s,n])=>{const l=[...document.querySelectorAll(s)].slice(0,n).map(e=>e.getBoundingClientRect());return[Math.min(...l.map(r=>r.left))-6,Math.min(...l.map(r=>r.top))-4,Math.max(...l.map(r=>r.right))+8,Math.max(...l.map(r=>r.bottom))+4]}", [sel, n])]
        c = [(x0, y0), (x1, y0), (x1, y1), (x0, y1), (x0, y0+4)]; pen([(a[0]+(b[0]-a[0])*j/5, a[1]+(b[1]-a[1])*j/5) for a, b in zip(c, c[1:]) for j in range(5)]); time.sleep(.8)
    go('day'); nib(1); pen(zig(T)); time.sleep(2.2); nib(0); pen(zig(T)); time.sleep(2.2); l = items(); ok('gras puis normal en base', [i['e'][0].get('b') for i in l] == [1, None], l); shot('n1')
    w = ev("[...document.querySelectorAll('.col .ik .ink')].map(e=>parseFloat(getComputedStyle(e).strokeWidth))"); ok('gras à l’écran', len(w) == 2 and max(w) > 2*min(w), w)
    n = traits(); nib('l'); tour('.col .row:has([data-a^="chk"]) .ik svg' if ev("CSS.supports('selector(:has(a))')") else '.col .row .ik svg'); shot('n2'); ok('lasso : les deux lignes', bar().startswith('2 choisies'), bar()); ok('lasso sans encre noire', traits() == n, (n, traits()))
    tap('[data-a=pkok]', how='stylus'); ok('Fait au stylet', all(i.get('done') for i in items()), items()); tap('.mb [data-a=undo]', how='stylus'); ok('annuler', not any(i.get('done') for i in items()))
    tour('.col .row .ik svg'); tap('[data-a=pkdel]', how='stylus'); ok('supprimées', not items()); tap('.mb [data-a=undo]', how='stylus'); ok('rendues', len(items()) == 2); tap('[data-a=rmend]', how='stylus')
    nib('l'); tap('.col .row .ik', how='stylus'); ok('toucher une ligne la choisit', bar().startswith('1 choisie'), bar()); tap('[data-a=rmend]', how='stylus'); pen(zig(T)); time.sleep(2.2); ok('puis on écrit', len(items()) == 3)
    go('all'); nib('l'); tour('.col .row.all .ik svg'); ok('Tâches : trois cochées', ev("document.querySelectorAll('.row.sel').length") == 3); go('day')
    # note : entourer et gommer
    pen(zig('svg[data-new^="m"]')); time.sleep(2.2); ev("document.querySelector('.col [data-a^=\"go|meet\"]').click()"); time.sleep(.6); Z = 'svg[data-free]'; notes = lambda: sum(len(v) for x, v in db().items() if '/z/' in x)
    nib(1); x, y, w, h = rect(Z); [pen([(x+200+d, y+h/2), (x+260+d, y+h/2+40), (x+320+d, y+h/2)]) for d in (0, 400)]; time.sleep(.8); ok('deux traits', notes() == 2); nib('l'); tour(Z+' .ink', 1); shot('n3'); ok('entouré', bool(ev("!!document.querySelector('.sheet')"))); tap('.sheet [data-a=erz]', how='stylus'); ok('un trait gommé', notes() == 1, notes())
    log = sh("logcat -d -s Folio:* AndroidRuntime:E"); bad = [l for l in log.splitlines() if ' W Folio' in l or ' E ' in l or 'page :' in l]; ok('journal sans erreur', not bad, bad[:6])
