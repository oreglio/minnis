# Serveur : droits, envoi en plusieurs fois, coupures, effacement. Rien de lisible sur le disque.
import sys, secrets, glob, threading; from coffre import *
from echecs import note
import http.client, urllib.parse
def brut(p):  # le chemin tel quel, sans que le client le simplifie
    c = http.client.HTTPConnection(urllib.parse.urlparse(s.url).netloc, timeout=5); c.request('GET', p); return c.getresponse().status
ok = lambda n, v, d='': note(n, v) or print('OK ' if v else 'ECHEC', n, '' if v else d)
s = Serveur(sys.argv[1]); a = Tablette(s.url)
try:
    ok('code refusé', a.open('faux')[0] == 403); ok('coffre absent', a.pull()[0] == 404); ok('créé', a.open()[0] == 200 and a.open()[0] == 200)
    b = Tablette(s.url, a.m); ok('coffre d’un autre intouchable', b.open()[0] == 409)
    ok('envoi', a.push([['meta', {'x': 'motsecret'}], ['c1/i/1', {'t': 'motsecret'}]])[0] == 200 and a.seq == 1)
    ok('mauvaise lecture', a.pull(r='0' * 32)[1] == {'gone': True}); ok('le code de lecture n’écrit pas', a.push([['z', 1]], w=a.r)[0] == 404); ok('sans clé', a.req('GET', '/api/pull/' + a.sid)[0] == 404)
    r = a.pull()[1]; ok('lu en entier', len(r['items']) == 2 and r['reset'] and not r['more']); q = f"e={r['e']}&since={r['cur']}"; ok('rien de neuf', a.pull(q)[1]['items'] == [])
    t = secrets.token_hex(16); a.push([['c1/i/2', 2]], tx=t, last=False); ok('moitié d’envoi invisible', a.pull(q)[1]['items'] == [] and a.seq == 1)
    s.stop(); s.start(); ok('serveur relancé', a.pull(q)[0] == 200)
    ok('suite d’un autre envoi refusée', a.push([['c1/i/3', 3]], first=False)[0] == 409); ok('fin de l’envoi', a.push([['c1/i/3', 3]], ['c1/i/1'], tx=t, first=False)[0] == 200 and a.seq == 2)
    n = a.pull(q)[1]; ok('nouveautés et suppression ensemble', sorted(x[1] is None for x in n['items']) == [False, False, True] and not n['reset']); z = a.seq; ok('même envoi deux fois : une seule', a.push([['c1/i/3', 3]], tx=t)[1]['seq'] == z)
    a.seq = 1; r = a.push([['c1/i/4', 4]]); ok('tablette en décalage : refus', r[0] == 409 and r[1]['seq'] == 2); ok('envoi complet', a.push([['meta', 1]], full=True)[0] == 200); r = a.pull(f"e={n['e']}&since={n['cur']}")[1]; ok('l’appareil repart de zéro', r['reset'] and len(r['items']) == 1)
    at = r['at']; time.sleep(.01); a.push(); r2 = a.pull(f"e={r['e']}&since={r['cur']}")[1]; ok('simple signe de vie', r2['at'] > at and r2['items'] == [] and a.seq == 3)
    a.push([[f'c1/z/{i}', secrets.token_hex(90000)] for i in range(40)]); L = []; q = ''; p = 0
    while 1:
        r = a.pull(q)[1]; L += r['items']; q = f"e={r['e']}&since={r['cur']}"; p += 1
        if not r['more']: break
    ok('gros carnet en plusieurs pages', len({x[0] for x in L}) == 41 == len(L) and p > 1, (len(L), p))
    ok('demandes tordues', [a.req('POST', '/api/push/' + a.sid, j, Authorization='Bearer ' + a.w)[0] for j in ([], {'tx': 1}, {'tx': 'a' * 32, 'full': True, 'put': [['x', 'y']]}, {'tx': 'a' * 32, 'full': True, 'put': [[a.id('q'), '***']]}, {'tx': 'a' * 32, 'full': True, 'put': 5})] == [400] * 5)
    ok('chemins', urllib.request.urlopen(s.url + '/').status == 200 and brut('/../server.py') == 404 and brut('/%2e%2e/server.py') == 404)
    o1, o2 = {'id': '1' * 32, 'a': 'chk'}, {'id': '2' * 32, 'a': 'chk'}
    ok('demande refusée tant que la tablette ne sait pas lire', a.ask(o1)[0] == 404 and a.pull()[1]['w'] is False); a.push(p=a.door()); ok('ouverte par la tablette', a.pull()[1]['w'] is True)
    ok('lire ne suffit pas pour déposer, ni déposer pour lire ou écrire', [a.ask(o1, p=a.r)[0], a.pull(r=a.p)[0], a.push(w=a.p)[0], a.req('GET', '/api/op/' + a.sid, Authorization='Bearer ' + a.p)[0], a.req('DELETE', '/api/s/' + a.sid, Authorization='Bearer ' + a.p)[0]] == [404] * 5)
    ok('déposées, dans l’ordre, sans doublon', [a.ask(o1)[0], a.ask(o2)[0], a.ask(o1)[0]] == [200] * 3 and a.ops() == [o1, o2]); a.push([['c1/i/5', 5]], ack=['1' * 32], last=False, tx='c' * 32); ok('gardées tant que l’envoi n’est pas fini', len(a.ops()) == 2); a.push([['c1/i/6', 6]], ack=['1' * 32], first=False, tx='c' * 32); ok('retirée avec le résultat', a.ops() == [o2] and a.pull()[1]['w'])
    ok('demandes tordues ou trop grosses', [a.ask(o1, v=v)[0] for v in ('***', 'YQ==', base64.b64encode(b'x' * 4097).decode(), 5, 'x' * 9000)] == [400, 400, 400, 400, 413]); n = [a.ask({'id': secrets.token_hex(16)})[0] for _ in range(505)]; ok('500 en attente au plus', n.count(200) == 499 and n[-1] == 507); a.push(ack=[o['id'] for o in []]); [a.push(ack=[o['id'] for o in a.ops()]) for _ in range(3)]; ok('file vidée', a.ops() == [])
    def raw(b):
        k = socket.create_connection(('127.0.0.1', s.port), 5); k.sendall(b); k.settimeout(3); o = b''
        try:
            while 1:
                x = k.recv(65536)
                if not x: break
                o += x
        except OSError: pass
        k.close(); return o
    G = b'GET /api/ok HTTP/1.1\r\nHost: x\r\n\r\n'; h = lambda m, x: f'{m} /api/ok HTTP/1.1\r\nHost: x\r\n{x}\r\n\r\n'.encode() + G
    for m, x in (('GET', 'Content-Length: 39'), ('HEAD', 'Content-Length: 39'), ('DELETE', 'Content-Length: 39'), ('POST', 'Transfer-Encoding: chunked'), ('POST', 'Content-Length: 0\r\nContent-Length: 39'), ('POST', 'Content-Length: +39')):
        o = raw(h(m, x)); ok(f'requête ambiguë {m} {x!r} : un seul refus', o.count(b'HTTP/1.1 ') == 1 and b' 400 ' in o, o[:200])
    big = {'put': [], 'x': 'a' * 7000000}; ok('sans clé : gros contenu refusé proprement', a.push(w='0' * 32, x=big['x'])[0] == 404 and a.req('POST', '/api/open', big, X_Code='faux')[0] == 403); ok('ouverture : quelques Ko au plus', a.req('POST', '/api/open', big, X_Code='essai')[0] == 413)
    o = raw(f'POST /api/push/{a.sid} HTTP/1.1\r\nHost: x\r\nContent-Length: 5\r\n\r\nabcde'.encode() + G); ok('refus puis requête suivante bien lue', o.count(b'HTTP/1.1 ') == 2 and b' 404 ' in o and b'{"ok":true}' in o, o[:300])
    V = [Tablette(s.url) for _ in range(4)]; [v.open() for v in V]; K = []
    for v in V: k = socket.create_connection(('127.0.0.1', s.port), 5); k.sendall(f'POST /api/push/{v.sid} HTTP/1.1\r\nHost: x\r\nAuthorization: Bearer {v.w}\r\nContent-Length: 5000\r\n\r\n{{'.encode()); K.append(k)
    time.sleep(.3); d = time.time(); ok('quatre envois bloqués ne gênent pas les autres', a.push([['c1/i/9', 9]])[0] == 200 and time.time() - d < 1); ok('un seul envoi à la fois par coffre', V[0].push([['x', 1]])[0] == 503)
    for _ in range(9): time.sleep(.6); [k.send(b' ') for k in K[:1]] if _ < 7 else 0
    ok('envoi au compte-gouttes coupé, coffre libéré', V[0].push([['x', 1]])[0] == 200); [k.close() for k in K]; time.sleep(.3); ok('connexion perdue : coffre libéré', V[1].push([['x', 1]])[0] == 200)
    def hard(b): q = urllib.request.Request(f'{s.url}/api/push/{a.sid}', method='POST', data=b, headers={'Authorization': 'Bearer ' + a.w}); return urllib.request.urlopen(q).status
    def code_(b):
        try: return hard(b)
        except urllib.error.HTTPError as e: return e.code
        except OSError: return 'coupé'
    ok('contenu qui gonfle une fois décodé : refusé', [code_(b'{"put":[' + x * (7900000 // len(x)) + b'0]}') for x in (b'[],', b'{},', b'1,')] == [413] * 3 and code_(b'x' * (8 << 20) + b'x') in (413, 'coupé'))
    ok('types tordus refusés', [a.req('POST', '/api/push/' + a.sid, {'tx': 'b' * 32, 'full': True, 'first': True, 'last': True, k: v}, Authorization='Bearer ' + a.w)[0] for k, v in (('del', 'a' * 7000000), ('put', 'a' * 7000000), ('del', {'a': 1}), ('del', [1]), ('put', ['ab']), ('put', [[a.id('q'), 5]]), ('put', [[a.id('q'), 'é']]), ('del', ['0' * 32] * 60001))] == [400] * 8)
    ok('grand envoi normal accepté', a.push([[f'c1/i/{i}', i] for i in range(8000)], [f'c1/q/{i}' for i in range(20000)])[0] == 200); print('mémoire du serveur, Mo :', int(subprocess.run(['ps', '-o', 'rss=', '-p', str(s.p.pid)], capture_output=True, text=True).stdout) >> 10); a.push([['meta', 1]], full=True)
    R = []; [x.start() or x for x in [threading.Thread(target=lambda: R.append(a.pull()[0])) for _ in range(20)]]; time.sleep(2); ok('vingt lectures ensemble', R == [200] * 20, R)
    disk = b''.join(open(f, 'rb').read() for f in glob.glob(s.dir + '/*')); ok('rien de lisible sur le serveur', b'motsecret' not in disk and a.code.encode() not in disk and a.r.encode() not in disk and a.w.encode() not in disk and a.k not in disk)
    # Attente : réponse dès qu'il y a du neuf
    z = Tablette(s.url); z.open(); z.push([['meta', {}]], p=z.door()); w = lambda q, k=None: z.req('GET', f'/api/wait/{z.sid}?{q}', Authorization='Bearer ' + (k or z.r)); at = z.pull()[1]['at']
    def during(q, k, f):
        o = []; h = threading.Thread(target=lambda: o.append((w(q, k), time.time()))); h.start(); time.sleep(.5); early = bool(o); d = time.time(); f(); h.join(); return early, o[0][0], o[0][1] - d
    d = time.time(); r = w(f'at={at}'); d = time.time() - d; ok('rien de neuf : attend puis répond', r == (200, {'at': at}) and 2.5 < d < 4, (r, d)); ok('déjà en retard : tout de suite', w('at=0') == (200, {'at': at}))
    e, r, d = during(f'at={at}', None, lambda: z.push([['x', 1]])); ok(f'envoi signalé en {d:.2f} s', not e and r[0] == 200 and r[1]['at'] > at and d < .5, (e, r, d))
    e, r, d = during('op=0', z.w, lambda: z.ask({'id': secrets.token_hex(16), 'a': 'chk'})); ok(f'demande signalée en {d:.2f} s', not e and r[0] == 200 and r[1]['op'] > 0 and d < .5, (e, r, d)); ok('même demande : pas deux fois', during(f"op={r[1]['op']}", z.w, lambda: 0)[2] > 2)
    ok('attente : la bonne clé seulement', [w('at=0', z.w)[0], w('op=0', z.r)[0], w('op=0', '0' * 32)[0], w('at=x')[0], w('at=')[0], w('')[0]] == [404, 404, 404, 400, 400, 400])
    at = z.pull()[1]['at']; K = []
    for _ in range(8): k = socket.create_connection(('127.0.0.1', s.port), 5); k.sendall(f'GET /api/wait/{z.sid}?at={at} HTTP/1.1\r\nHost: x\r\nAuthorization: Bearer {z.r}\r\n\r\n'.encode()); K.append(k)
    time.sleep(.3); ok('huit attentes au plus par coffre, les autres coffres servis', w(f'at={at}')[0] == 503 and a.pull()[0] == 200); [k.close() for k in K]; time.sleep(2.4); ok('appareil parti : place rendue', w('at=0')[0] == 200)
    e, r, d = during(f'at={at}', None, lambda: z.req('DELETE', '/api/s/' + z.sid, Authorization='Bearer ' + z.w)); ok('coffre effacé pendant l’attente', r[0] == 404 and d < 1, (r, d))
    ok('effacer demande la clé d’écriture', a.req('DELETE', '/api/s/' + a.sid, Authorization='Bearer ' + a.r)[0] == 404); a.req('DELETE', '/api/s/' + a.sid, Authorization='Bearer ' + a.w); ok('tout effacé', a.pull()[0] == 404 and sum(os.path.getsize(f) for f in glob.glob(s.dir + '/*')) < 6e6)
finally: s.stop()
