# Bouton du stylet, par le vrai chemin d’Android (évènements du noyau). Essai sur un émulateur, jamais sur la vraie tablette.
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

    import re
    dev = next(n for n in re.findall(r'(/dev/input/event\d+)', sh('getevent -p')) if sh(f'getevent -lp {n}').find('"virtio_input_multi_touch_1"') > 0)
    # L'écran simulé est centré dans l'écran physique de l'émulateur, qui n'a pas les mêmes proportions
    larg, haut = map(int, re.search(r'Physical size: (\d+)x(\d+)', sh('wm size')).groups()); marge = (haut-2560*larg/1920)/2
    def btn(x0, x1, y, side=1):  # stylet posé en (x0, y), glissé jusqu'à x1, bouton maintenu
        X = lambda v: int(v*32767/1920); Y = int((marge+y*larg/1920)/haut*32767); E = lambda *l: [f'sendevent {dev} {a} {b} {c}' for a, b, c in l]; S = (0, 0, 0)
        c = E((3, 47, 0), (3, 57, 77), (3, 55, 1), (3, 53, X(x0)), (3, 54, Y), (3, 58, 500), (3, 48, 5), (1, 331, side), S)
        for j in range(1, 13): c += E((3, 53, X(x0+(x1-x0)*j/12)), (3, 54, Y+j % 2), S)
        sh('; '.join(c + E((3, 57, -1), (1, 331, 0), S)))
    T = 'svg[data-new^="t"]'; IK = '.col .row:has([data-a^="chk"]) .ik svg'; row = '.col [data-a^="chk"]'; st = lambda: ev('Folio.status()')
    ok('bouton pas encore vu', 'pas encore vu' in st(), st()); traits = lambda: int(re.search(r'(\d+) trait', st())[1])
    go('day'); pen(zig(T)); time.sleep(2.2); ok('tâche écrite', len(items()) == 1); n = traits()
    x, y, w, h = ev("()=>{const r=document.querySelector('.col [data-a^=\"chk\"]').closest('.row').querySelector('.ik svg').getBoundingClientRect();return[r.left,r.top,r.width,r.height]}"); R = [v*k for v in (x, y, w, h)]
    btn(R[0]+R[2]*.3, R[0]+R[2]*.6, R[1]+R[3]/2, 0); time.sleep(.8); ok('sans bouton : rien de gommé', len(items()) == 1 and len(items()[0]['e']) == 1); go('day'); time.sleep(.5)
    btn(R[0]+R[2]*.3, R[0]+R[2]*.6, R[1]+R[3]/2); time.sleep(1); shot('g1'); ok('avec bouton : ligne gommée', not items(), items()); ok('la page le dit', 'supprimée' in (ev("document.querySelector('.mb')?.innerText||''")), ev("document.querySelector('.mb')?.innerText||''"))
    ok('pas de trait noir pendant la gomme', traits() == n, (n, traits())); ok('bouton reconnu', 'vu (outil 2, boutons 32)' in st(), st()); print('   ', st())
    ev("document.querySelector('.mb [data-a=undo]').click()"); time.sleep(.5); ok('annuler', len(items()) == 1)
    # une page de notes : écrire, gommer, réécrire
    pen(zig('svg[data-new^="m"]')); time.sleep(2.2); ev("document.querySelector('.col [data-a^=\"go|meet\"]').click()"); time.sleep(.6); Z = 'svg[data-free]'; notes = lambda: sum(len(v) for x, v in db().items() if '/z/' in x)
    p = zig(Z, w=900); pen(p); time.sleep(.8); a = notes(); x, y, w, h = rect(Z); btn(p[0][0], p[-1][0], y+h/2); time.sleep(.8); ok('note gommée', a == 1 and notes() == 0, (a, notes())); pen(p); time.sleep(.8); ok('puis le stylet écrit de nouveau', notes() == 1); shot('g2')
    ok('et encore', (pen(p), time.sleep(.8), notes())[2] == 2)
    # un mot en cinq lettres : un seul passage doit toutes les prendre, dans une ligne puis dans une note
    def mot(sel, dy=.5):
        x, y, w, h = rect(sel); y += h*dy
        for j in range(5): pen([(x+60+j*70, y-14), (x+80+j*70, y+14), (x+100+j*70, y-14)])
        return x+50, x+60+5*70, y
    ev("()=>{window.L=[];for(const t of['pointerdown','pointerup','pointercancel'])document.addEventListener(t,e=>L.push(t),true)}")
    q = notes(); a = mot(Z, .85); time.sleep(.8); ok('mot écrit dans la note', notes() == q+5, notes()); btn(*a); time.sleep(.8); ok('note : mot gommé en un passage', notes() == q, (notes(), q, ev('L.slice(-3)')))
    go('day'); n = len(items()); mot(T); time.sleep(2.4); ok('mot écrit en tâche', len(items()) == n+1 and len(items()[-1]['e']) == 5, items())
    x, y, w, h = ev("()=>{const r=[...document.querySelectorAll('.col [data-a^=\"chk\"]')].at(-1).closest('.row').querySelector('.ik svg').getBoundingClientRect();return[r.left,r.top,r.width,r.height]}")
    btn(x*k+4, (x+w)*k, (y+h/2)*k); time.sleep(.8); shot('g3'); ok('tâche : mot gommé en un passage', len(items()) == n, ([len(i['e']) for i in items()], ev('L.slice(-3)')))
    log = sh("logcat -d -s Folio:* AndroidRuntime:E"); bad = [l for l in log.splitlines() if ' W Folio' in l or ' E ' in l or 'page :' in l]; ok('journal sans erreur', not bad, bad[:6])
