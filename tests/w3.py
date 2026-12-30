# Le code d'envoi de la tablette (Kotlin) vers le vrai serveur, relu par le vrai navigateur
import sys, subprocess; from coffre import *; from playwright.sync_api import sync_playwright as P
from echecs import note
ok = lambda n, v, d='': note(n, v) or print('OK ' if v else 'ECHEC', n, '' if v else str(d)[:900])
s = Serveur(sys.argv[1])
try:
  with P() as p:
    b = p.chromium.launch(channel='chrome'); g = b.new_page(); g.goto(sys.argv[2]); g.wait_for_timeout(500); S = g.evaluate("()=>JSON.parse(localStorage.getItem('folio-maquette-1'))")
    S['zones']['P01'] = [{'i': 900 + j, 'p': [round(j * .37 + q * 1.13, 1) for q in range(260)]} for j in range(2500)]; f = s.dir + '/rec.json'; R = rec(S); json.dump(R, open(f, 'w'))
    r = subprocess.run([ROOT + '/gradlew', '-p', ROOT, 'testDebugUnitTest', '--rerun', '-q'], env={**os.environ, 'FOLIO_ESSAI': s.url, 'FOLIO_REC': f}, capture_output=True, text=True); ok(f'envoi Kotlin, {os.path.getsize(f) >> 20} Mo', r.returncode == 0, r.stdout + r.stderr)
    t = Tablette(s.url, bytes(range(1, 17))); g = b.new_page(); g.goto(s.url + '/#' + t.code); g.wait_for_selector('.pg', timeout=20000)
    x = g.evaluate("()=>{const S=FolioRO.app.state;return JSON.parse(JSON.stringify({i:S.items,m:S.meets,z:S.zones,n:S.names,h:S.shelf}))}"); key = lambda l: sorted(l, key=lambda i: str(i['id']))
    ok('relu à l’identique, trait par trait', key(x['i']) == key([i for i in S['items'] if i['id'] != 2]) and key(x['m']) == key(S['meets']) and x['z'] == S['zones'] and x['n'] == S['names'] and key(x['h']['c2']['items']) == key(S['shelf']['c2']['items']))
finally: s.stop()
