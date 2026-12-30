# Agenda, lecture de l’écriture, doigt. 5e argument : police Hershey futural.jhf. Essai sur un émulateur (jamais sur la vraie tablette) : version de test, stylet simulé.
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

    import datetime
    # agenda
    U = 'content://com.android.calendar/'; Q = '?caller_is_syncadapter=true&account_name=essai&account_type=LOCAL'
    def ins(what, **k): sh(f"content insert --uri '{U}{what}{Q if what == 'calendars' else ''}' " + ' '.join(f"--bind '{a}:{'i' if isinstance(v, int) and v < 2**31 else 'l' if isinstance(v, int) else 's'}:{v}'" for a, v in k.items()))
    ids = lambda: [int(x) for x in re.findall(r'_id=(\d+)', sh(f"content query --uri '{U}calendars' --projection _id:account_name --where \"account_name='essai'\""))]
    import re
    for x in ids(): sh(f"content delete --uri '{U}calendars/{x}{Q}'")
    ins('calendars', account_name='essai', account_type='LOCAL', name='Travail', calendar_displayName='Travail', calendar_access_level=700, ownerAccount='essai', sync_events=1, visible=1, calendar_color=255, calendar_timezone='UTC'); cal = ids()[0]
    day0 = sh('date +%F'); ms = lambda n, H: int(sh(f'date -d "{(datetime.date.fromisoformat(day0)+datetime.timedelta(n)).isoformat()} {H}:00" +%s'))*1000
    d = lambda n: (datetime.date.fromisoformat(day0)+datetime.timedelta(n)).isoformat()
    ins('events', calendar_id=cal, title='Point client', dtstart=ms(1, '10:30'), dtend=ms(1, '11:30'), eventTimezone='UTC')
    ins('events', calendar_id=cal, title='<img src=x onerror=window.pirate=1>', dtstart=ms(2, '09:00'), dtend=ms(2, '10:00'), eventTimezone='UTC')
    ins('events', calendar_id=cal, title='Rituel', dtstart=ms(3, '08:15'), duration='P1800S', rrule='FREQ=DAILY;COUNT=3', eventTimezone='UTC')
    ins('events', calendar_id=cal, title='Dans deux mois', dtstart=ms(60, '08:00'), dtend=ms(60, '09:00'), eventTimezone='UTC')
    meets = lambda: sorted([v for x, v in db().items() if '/m/' in x], key=lambda m: m['d'])
    click = lambda s: (ev(f"document.querySelector('{s}').click()"), time.sleep(.6))
    go('cfg'); click('[data-a=ag]'); time.sleep(1); u = (sh('uiautomator dump /sdcard/u.xml'), sh('cat /sdcard/u.xml'))[1]; shot('c1')
    q = re.search(r'resource-id="com.android.permissioncontroller:id/permission_allow_button"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', u); ok('Android demande l’autorisation', q)
    if q: a = list(map(int, q.groups())); sh(f'input tap {(a[0]+a[2])//2} {(a[1]+a[3])//2}'); time.sleep(1.5)
    shot('c2'); click(f'[data-a="agset|{cal}|c1"]'); l = meets(); ok('5 rendez-vous sur 30 jours', [(m['d'], m['h']) for m in l] == [(d(1), '10:30'), (d(2), '09:00'), (d(3), '08:15'), (d(4), '08:15'), (d(5), '08:15')], l)
    click('[data-a=popx]'); ev(f"(()=>{{const b=document.createElement('button');b.dataset.a='go|week|'+{json.dumps((datetime.date.fromisoformat(d(2))-datetime.timedelta(datetime.date.fromisoformat(d(2)).weekday())).isoformat())};document.body.append(b);b.click();b.remove()}})()"); time.sleep(.8); shot('c3'); ok('titre piégé : simple texte', not ev('!!window.pirate') and '<img' in ev("document.querySelector('.col').textContent"))
    sh(f"content update --uri '{U}events' --bind 'dtstart:l:{ms(1, '14:00')}' --bind 'dtend:l:{ms(1, '15:00')}' --where \"title='Point client'\""); sh(f"content delete --uri '{U}events' --where \"title='Rituel'\"")
    sh('input keyevent HOME'); time.sleep(1); sh(f'am start -n {PKG}/app.folio.carnet.MainActivity'); time.sleep(2); l = meets(); ok('changé et supprimé dans l’agenda : suivi au retour', [(m['d'], m['h']) for m in l] == [(d(1), '14:00'), (d(2), '09:00')], l)
    m = l[1]; ev(f"(()=>{{const b=document.createElement('button');b.dataset.a='rm|m|c1|{m['id']}';document.body.append(b);b.click();b.remove()}})()"); sh('input keyevent HOME'); time.sleep(1); sh(f'am start -n {PKG}/app.folio.carnet.MainActivity'); time.sleep(2); ok('supprimé dans Folio : ne revient pas', len(meets()) == 1, meets())
    # doigt
    go('day'); x, y, w, h = rect('h2'); before = ev("document.querySelector('h2').innerText"); sh(f'input swipe 1300 {y+h/2:.0f} 500 {y+h/2:.0f} 200'); time.sleep(1); a = ev("document.querySelector('h2').innerText"); sh(f'input swipe 500 {y+h/2:.0f} 1300 {y+h/2:.0f} 200'); time.sleep(1); ok('glisser : lendemain puis retour', a != before and ev("document.querySelector('h2').innerText") == before, (before, a))
    # écriture : lettres Hershey en tracés, comme au stylet
    F = {}
    for i, r in enumerate(open(sys.argv[5]).read().split('\n')):
        if len(r) > 8: F[chr(32+i)] = (ord(r[8])-82, ord(r[9])-82, [[(ord(p[j])-82, ord(p[j+1])-82) for j in range(0, len(p)-1, 2)] for p in r[10:].split(' R')])
    def write(t, x, y, s=.55):
        out = []
        for c in t:
            L, R, S = F[c]
            for p in S:
                if p: out.append({'i': 0, 'p': [round(v, 1) for a, b in p for v in (x+(a-L)*s, y+b*s)]})
            x += (R-L)*s
        return out
    n = 5000
    def num(l):
        global n
        for e in l: n += 1; e['i'] = n
        return l
    note = [write('appeler le notaire', 20, 30), write('budget chauffage', 20, 52), write('merci Camille', 20, 74)]
    put = [['c1/i/50', json.dumps({'id': 50, 'k': 't', 'due': day0, 'first': day0, 'place': None, 'e': num(write('envoyer le devis', 0, 12))})], ['c1/z/B01/0', json.dumps(num([e for l in zip(*[iter(note)]*3) for r in l for e in r]))]]
    ev('p=>Folio.save(JSON.stringify({put:p,del:[]}))', put); relance(); go('find'); time.sleep(1.5); shot('c4')
    ok('proposer le téléchargement', ev("!!document.querySelector('[data-a=rdget]')")); click('[data-a=rdget]')
    ocr = lambda: db().get('c1/x/ocr') or {}; t0 = time.time()
    while time.time()-t0 < 75 and len(ocr()) < 2: time.sleep(1)
    print('   modèle + lecture :', round(time.time()-t0), 's', {a: b['t'] for a, b in ocr().items()})
    def find(w): ev("w=>{const q=document.getElementById('q');q.value=w;q.dispatchEvent(new Event('input',{bubbles:true}))}", w); return ev("document.querySelectorAll('#hits .hit').length")
    ok('chercher retrouve chaque mot', [find(w) for w in ('devis', 'notaire', 'chauffage', 'camille', 'girafe')] == [1, 1, 1, 1, 0], [find(w) for w in ('devis', 'notaire', 'chauffage', 'camille', 'girafe')]); find('notaire'); time.sleep(.5); shot('c5')
    x, y, w, h = rect('#q'); sh(f'input tap {x+w/2:.0f} {y+h/2:.0f}'); time.sleep(1.5); ok('le clavier ne déforme pas la page', rect('#q') == [x, y, w, h]); shot('c6')
    # sauvegarde piégée
    P = '"><img src=x onerror=window.pirate=1>'
    me = db()['meta']; me['books'] = [{**me['books'][0], 'n': {'t': P, 'x': 0}}, {**me['books'][1], 'n': {'t': P, 'x': 0, 's': 1}}]
    ev('p=>Folio.save(JSON.stringify({put:p,del:[]}))', [['meta', json.dumps(me)], ['c1/m/m900', json.dumps({'id': 'm900', 'd': day0, 'h': P, 'place': P, 'e': [{'t': 'R&D ' + P, 'x': 0, 'y': 15, 's': 17}]})], ['c1/x/names', json.dumps({'B01': {'t': P, 'x': 0}, 'P01': {'t': P, 'x': 0, 'y': 0, 's': 9}, 'P02': {'t': P}, 'P0' + P: {'t': 'x'}})], ['c1/i/60', json.dumps({'id': 60, 'k': 't' , 'due': day0, 'first': day0, 'place': 'P01', 'rep': {'k': 'w', 'a': day0}, 'e': [{'i': P, 'p': [P, 1, 5, 5]}]})]]); relance()
    V = [('home', ''), ('day', day0), ('list', day0), ('week', day0), ('cal', day0), ('all', ''), ('notes', ''), ('books', ''), ('bl', 'B01'), ('proj', 'P01'), ('meet', 'm900'), ('item', '60'), ('find', ''), ('cfg', '')]
    for v in V: ev("v=>{const b=document.createElement('button');b.dataset.a='go|'+v.join('|');document.body.append(b);b.click();b.remove()}", v); time.sleep(.25)
    ok('sauvegarde piégée : rien ne s’exécute', not ev('!!window.pirate') and not ev("!!document.querySelector('#dev img')")); ok('le & d’un titre reste', 'R&D' in db()['c1/m/m900']['e'][0]['t'])
    ok('la page n’a pas le réseau', ev("new Promise(k=>{const i=new Image();i.onload=()=>k(1);i.onerror=()=>k(0);i.src='https://www.google.com/favicon.ico'}).then(v=>window.net=v),0") == 0 and (time.sleep(2), ev('window.net'))[1] == 0)
    sh('svc wifi disable; svc data disable'); relance(); ev('p=>Folio.save(JSON.stringify({put:p,del:[]}))', [['c1/i/51', json.dumps({'id': 51, 'k': 't', 'due': day0, 'first': day0, 'place': None, 'e': num(write('reserver le train', 0, 12))})]]); relance(); go('find'); time.sleep(4); ok('hors connexion', find('train') == 1, ocr()); sh('svc wifi enable; svc data enable')
    e = [l for l in sh('logcat -d -s Folio').split('\n') if 'erreur' in l.lower() or 'exception' in l.lower()]; ok('aucune erreur', not e, e[:6])
