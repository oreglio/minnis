# Chaque type de donnée : exporté depuis l'ancienne app (Folio 0.30), importé dans Minnis, puis exporté de nouveau.
# tablette7.py <adb> <émulateur> <dossier> <apk Minnis> <apk Folio>. Jamais sur la vraie tablette.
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
ANCIENNE, NEUVE = 'app.folio.carnet.test', 'app.minnis.test'; adb('install', '-r', '-t', sys.argv[4]); sh(f'pm clear {NEUVE}'); PKG = ANCIENNE; adb('install', '-r', '-t', sys.argv[5]); sh(f'pm clear {PKG}; logcat -c; rm -f /sdcard/Download/Minnis/minnis-* /sdcard/Download/Folio/*-*'); start()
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
    import re, datetime as dt
    def choisir(nom):
        ev("document.querySelector('.ft [data-a^=\"go|cfg\"]').click()"); time.sleep(.4); ev("Folio.restore()"); time.sleep(3)
        for essai in range(8):
            sh('uiautomator dump /sdcard/ui.xml'); x = sh('cat /sdcard/ui.xml'); m = re.search(r'text="' + re.escape(nom) + r'"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', x)
            if m: a, b, c, d = map(int, m.groups()); sh(f'input tap {(a+c)//2} {(b+d)//2}'); time.sleep(3.5); return True
            m = re.search(r'text="Wait"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', x)  # alerte de l'émulateur, pas de Folio
            if m: a, b, c, d = map(int, m.groups()); sh(f'input tap {(a+c)//2} {(b+d)//2}')
            time.sleep(1)
        shot('f-' + nom); sh('input keyevent BACK'); return False

    def ouvrir(p): global PKG, g, ev; PKG = p; start(); g = page(); ev = g.evaluate; time.sleep(1)
    T = db()['meta']['today']; J = lambda n: str(dt.date.fromisoformat(T) + dt.timedelta(n)); L = str(dt.date.fromisoformat(T) - dt.timedelta(dt.date.fromisoformat(T).weekday()))
    trait = lambda i, x=0: {'i': i, 'p': [x, 20, x+8, 4, x+16, 20.5, x+24, 8]}; gras = lambda i: {**trait(i, 40), 'w': 3}; texte = lambda t, i=1: {'i': i, 't': t, 'x': 0, 'y': 15, 's': 17}
    reglages = {'n': 5000, 'pw': 1.6, 'bg': 'dots', 'rh': 26, 'side': 'L', 'lang': 'fr', 'wn': 'jan1', 'wv': 'y', 'hp': '1', 'hc': '1', 'fn': 'inter', 'fw': 'plexc', 'cap': 4, 'zf': 11, 'zw': 13, 'op': 'day', 'pg': {'home': ['note', 'now', 'proj'], 'day': ['todo', 'meet', 'week']}, 'aa': True, 'bold': 1, 'hdn': True, 'hbf': '', 'hbv': 1, 'hbt': 1, 'pen': 1, 'ag': {'12': None}, 'agx': ['c1|77'], 'fo': {'d': T, 'b': 'c1', 'l': ['1', '3']}, 'rec': [], 'ops': ['a'*32 + '@1798000000000'],
        'inbox': [{'id': 4000, 'e': [trait(1), gras(2)], 'd': T, 'b': 'c1'}, {'id': 4001, 'e': [texte('idée tapée & notée')], 'd': J(-3), 'b': 'c2'}],
        'books': [{'id': 'c1', 'n': {'t': 'Travail'}}, {'id': 'c2', 'n': {'e': [trait(1), trait(2, 30)], 'tx': {'s': '8.0.8', 't': 'Perso'}, 'tv': 1}}, {'id': 'c3', 'n': {'t': 'Vieux carnet'}, 'arch': J(-90)}]}
    P = {'meta': {**db()['meta'], **reglages}}
    def carnet(b):
        I = lambda id, k='t', **o: P.__setitem__(f'{b}/i/{id}', {'id': id, 'k': k, 'due': None, 'first': None, 'place': None, 'e': [trait(1), trait(2, 30)], 'c': J(-20), **o})
        I(1, due=T, first=J(-6), pri=True, mt=1798000000000); I(2, due=T, first=T, done=T, h='14:30'); I(3, w=L, place='P01'); I(4, place='B01', e=[texte('Appeler l’école, 10 € & plus')]); I(5, due=J(1), first=J(1), rep={'k': 'w', 'a': J(1)}); I(6, due=J(-2), first=J(-9))
        I(7, 'd', due=T, first=T, place='P01', src={'z': 'm1', 'ids': [1, 2]}, e=[]); I(8, 'n', place='P01'); I(9, due=T, first=T, tx={'s': '8.0.24,8.30.54', 't': 'lue par la tablette'}, tv=1); I(10, due=T, first=T, links=[{'src': {'z': 'm1', 'ids': [3]}, 'e': []}, {'e': [trait(9)]}]); I(12, place='P01', src={'z': 'P01', 'ids': [2]}, e=[]); I(13, due=T, first=T, src={'z': 'i1', 'ids': [1]}, e=[]); I(11, done=J(-40), due=J(-40), first=J(-41))
        P[f'{b}/m/m1'] = {'id': 'm1', 'd': T, 'h': '10:00', 'place': 'P01', 'e': [trait(1)]}; P[f'{b}/m/m2'] = {'id': 'm2', 'd': J(3), 'h': '', 'place': None, 'e': [texte('Point client')], 'ev': '78'}; P[f'{b}/m/m3'] = {'id': 'm3', 'd': J(-30), 'e': [trait(1)]}
        P[f'{b}/m/m4'] = {'id': 'm4', 'd': J(2), 'h': '', 'allDay': 1, 'month': 1, 'e': [trait(1), trait(2)]}
        long = [trait(i, i % 300) if i % 9 else {**trait(i, i % 300), 'w': 3} for i in range(1, 251)]
        for c in range(3): P[f'{b}/z/m1/{c}'] = long[c*100:c*100+100]
        P[f'{b}/z/i1/0'] = [trait(1), texte('note tapée', 2)]; P[f'{b}/z/P01/0'] = [trait(1), {'i': 2, 'p': [5, 900, 50, 905]}]; P[f'{b}/z/B01/0'] = [trait(1)]; P[f'{b}/z/rev{L}/0'] = [trait(1)]
        X = {'names': {'B01': {'t': 'À trier'}, 'B02': {'e': [trait(1)]}, 'B03': {'t': 'Du téléphone', 'o': 'a' * 32}, 'P01': {'e': [trait(1)], 'tx': {'s': '8.0.24', 't': 'Site'}, 'tv': 1}, 'P02': {'t': 'Fini', 'arch': J(-10)}, 'W' + L: {'e': [trait(1), trait(2, 30)]}, 'W2027-01-18': {'e': [trait(1)], 'tx': {'s': '8.0.24', 't': 'Séminaire'}, 'tv': 1}}, 'zt': {'m1': T, 'i1': T, 'P01': J(-2)}, 'ocr': {'x1': {'sig': '8.0.24,8.30.54', 't': 'acheter du pain', 'a': 'acheter du bain'}, 'zm1': {'sig': '8.1.25', 't': 'compte rendu'}},
            'ln': {'d|' + T: 2}, 'zp': {'m1': 3}, 'ord': {'d|' + T: [9, 1, 2]}, 'hab': {'h90': {'id': 'h90', 'e': [trait(1)], 'days': [1, 2, 3, 4, 5], 'from': J(-30), 'to': None, 'log': {J(-1): 1, T: 1}}, 'h91': {'id': 'h91', 'e': [texte('Lire')], 'days': [0, 6], 'from': J(-60), 'to': J(-5), 'log': {}, 'off': [[J(-50), J(-40)], [J(-20), None]]}}}
        for f, v in X.items(): P[f'{b}/x/{f}'] = v
    [carnet(b) for b in ('c1', 'c2', 'c3')]
    champs = re.findall(r"'(\w+)'", re.search(r'NOTEBOOK_FIELDS = \[(.*?)\]', open(__file__.rsplit('/', 1)[0] + '/../ui/src/state/schema.js').read())[1]); genre = {'items': '/i/', 'meets': '/m/', 'zones': '/z/'}
    manque = [f for f in champs if not any(genre.get(f, f'/x/{f}') in x for x in P)]; ok('l’essai couvre tous les champs d’un carnet', not manque, manque)
    ev('p=>Folio.save(JSON.stringify({put:p,del:Folio.load?JSON.parse(Folio.load()).map(r=>r[0]).filter(k=>!p.some(q=>q[0]==k)):[]}))', [[x, json.dumps(v)] for x, v in P.items()]); sh(f'am force-stop {PKG}'); ouvrir(ANCIENNE)
    VUE = ('today', 'view', 'back', 'tool'); net = lambda d: {x: ({a: b for a, b in v.items() if a not in VUE} if x == 'meta' else v) for x, v in d.items()}
    def ecart(a, b):
        a, b = net(a), net(b); return [(x, a.get(x), b.get(x)) if x != 'meta' else [(q, a[x].get(q), b[x].get(q)) for q in {**a[x], **b[x]} if a[x].get(q) != b[x].get(q)] for x in {**a, **b} if a.get(x) != b.get(x)]
    def exporter(dossier):
        avant = set(sh(f'ls /sdcard/Download/{dossier}').split()); ev("document.querySelector('.ft [data-a^=\"go|cfg\"]').click()"); time.sleep(.4); ev("document.querySelector('[data-a=nsave]').click()"); time.sleep(2)
        n = [x for x in sh(f'ls /sdcard/Download/{dossier}').split() if 'manuel' in x and x not in avant]; return n and n[0], dict(json.loads(sh(f'cat /sdcard/Download/{dossier}/{n[0]}'))['rec']) if n else {}
    ok('Folio 0.30 : ouvre ces données sans rien changer', not ecart(P, db()), ecart(P, db())[:4]); nom, A = exporter('Folio'); ok('exportées en entier par Folio', A and not ecart(db(), A), nom)
    A['meta'] = {**A['meta'], 'cap': 5}  # Minnis tells what it understands: the only thing it may change
    sh(f'am force-stop {PKG}'); sh(f'mkdir -p /sdcard/Download; mv /sdcard/Download/Folio/{nom} /sdcard/Download/test.json'); sh('am broadcast -a android.intent.action.MEDIA_SCANNER_SCAN_FILE -d file:///sdcard/Download/test.json')
    ouvrir(NEUVE); ok('Minnis s’installe à côté, vide', not [x for x in db() if '/i/' in x] and 'Minnis' in ev('Folio.status()')); ok('fichier choisi', choisir('test.json')); g = page(); ev = g.evaluate; time.sleep(2); shot('i1'); B = db(); ok('acceptée', not ev('Folio.onTrial()'))
    for t, f in (('tâches, décisions et notes', '/i/'), ('réunions', '/m/'), ('pages d’encre', '/z/'), ('projets et listes', '/x/names'), ('habitudes', '/x/hab'), ('écriture lue', '/x/ocr'), ('lignes, pages et ordre', ('/x/ln', '/x/zp', '/x/ord', '/x/zt')), ('réglages, carnets, notes à ranger', 'meta')):
        F = (f,) if isinstance(f, str) else f; q = lambda d: {x: v for x, v in d.items() if any(y in x for y in F)}; e = ecart(q(A), q(B)); ok(f'importé : {t} ({len(q(A))})', q(A) and not e, e[:3])
    ok('rien en plus, rien en moins', set(A) == set(B), set(A) ^ set(B)); err = []
    ev("window.addEventListener('error',e=>(window.ER??=[]).push(e.message)),0")
    for v in ('home|', 'day|' + T, 'week|' + L, 'wks|', 'cal|' + T, 'all|', 'notes|', 'meets|', 'meet|m1', 'item|1', 'proj|P01', 'bl|B01', 'rev|' + L, 'hab|', 'habit|h90', 'books|', 'inbox|', 'find|', 'cfg|'): ev("v=>{const b=document.createElement('button');b.dataset.a='go|'+v;document.body.append(b);b.click();b.remove()}", v); time.sleep(.12)
    ok('tous les écrans s’ouvrent', not ev('window.ER||null') and ev("!!document.querySelector('#dev .pg')"), ev('window.ER||null')); ok('et n’ont rien changé', not ecart(A, db()), ecart(A, db())[:3])
    nom2, C = exporter('Minnis'); ok('exportées de nouveau par Minnis : identiques', C and not ecart(A, C), ecart(A, C)[:3] if C else nom2); log = sh('logcat -d -s Folio:* AndroidRuntime:E'); bad = [l for l in log.splitlines() if ' E ' in l]; ok('journal sans erreur', not bad, bad[:5])
