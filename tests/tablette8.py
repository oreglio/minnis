# Updates from GitHub, for an app without a sync server: a local answer in GitHub's format. On an emulator only.
# tests/tablette8.py <adb> emulator-5554 <out> <0.44 apk> <0.45 apk> <0.45 apk signed by someone else>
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
    import hashlib, os, threading; from http.server import BaseHTTPRequestHandler, HTTPServer
    seen = []; now = {}
    class H(BaseHTTPRequestHandler):
        def do_GET(s):
            seen.append((s.path, dict(s.headers)))
            b = open(now['apk'], 'rb').read() if s.path == '/file' else json.dumps(now['json']).encode()
            if s.path == '/apk': s.send_response(302); s.send_header('Location', '/file'); s.end_headers(); return
            s.send_response(now.get('status', 200)); s.send_header('Content-Length', str(len(b))); s.end_headers(); s.wfile.write(b)
        def log_message(s, *a): pass
    srv = HTTPServer(('127.0.0.1', 8979), H); threading.Thread(target=srv.serve_forever, daemon=True).start()
    def offer(apk, tag='v0.45', sha=None, status=200):
        d = open(apk, 'rb').read(); now.clear(); now.update(apk=apk, status=status, json={'tag_name': tag, 'body': '**New**\n\n- First change\n- Second\n', 'assets': [{'name': 'minnis.apk', 'size': len(d), 'digest': 'sha256:' + (sha or hashlib.sha256(d).hexdigest()), 'browser_download_url': 'http://10.0.2.2:8979/apk'}]})
    st = lambda: json.loads(ev('Folio.maj()'))
    def until(*w, n=40):
        for _ in range(n):
            if st()['st'] in w: break
            time.sleep(.5)
        return st()
    version = lambda: sh(f'dumpsys package {PKG} | grep versionName').split('=')[-1].strip()
    MINE, NEXT, OTHER = sys.argv[4:7]
    ok('public app: updates from GitHub', st()['src'] == 'github' and st()['on'] and not st()['auto'], st()); time.sleep(4); ok('nothing asked by itself', not seen, seen)
    ev("()=>{const b=document.createElement('button');b.dataset.a='cfg|pw|1.8';document.body.append(b);b.click();b.remove()}"); time.sleep(1)
    offer(MINE, 'v0.44'); ev("Folio.majDo('check')"); ok('same version: up to date', until('none')['st'] == 'none' and 'name' not in st(), st()); h = {k.lower(): v for k, v in seen[0][1].items()}
    ok('the question says nothing about the person', set(h) <= {'user-agent', 'accept', 'accept-encoding', 'host', 'connection'} and h['user-agent'] == 'Minnis' and '?' not in seen[0][0], h)
    offer(MINE, status=403); ev("Folio.majDo('check')"); ok('refusal said', '403' in until('err')['err'], st())
    sh(f'appops set {PKG} REQUEST_INSTALL_PACKAGES allow')
    offer(NEXT, sha='0' * 64); ev("Folio.majDo('check')"); r = until('new'); ok('new version, with its changes', r['name'] == '0.45' and r['notes'] == ['First change', 'Second'], r)
    ev("Folio.majDo('go')"); ok('damaged file refused', 'abîmé' in until('err')['err'], st())
    offer(OTHER); ev("Folio.majDo('check')"); until('new'); ev("Folio.majDo('go')"); ok('signed by someone else: refused', 'signé' in until('err')['err'], st()); ok('still the old version', version() == '0.44', version())
    offer(MINE, 'v0.46'); ev("Folio.majDo('check')"); until('new'); ev("Folio.majDo('go')"); ok('announced 0.46, contains 0.44: refused', 'bonne version' in until('err')['err'], st())
    seen.clear(); ev("Folio.majDo('daily')"); sh(f'am force-stop {PKG}'); start(); g = page(); ev = g.evaluate; time.sleep(3); ok('once a day: not twice the same day', st()['auto'] and not seen, seen)
    sh(f"am force-stop {PKG}; sed -i '/name=.at./d' /data/data/{PKG}/shared_prefs/maj.xml"); offer(NEXT); start(); g = page(); ev = g.evaluate; ok('once a day: asked by itself', until('new').get('name') == '0.45' and len(seen) == 1, (st(), seen)); shot('github-new')
    ev("Folio.majDo('go')"); time.sleep(3); shot('github-android')
    for _ in range(30):
        if version() == '0.45': break
        sh('uiautomator dump /sdcard/u.xml >/dev/null 2>&1'); import re
        m = re.search(r'text="(?:Update|Install|Mettre à jour|Installer)"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', sh('cat /sdcard/u.xml'))
        if m: a, b, c, d = map(int, m.groups()); sh(f'input tap {(a+c)//2} {(b+d)//2}')
        time.sleep(1)
    ok('installed', version() == '0.45', version()); start(); g = page(); ev = g.evaluate; ok('and the data stays', any(k == 'meta' and v['pw'] == 1.8 for k, v in json.loads(ev('Folio.load()'))), ev('Folio.load()')[:200])
    # Handwriting: the model follows the language, and French stays while the other is missing
    try: urllib.request.urlopen('https://dl.google.com', timeout=5)
    except Exception as e: print('no network, reading not tried', e) if not hasattr(e, 'code') else None
    def reads(tag, get):
        ev(f"Folio.readIn('{tag}',{'true' if get else 'false'})")
        for _ in range(120):
            time.sleep(1)
            if ev('Folio.reader()') != 'loading': break
        return ev('Folio.readerLang()'), ev('Folio.reader()')
    ok('no model yet: follows at once', reads('cs-CZ', False) == ('cs-CZ', 'missing'), (ev('Folio.readerLang()'), ev('Folio.reader()')))
    r = reads('de-DE', True); ok('German downloaded', r == ('de-DE', 'ready'), r); r = reads('cs-CZ', False); ok('Czech missing: German keeps reading', r == ('de-DE', 'ready'), r); r = reads('cs-CZ', True); ok('Czech downloaded when asked', r == ('cs-CZ', 'ready'), r)
    srv.shutdown()
