"""Coffre de Folio : garde des éléments chiffrés et sert la page de lecture. Aucune clé ne passe ici.

FOLIO_CODE_HASH : sha256 du code qui autorise la tablette à créer un coffre.
FOLIO_DATA      : dossier de la base. PORT : 8080 par défaut.
"""
import base64, gzip, hashlib, hmac, json, mimetypes, os, re, secrets, select, socket, sqlite3, sys, threading, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

DATA = Path(os.environ.get("FOLIO_DATA", "/data"))
CODE = os.environ.get("FOLIO_CODE_HASH", "")
SITE = Path(os.environ.get("FOLIO_SITE", Path(__file__).parent / "dist"))
MAJ = Path(os.environ.get("FOLIO_MAJ", "/maj"))  # version à donner à la tablette : maj.json et folio-<code>.apk
# Une annonce par application : Folio (l'ancienne) ne doit jamais se voir proposer Minnis, ni l'inverse
APPS = {"maj": (MAJ, "folio"), "minnis": (MAJ / "minnis", "minnis")}
BODY, SPACE, PAGE = 8 << 20, int(os.environ.get('FOLIO_SPACE', 400 << 20)), 2 << 20
HEX = re.compile(r"[0-9a-f]{32}")
CSP = ("default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src data: 'self'; img-src 'self' data:; "
       "connect-src 'self'; manifest-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'")
lock = threading.Lock()
parse = threading.Semaphore(1)  # un seul contenu décodé à la fois, jusqu'à son rangement
busy = set()  # coffres en cours d'envoi : borne la mémoire
WAIT, EARS, EACH = float(os.environ.get("FOLIO_WAIT", 25)), 100, 8  # attentes : durée, nombre en tout, nombre par coffre
bell = threading.Condition(); ears = {}
SLOW = float(os.environ.get("FOLIO_SLOW", 120))  # secondes au plus pour recevoir un envoi
local = threading.local()


def ring():
    with bell: bell.notify_all()


def sha(s): return hashlib.sha256(s.encode()).hexdigest()


def db():
    if not hasattr(local, "c"):
        c = local.c = sqlite3.connect(DATA / "coffre.db", isolation_level=None, timeout=20)
        c.execute("PRAGMA journal_mode=WAL"); c.execute("PRAGMA synchronous=NORMAL"); c.execute("PRAGMA secure_delete=ON")
    return local.c


def setup():
    DATA.mkdir(parents=True, exist_ok=True)
    db().executescript("""
    CREATE TABLE IF NOT EXISTS space(sid TEXT PRIMARY KEY, r TEXT, w TEXT, e TEXT, seq INTEGER, at INTEGER, tx TEXT);
    CREATE TABLE IF NOT EXISTS item(sid TEXT, id TEXT, seq INTEGER, v BLOB, PRIMARY KEY(sid, id)) WITHOUT ROWID;
    CREATE INDEX IF NOT EXISTS item_seq ON item(sid, seq, id);
    CREATE TABLE IF NOT EXISTS op(n INTEGER PRIMARY KEY AUTOINCREMENT, sid TEXT, id TEXT, v BLOB, UNIQUE(sid, id));
    CREATE TABLE IF NOT EXISTS stage(sid TEXT, tx TEXT, id TEXT, v BLOB, PRIMARY KEY(sid, id)) WITHOUT ROWID;""")
    # p : empreinte du droit de déposer une demande, vide tant que la tablette ne sait pas les lire
    if "p" not in [r[1] for r in db().execute("PRAGMA table_info(space)")]: db().execute("ALTER TABLE space ADD COLUMN p TEXT NOT NULL DEFAULT ''")


class Refus(Exception):
    def __init__(self, code, **j): self.code, self.j = code, j


