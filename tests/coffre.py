# Outils d'essai de la synchro : serveur local et tablette simulée (deuxième écriture du chiffrement, indépendante de l'app)
import base64, hashlib, hmac, json, os, secrets, socket, subprocess, sys, tempfile, time, urllib.request, urllib.error, zlib
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
AZ = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'; ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def code(b): n = int.from_bytes(b, 'big') << 2; return ''.join(AZ[n >> 5 * i & 31] for i in range(25, -1, -1))
class Serveur:
    def __init__(s, site):
        k = socket.socket(); k.bind(('127.0.0.1', 0)); s.port = k.getsockname()[1]; k.close(); s.dir = tempfile.mkdtemp(); s.url = f'http://localhost:{s.port}'
        s.env = {**os.environ, 'HOST': '127.0.0.1', 'PORT': str(s.port), 'FOLIO_DATA': s.dir, 'FOLIO_SLOW': '4', 'FOLIO_WAIT': os.environ.get('FOLIO_WAIT', '3'), 'FOLIO_SITE': site, 'FOLIO_CODE_HASH': hashlib.sha256(b'essai').hexdigest()}; s.start()
    def start(s):
        s.p = subprocess.Popen([sys.executable, '-I', ROOT + '/web/server.py'], env=s.env)
        for _ in range(60):
            try: urllib.request.urlopen(s.url + '/api/ok'); return
            except OSError: time.sleep(.1)
        raise SystemExit('serveur absent')
    def stop(s): s.p.terminate(); s.p.wait()
class Tablette:
    def __init__(s, url, master=None):
        s.url = url; s.m = master or secrets.token_bytes(16); s.code = code(s.m); d = lambda l: hmac.new(s.m, b'folio/1/' + l, 'sha256').digest()
        s.p = d(b'post').hex()[:32]; s.k, s.i, s.sid, s.r, s.w, s.seq = d(b'key'), d(b'id'), d(b'space').hex()[:32], d(b'read').hex()[:32], secrets.token_hex(16), 0
    def req(s, m, p, j=None, **h):
        q = urllib.request.Request(s.url + p, method=m, data=None if j is None else json.dumps(j).encode(), headers={k.replace('_', '-'): v for k, v in h.items()})
        try: r = urllib.request.urlopen(q, timeout=20)
        except urllib.error.HTTPError as e: r = e
        b = r.read(); return r.status, json.loads(b or b'{}')
    def open(s, c='essai'): h = lambda x: hashlib.sha256(x.encode()).hexdigest(); return s.req('POST', '/api/open', {'sid': s.sid, 'r': h(s.r), 'w': h(s.w)}, X_Code=c)
    def id(s, k): return hmac.new(s.i, k.encode(), 'sha256').hexdigest()[:32]
    def seal(s, k, v): iv = secrets.token_bytes(12); return [s.id(k), base64.b64encode(iv + AESGCM(s.k).encrypt(iv, zlib.compress(json.dumps([k, v]).encode()), s.id(k).encode())).decode()]
    def push(s, put=(), rm=(), tx=None, w=None, **o):
        r = s.req('POST', '/api/push/' + s.sid, {'tx': tx or secrets.token_hex(16), 'base': s.seq, 'first': True, 'last': True, 'put': [s.seal(k, v) for k, v in put], 'del': [s.id(k) for k in rm], **o}, Authorization='Bearer ' + (w or s.w))
        if r[0] == 200: s.seq = r[1]['seq']
        return r
    def ask(s, o, p=None, v=None): iv = secrets.token_bytes(12); return s.req('POST', '/api/op/' + s.sid, {'id': o['id'], 'v': v or base64.b64encode(iv + AESGCM(s.k).encrypt(iv, json.dumps(o).encode(), b'op/' + o['id'].encode())).decode()}, Authorization='Bearer ' + (p or s.p))
    def ops(s): return [json.loads(AESGCM(s.k).decrypt(b[:12], b[12:], b'op/' + i.encode())) for i, b in ((i, base64.b64decode(v)) for i, v in s.req('GET', '/api/op/' + s.sid, Authorization='Bearer ' + s.w)[1]['ops'])]
    def door(s): return hashlib.sha256(s.p.encode()).hexdigest()
    def pull(s, q='', r=None): return s.req('GET', f'/api/pull/{s.sid}?{q}', Authorization='Bearer ' + (r or s.r))
F5 = ['items', 'meets', 'zones', 'zt', 'names', 'ocr', 'ln', 'zp', 'ord', 'hab']
def rec(S):
    """L'état de la page vers les enregistrements de la tablette."""
    out = [['meta', {k: v for k, v in S.items() if k not in F5 + ['shelf', 'view', 'back', 'tool', 'today']}]]
    for b in S['books']:
        x = S if b['id'] == S['book'] else S['shelf'][b['id']]
        out += [[f"{b['id']}/i/{i['id']}", i] for i in x['items']] + [[f"{b['id']}/m/{m['id']}", m] for m in x['meets']] + [[f"{b['id']}/x/{f}", x[f]] for f in F5[3:] if x.get(f)]
        for k, z in x['zones'].items(): out += [[f"{b['id']}/z/{k}/{n}", z[n * 100:n * 100 + 100]] for n in range(-(-len(z) // 100))]
    return out
