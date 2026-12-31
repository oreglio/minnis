# Coupure juste après un trait, restauration saine puis abîmée. Essai sur un émulateur, jamais sur la vraie tablette.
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
# Un émulateur qui démarre est saturé : le trait met alors plus de 200 ms à être écrit, contre 10 au calme, et la coupure passe avant lui
for _ in range(60):
    if float(sh('cat /proc/loadavg').split()[0]) < 6: break
    time.sleep(3)
else: sys.exit('émulateur trop chargé : essai non fait')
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

    import re, os, tempfile
    def relance(): global g, ev; sh(f'am force-stop {PKG}'); start(); g = page(); ev = g.evaluate
    lignes = lambda: [v for x, v in db().items() if '/i/' in x]
    # coupé dans la seconde qui suit le trait
    ev("document.querySelector('.ft [data-a^=\"go|day\"]').click()"); time.sleep(.5); pen(zig('svg[data-new^="t"]')); sh(f'am force-stop {PKG}'); start(); g = page(); ev = g.evaluate; time.sleep(.5)
    ok('coupée juste après le trait : la tâche est là', len(lignes()) == 1 and 'draft' not in db(), list(db()))
    def choisir(nom):
        ev("document.querySelector('.ft [data-a^=\"go|cfg\"]').click()"); time.sleep(.4); ev("Folio.restore()"); time.sleep(3)
        for essai in range(8):
            sh('uiautomator dump /sdcard/ui.xml'); x = sh('cat /sdcard/ui.xml'); m = re.search(r'text="' + re.escape(nom) + r'"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', x)
            if m: a, b, c, d = map(int, m.groups()); sh(f'input tap {(a+c)//2} {(b+d)//2}'); time.sleep(3.5); return True
            m = re.search(r'text="Wait"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', x)  # alerte de l'émulateur, pas de Folio
            if m: a, b, c, d = map(int, m.groups()); sh(f'input tap {(a+c)//2} {(b+d)//2}')
            time.sleep(1)
        shot('f-' + nom); sh('input keyevent BACK'); return False
    def fichier(nom, rec):
        f = tempfile.mktemp(); open(f, 'w').write(json.dumps({'app': 'folio', 'v': 1, 'rec': rec})); sh('mkdir -p /sdcard/Download'); adb('push', f, '/sdcard/Download/' + nom); os.remove(f); sh(f'am broadcast -a android.intent.action.MEDIA_SCANNER_SCAN_FILE -d file:///sdcard/Download/{nom}')
    tout = [[x, v] for x, v in db().items()]; n0 = db()['meta']['n']; rec = lambda **o: [[x, {**v, **o} if x == 'meta' else v] for x, v in tout]
    ligne = lambda e: ['c1/i/7', {'id': 7, 'k': 't', 'due': None, 'first': None, 'place': 'B01', 'e': e}]
    fichier('folio-saine.json', [r for r in rec(n=3) if '/i/' not in r[0]] + [ligne([{'t': 'Restaurée', 'x': 0, 'y': 15, 's': 17}])])
    fichier('folio-abimee.json', [r for r in rec() if '/i/' not in r[0]] + [ligne([{}])])
    avant = db(); ok('fichier abîmé choisi', choisir('folio-abimee.json')); g = page(); ev = g.evaluate; time.sleep(2.5); shot('f1'); apres = db(); ok('restauration abîmée : les notes d’avant sont là', [v['id'] for v in lignes()] == [v['id'] for x, v in avant.items() if '/i/' in x] and not ev('Folio.onTrial()'), list(apres))
    ok('la page marche', ev("!!document.querySelector('#dev .pg')")); ok('et c’est dit', any(x in ev("document.body.innerText") for x in ('abîmée', 'Restore refused, this backup is damaged')), ev("document.body.innerText")[:300])
    ok('fichier sain choisi', choisir('folio-saine.json')); g = page(); ev = g.evaluate; time.sleep(1); shot('f2'); ok('restauration saine : en place', [v['id'] for v in lignes()] == [7] and not ev('Folio.onTrial()'), lignes()); ok('le compteur ne recule pas', db()['meta']['n'] >= n0, (db()['meta']['n'], n0))
    relance(); ok('toujours là après fermeture', [v['id'] for v in lignes()] == [7]); log = sh('logcat -d -s Folio:* AndroidRuntime:E'); bad = [l for l in log.splitlines() if ' E ' in l]; ok('journal sans erreur', not bad, bad[:5])