class H(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"; server_version = "folio"; sys_version = ""; timeout = 30

    def log_message(self, *a): pass  # aucun journal : ni adresses, ni coffres

    def out(self, code, body=b"", kind="application/json", **h):
        if isinstance(body, dict): body = json.dumps(body, separators=(",", ":")).encode()
        if len(body) > 1400 and "gzip" in self.headers.get("Accept-Encoding", "") and kind.split("/")[0] in ("text", "application"):
            body = gzip.compress(body, 5); h["Content-Encoding"] = "gzip"
        self.send_response(code)
        for k, v in {"Content-Type": kind, "Content-Length": len(body), "Cache-Control": "no-store", "Vary": "Accept-Encoding", "Content-Security-Policy": CSP,
                     "Referrer-Policy": "no-referrer", "X-Content-Type-Options": "nosniff", "X-Robots-Tag": "noindex, nofollow",
                     "Strict-Transport-Security": "max-age=31536000", **h}.items(): self.send_header(k, str(v))
        self.end_headers()
        if self.command != "HEAD": self.wfile.write(body)

    def parse_request(self):
        """Une seule façon de lire la longueur d'une requête : sinon, le reste pourrait passer pour la requête suivante."""
        if not super().parse_request(): return False
        n = self.headers.get_all("Content-Length") or []
        self.size = int(n[0]) if len(n) == 1 and re.fullmatch("[0-9]{1,12}", n[0]) else None if n else 0
        if self.size is None or "Transfer-Encoding" in self.headers or (self.size and self.command != "POST"):
            self.close_connection = True; self.send_error(400); return False
        self.left = self.size
        return True

    def json(self, most, b=None):
        """À n'appeler qu'une fois la clé vérifiée."""
        if self.size > most: raise Refus(413)
        if b is None: b = b"".join(self.chunks())
        if sum(map(b.count, (b",", b"[", b"{"))) > 150000: raise Refus(413)  # peu d'octets, mais énorme une fois décodé
        try: j = json.loads(b)
        except (ValueError, RecursionError): raise Refus(400)
        if not isinstance(j, dict): raise Refus(400)
        return j

    def chunks(self):
        """Le contenu par morceaux, avec une durée totale : un envoi au compte-gouttes est coupé."""
        end = time.monotonic() + SLOW
        while self.left > 0:
            b = self.rfile.read1(min(self.left, 65536))
            if not b or time.monotonic() > end: raise TimeoutError
            self.left -= len(b); yield b

    def skip(self):
        """Refus avant lecture : le contenu est jeté par petits bouts, sans être gardé."""
        if self.left > BODY: self.close_connection = True; return
        for _ in self.chunks(): pass

    def space(self, sid, role):
        """Même réponse pour un coffre absent ou une mauvaise clé."""
        s = db().execute(f"SELECT {role}, e, seq, at, tx FROM space WHERE sid=?", (sid,)).fetchone() if HEX.fullmatch(sid) else None
        t = self.headers.get("Authorization", "").removeprefix("Bearer ")
        if not hmac.compare_digest(s[0] if s else "0" * 64, sha(t)) or not s: raise Refus(404, gone=True)
        return s[1:]

    def run(self, f):
        try: self.out(200, f())
        except Refus as r:
            try: self.skip(); self.out(r.code, r.j)
            except OSError: self.close_connection = True
        except (BrokenPipeError, ConnectionResetError, TimeoutError): self.close_connection = True
        except Exception as e:
            print("erreur", type(e).__name__, e, file=sys.stderr, flush=True); self.close_connection = True
            try: self.out(500, {})
            except OSError: pass

    def do_POST(self):
        p = self.path.split("/")
        if self.path == "/api/open": return self.run(self.open)
        if len(p) == 4 and p[1:3] == ["api", "push"]: return self.run(lambda: self.push(p[3]))
        if len(p) == 4 and p[1:3] == ["api", "op"]: return self.run(lambda: self.ask(p[3]))
        self.close_connection = True; self.out(404, {})

    def do_DELETE(self):
        p = self.path.split("/"); self.close_connection = True
        if len(p) == 4 and p[1:3] == ["api", "s"]: return self.run(lambda: self.drop(p[3]))
        self.out(404, {})

    def do_HEAD(self): self.do_GET()

    def do_GET(self):
        path, _, q = self.path.partition("?"); p = path.split("/")
        if path == "/api/ok": return self.run(lambda: {"ok": bool(db().execute("SELECT 1").fetchone())})
        if len(p) == 4 and p[1:3] == ["api", "pull"]:
            return self.run(lambda: self.pull(p[3], dict(x.split("=", 1) for x in q.split("&") if "=" in x)))
        if len(p) == 4 and p[1:3] == ["api", "op"]: return self.run(lambda: self.asked(p[3]))
        if len(p) == 4 and p[1:3] == ["api", "wait"]: return self.run(lambda: self.wait(p[3], dict(x.split("=", 1) for x in q.split("&") if "=" in x)))
        if len(p) in (4, 5) and p[1] == "api" and p[2] in APPS:
            if len(p) == 4: return self.run(lambda: self.latest(p[3], p[2]))
            if p[4] == "apk": return self.apk(p[3], p[2])
        f = FILES.get("/index.html" if path == "/" else path)
        if not f: return self.out(404, b"", "text/plain")
        if self.headers.get("If-None-Match") == f[2]: self.send_response(304); self.send_header("ETag", f[2]); self.send_header("Content-Length", "0"); self.end_headers(); return
        self.out(200, f[0], f[1], ETag=f[2], **{"Cache-Control": "no-cache"})

    def latest(self, sid, app):
        """Réservé à la tablette : l'APK contient le code d'inscription."""
        self.space(sid, "w")
        try: j = json.loads((APPS[app][0] / "maj.json").read_bytes()); return {k: j[k] for k in ("code", "name", "notes", "size", "sha")}
        except FileNotFoundError: return {"code": 0}

    def apk(self, sid, app):
        try:
            j = self.latest(sid, app)
            if not j["code"]: raise Refus(404)
            f = open(APPS[app][0] / f"{APPS[app][1]}-{int(j['code'])}.apk", "rb")
        except Refus as r: return self.out(r.code, r.j)
        except (OSError, ValueError, KeyError): return self.out(503, {})
        with f:
            n = os.fstat(f.fileno()).st_size; self.close_connection = True; self.send_response(200)
            for k, v in {"Content-Type": "application/vnd.android.package-archive", "Content-Length": n, "Cache-Control": "no-store", "Connection": "close"}.items(): self.send_header(k, str(v))
            self.end_headers()
            try:
                while self.command != "HEAD" and (b := f.read(65536)): self.wfile.write(b)
            except OSError: pass

    def open(self):
        x = self.headers.get("X-Code", "")
        if not CODE or not x or not hmac.compare_digest(CODE, sha(x)): raise Refus(403)  # un code vide n'ouvre jamais rien
        j = self.json(4096)
        sid, r, w = (str(j.get(k, "")) for k in ("sid", "r", "w"))
        if not (HEX.fullmatch(sid) and re.fullmatch("[0-9a-f]{64}", r) and re.fullmatch("[0-9a-f]{64}", w)): raise Refus(400)
        with lock:
            old = db().execute("SELECT r, w FROM space WHERE sid=?", (sid,)).fetchone()
            if old and old != (r, w): raise Refus(409)
            if not old: db().execute("INSERT INTO space(sid, r, w, e, seq, at, tx) VALUES(?,?,?,?,0,0,'')", (sid, r, w, secrets.token_hex(8)))
        return {"ok": True}

    def ask(self, sid):
        """Une demande chiffrée, déposée par un appareil relié. Elle attend la tablette ; déposée deux fois, elle ne compte qu'une."""
        self.space(sid, "p"); j = self.json(8192); i, v = j.get("id"), j.get("v")
        if not (isinstance(i, str) and HEX.fullmatch(i) and isinstance(v, str)): raise Refus(400)
        try: v = base64.b64decode(v, validate=True)
        except ValueError: raise Refus(400)
        if not 28 < len(v) <= 4096: raise Refus(400)
        with lock:
            if db().execute("SELECT count(*) FROM op WHERE sid=?", (sid,)).fetchone()[0] >= 500: raise Refus(507)
            db().execute("INSERT OR IGNORE INTO op(sid, id, v) SELECT sid, ?, ? FROM space WHERE sid=?", (i, v, sid))
        ring()
        return {"ok": True}

    def asked(self, sid):
        self.space(sid, "w")
        return {"ops": [[i, base64.b64encode(v).decode()] for i, v in db().execute("SELECT id, v FROM op WHERE sid=? ORDER BY n LIMIT 200", (sid,))]}

    def push(self, sid):
        """{tx, base, full, first, last, put:[[id, base64]], del:[id]}. Rien n'est visible avant « last »."""
        self.space(sid, "w")
        with lock:
            if sid in busy or len(busy) >= 6: raise Refus(503)  # un envoi à la fois par coffre
            busy.add(sid)
        try:
            b = b"".join(self.chunks()) if self.size <= BODY else b""
            if not parse.acquire(timeout=20): raise Refus(503)
            try: return self.store(sid, self.json(BODY, b))
            finally: parse.release()
        finally:
            with lock: busy.discard(sid)

    def store(self, sid, j):
        e, seq, at, tx = self.space(sid, "w"); t = str(j.get("tx", ""))
        if not HEX.fullmatch(t): raise Refus(400)
        if tx == t: return {"seq": seq, "at": at}  # réponse perdue, renvoi du même envoi
        full = bool(j.get("full"))
        if not full and j.get("base") != seq: raise Refus(409, seq=seq)
        ack, p = j.get("ack", []), j.get("p", "")
        if not (isinstance(ack, list) and len(ack) <= 1000 and all(isinstance(i, str) for i in ack) and isinstance(p, str) and re.fullmatch("([0-9a-f]{64})?", p)): raise Refus(400)
        put, rem, rows = j.get("put", []), j.get("del", []), []
        if not isinstance(put, list) or not isinstance(rem, list) or len(put) + len(rem) > 60000: raise Refus(400)
        for x in put:
            if not (isinstance(x, list) and len(x) == 2 and isinstance(x[0], str) and HEX.fullmatch(x[0]) and isinstance(x[1], str)): raise Refus(400)
            try: rows.append((sid, t, x[0], base64.b64decode(x[1], validate=True)))
            except ValueError: raise Refus(400)
        for i in rem:
            if not (isinstance(i, str) and HEX.fullmatch(i)): raise Refus(400)
            rows.append((sid, t, i, None))
        c = db()
        with lock:
            c.execute("BEGIN IMMEDIATE")
            try:
                if c.execute("SELECT seq FROM space WHERE sid=?", (sid,)).fetchone() != (seq,): raise Refus(409, seq=seq)
                if j.get("first"): c.execute("DELETE FROM stage WHERE sid=?", (sid,))
                elif not c.execute("SELECT 1 FROM stage WHERE sid=? AND tx=?", (sid, t)).fetchone(): raise Refus(409, seq=seq)
                c.executemany("INSERT OR REPLACE INTO stage VALUES(?,?,?,?)", rows)
                # La place compte ce qui restera une fois l'envoi fini : ce qu'il remplace ne compte pas deux fois
                if c.execute("SELECT (SELECT coalesce(sum(length(v)),0) FROM item WHERE sid=?1 AND NOT ?2 AND id NOT IN (SELECT id FROM stage WHERE sid=?1))+(SELECT coalesce(sum(length(v)),0) FROM stage WHERE sid=?1)", (sid, full)).fetchone()[0] > SPACE: raise Refus(507)
                if j.get("last"):
                    n = c.execute("SELECT count(*) FROM stage WHERE sid=?", (sid,)).fetchone()[0]
                    if n or full: seq += 1
                    if full: c.execute("DELETE FROM item WHERE sid=?", (sid,)); e = secrets.token_hex(8)
                    c.execute("INSERT OR REPLACE INTO item SELECT sid, id, ?, v FROM stage WHERE sid=?" + (" AND v IS NOT NULL" if full else ""), (seq, sid))
                    c.execute("DELETE FROM stage WHERE sid=?", (sid,)); at = int(time.time() * 1000)
                    c.execute("UPDATE space SET seq=?, at=?, tx=?, e=?, p=CASE ? WHEN '' THEN p ELSE ? END WHERE sid=?", (seq, at, t, e, p, p, sid))
                    c.executemany("DELETE FROM op WHERE sid=? AND id=?", [(sid, i) for i in ack])  # appliquées : le résultat part avec cet envoi
                c.execute("COMMIT")
            except BaseException: c.execute("ROLLBACK"); raise
        ring()
        return {"seq": seq, "at": at}

    def pull(self, sid, q):
        """Ce qui a changé depuis le curseur « numéro:élément ». Si l'histoire a été refaite, tout repart de zéro."""
        c = db(); c.execute("BEGIN")
        try:
            e, seq, at, _ = self.space(sid, "r"); w = bool(c.execute("SELECT p FROM space WHERE sid=?", (sid,)).fetchone()[0]); m = re.fullmatch(r"(\d{1,15}):([0-9a-f]{0,32})", q.get("since", ""))
            keep = m and q.get("e") == e and int(m[1]) <= seq
            n, last = (int(m[1]), m[2]) if keep else (0, ""); items, size, more = [], 0, False
            for i, s, v in c.execute("SELECT id, seq, v FROM item WHERE sid=? AND (seq, id) > (?, ?) ORDER BY seq, id", (sid, n, last)):
                if size > PAGE: more = True; break
                items.append([i, base64.b64encode(v).decode() if v is not None else None]); size += len(v or b"") + 40; n, last = s, i
        finally: c.execute("COMMIT")
        return {"e": e, "cur": f"{n}:{last}", "at": at, "reset": not keep, "more": more, "w": w, "items": items}

    def wait(self, sid, q):
        """Répond dès qu'il y a du neuf, sinon au bout de WAIT secondes. Lecture : ?at=heure du dernier envoi connu. Tablette : ?op=dernière demande connue."""
        role, k = ("w", "op") if "op" in q else ("r", "at"); known = q.get(k, "")
        if not re.fullmatch(r"\d{1,15}", known): raise Refus(400)
        self.space(sid, role); known, end = int(known), time.monotonic() + WAIT
        with bell:
            if ears.get(sid, 0) >= EACH or sum(ears.values()) >= EARS: raise Refus(503)
            ears[sid] = ears.get(sid, 0) + 1
        try:
            while True:
                with bell:
                    at = self.space(sid, role)[2] if k == "at" else self.space(sid, role) and (db().execute("SELECT max(n) FROM op WHERE sid=?", (sid,)).fetchone()[0] or 0)
                    left = end - time.monotonic()
                    if (at != known if k == "at" else at > known) or left <= 0: return {k: at}
                    bell.wait(min(left, 2))
                # Appareil parti : la place est rendue tout de suite
                if select.select([self.connection], [], [], 0)[0] and not self.connection.recv(1, socket.MSG_PEEK): raise ConnectionResetError
        finally:
            with bell:
                ears[sid] -= 1
                if not ears[sid]: del ears[sid]

    def drop(self, sid):
        self.space(sid, "w")
        with lock:
            c = db(); c.execute("BEGIN IMMEDIATE")
            for t in ("item", "stage", "op", "space"): c.execute(f"DELETE FROM {t} WHERE sid=?", (sid,))
            c.execute("COMMIT")
            c.execute("VACUUM"); c.execute("PRAGMA wal_checkpoint(TRUNCATE)")
        ring()
        return {"ok": True}


FILES = {}
def load():
    mimetypes.add_type("application/manifest+json", ".webmanifest"); mimetypes.add_type("text/javascript", ".js"); mimetypes.add_type("font/woff2", ".woff2")
    for f in SITE.rglob("*"):
        if f.is_file(): b = f.read_bytes(); FILES["/" + f.relative_to(SITE).as_posix()] = (b, (mimetypes.guess_type(f.name)[0] or "application/octet-stream") + ("; charset=utf-8" if f.suffix in (".html", ".js", ".css") else ""), '"' + hashlib.sha256(b).hexdigest()[:20] + '"')


if __name__ == "__main__":
    setup(); load()
    ThreadingHTTPServer.daemon_threads = True
    ThreadingHTTPServer((os.environ.get("HOST", "0.0.0.0"), int(os.environ.get("PORT", 8080))), H).serve_forever()
