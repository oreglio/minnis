# Mises à jour : qui peut les prendre, ce que le serveur donne
import sys, json, hashlib, tempfile, os; from coffre import *
from echecs import note
ok = lambda n, v, d='': note(n, v) or print('OK ' if v else 'ECHEC', n, '' if v else str(d)[:400], flush=True); d = tempfile.mkdtemp(); os.environ['FOLIO_MAJ'] = d; s = Serveur(sys.argv[1]); t = Tablette(s.url); t.open(); z = Tablette(s.url); z.open()
def get(p, k=None, m='GET'):
    q = urllib.request.Request(s.url + p, method=m, headers={'Authorization': 'Bearer ' + k} if k else {})
    try: r = urllib.request.urlopen(q, timeout=20)
    except urllib.error.HTTPError as e: r = e
    return r.status, r.read(), r.headers
try:
    a, f = f'/api/maj/{t.sid}', f'/api/maj/{t.sid}/apk'; ok('rien à proposer', get(a, t.w)[:2] == (200, b'{"code":0}') and get(f, t.w)[0] == 404)
    b = secrets.token_bytes(3 << 20); open(d + '/folio-99.apk', 'wb').write(b); json.dump({'code': 99, 'name': '9.9', 'notes': ['Été'], 'size': len(b), 'sha': hashlib.sha256(b).hexdigest(), 'prive': 1}, open(d + '/maj.json', 'w'))
    j = json.loads(get(a, t.w)[1]); ok('annonce, sans rien de plus', j['code'] == 99 and j['notes'] == ['Été'] and 'prive' not in j, j); r = get(f, t.w); ok('fichier entier', r[0] == 200 and r[1] == b and r[2]['Content-Length'] == str(len(b)))
    # Deux applications, deux canaux : l'ancienne ne se voit jamais proposer la nouvelle
    m, mf = f'/api/minnis/{t.sid}', f'/api/minnis/{t.sid}/apk'; ok('Minnis : rien, quand seule Folio a une version', get(m, t.w)[:2] == (200, b'{"code":0}') and get(mf, t.w)[0] == 404)
    c = secrets.token_bytes(1 << 20); os.mkdir(d + '/minnis'); open(d + '/minnis/minnis-7.apk', 'wb').write(c); json.dump({'code': 7, 'name': '1', 'notes': [], 'size': len(c), 'sha': hashlib.sha256(c).hexdigest()}, open(d + '/minnis/maj.json', 'w'))
    ok('chaque application reçoit la sienne', json.loads(get(m, t.w)[1])['code'] == 7 and get(mf, t.w)[1] == c and json.loads(get(a, t.w)[1])['code'] == 99 and get(f, t.w)[1] == b); ok('canal Minnis fermé aux autres', all(get(p, k)[0] == 404 for k in (None, t.r, t.p, z.w) for p in (m, mf)))
    bad = {'sans clé': None, 'lecture': t.r, 'dépôt': t.p, 'clé d’un autre coffre': z.w, 'vide': ''}; ok('refusé aux autres', all(get(p, k)[0] == 404 and b not in get(p, k)[1] for k in bad.values() for p in (a, f)))
    ok('pas d’accès direct', all(get(p, t.w)[0] == 404 for p in ('/maj/folio-99.apk', '/maj.json', '/folio-99.apk', '/api/maj', f'/api/maj/{t.sid}/..%2fmaj.json', f'/api/maj/{t.sid}/apk/x', '/api/maj/../maj/folio-99.apk')))
    open(d + '/maj.json', 'w').write('{'); ok('annonce abîmée : pas de plantage', get(a, t.w)[0] == 500 and get('/api/ok')[0] == 200); json.dump({**j, 'code': 98}, open(d + '/maj.json', 'w')); ok('fichier absent', get(f, t.w)[0] == 503)
finally: s.stop()
