#!/usr/bin/env python3
"""Checks a Minnis server from the outside. Nothing to install: Python 3.9+ only.

    python3 tools/check-server.py https://planner.example.com

It asks for the sign-up code, to try a complete round trip in a throwaway vault that it deletes at the end.
Press Enter without a code to skip that part. For scripts: put the code in MINNIS_CODE.
"""
import base64, getpass, http.client, json, os, secrets, socket, ssl, sys, time
from hashlib import sha256
from urllib.parse import urlsplit

if len(sys.argv) != 2: sys.exit(__doc__)
U = urlsplit(sys.argv[1].rstrip("/"))
if U.scheme != "https" or not U.hostname or U.path: sys.exit("Give the address alone, with https: https://planner.example.com")
HOST, PORT = U.hostname, U.port or 443
bad = 0


def say(good, what, help=""):
    global bad
    bad += not good
    print("OK   " if good else "FAIL ", what, "" if good or not help else f"\n      {help}")
    return good


def ask(method, path, body=None, key=None, wait=15, **headers):
    c = http.client.HTTPSConnection(HOST, PORT, timeout=wait, context=ssl.create_default_context())
    if key: headers["Authorization"] = "Bearer " + key
    try:
        c.request(method, path, json.dumps(body) if body is not None else None, headers)
        r = c.getresponse(); raw = r.read()
        try: j = json.loads(raw)
        except ValueError: j = {}
        return r.status, j if isinstance(j, dict) else {}, r.headers
    finally: c.close()


def opened(port):
    try: socket.create_connection((HOST, port), 4).close(); return True
    except OSError: return False


try: status, j, _ = ask("GET", "/api/ok")
except ssl.SSLError as e: say(False, "valid HTTPS certificate", str(e)); sys.exit(1)
except OSError as e: say(False, "server reachable", f"{e}. Check the DNS record, ports 80 and 443, and `docker compose ps`."); sys.exit(1)
say(True, "valid HTTPS certificate")
say(status == 200 and j.get("ok") is True, "the server answers and its database opens", f"answer: {status}. See `docker compose logs`.")

if PORT == 443:
    try:
        c = http.client.HTTPConnection(HOST, 80, timeout=8); c.request("GET", "/"); r = c.getresponse()
        say(r.status in (301, 302, 307, 308) and (r.getheader("Location") or "").startswith("https://"), "plain HTTP redirects to HTTPS")
    except OSError: say(True, "plain HTTP is closed")
    say(not opened(8080), "port 8080 is closed to the outside", "The app must only be reached through the HTTPS proxy: remove its `ports:` line.")

status, _, h = ask("GET", "/")
say(status == 200, "the reading page is there", "Build it first: step 2 of the guide, then `docker compose up -d --build`.")
csp = h.get("Content-Security-Policy", "")
say("default-src 'none'" in csp and "frame-ancestors 'none'" in csp, "the page refuses outside scripts and frames", "Your proxy removes or replaces Content-Security-Policy.")
say("max-age" in h.get("Strict-Transport-Security", "") and h.get("X-Content-Type-Options") == "nosniff" and h.get("Referrer-Policy") == "no-referrer", "security headers are kept by the proxy")

x = secrets.token_hex(16)
say(ask("POST", "/api/open", {})[0] == 403, "no vault without the sign-up code")
say(ask("POST", "/api/open", {}, **{"X-Code": x})[0] == 403, "no vault with a wrong code")
say(ask("GET", f"/api/pull/{x}", key=x)[0] == 404, "an unknown vault gives nothing away")
say(all(ask("GET", p)[0] == 404 for p in ("/coffre.db", "/data/coffre.db", "/../data/coffre.db", "/server.py", "/.env")), "the database and settings cannot be downloaded")

code = os.environ.get("MINNIS_CODE") or (getpass.getpass("Sign-up code (hidden, Enter to skip): ").strip() if sys.stdin.isatty() else "")
if not code: print("SKIP  round trip: no code given")
else:
    sid, r, w = (secrets.token_hex(16) for _ in range(3)); sha = lambda s: sha256(s.encode()).hexdigest()
    status = ask("POST", "/api/open", {"sid": sid, "r": sha(r), "w": sha(w)}, **{"X-Code": code})[0]
    if say(status == 200, "the sign-up code opens a vault", "The code does not match FOLIO_CODE_HASH in web/.env."):
        try:
            item, blob = secrets.token_hex(16), base64.b64encode(secrets.token_bytes(3 << 20)).decode()
            push = lambda key: ask("POST", f"/api/push/{sid}", {"tx": secrets.token_hex(16), "base": 0, "full": True, "first": True, "last": True, "put": [[item, blob]], "del": []}, key)
            say(push(r)[0] == 404, "a reading device cannot overwrite the notebook")
            status, j, _ = push(w); at = j.get("at", 0)
            say(status == 200, "the tablet can send a large page (4 MB)", f"answer: {status}. With 413, raise the body limit of your proxy to 10 MB.")
            say(ask("GET", f"/api/pull/{sid}", key=r)[1].get("items") == [[item, blob]], "a reading device gets back exactly the same data")
            say(ask("GET", f"/api/pull/{sid}", key=secrets.token_hex(16))[0] == 404, "a wrong key reads nothing")
            t = time.monotonic()
            try: status = ask("GET", f"/api/wait/{sid}?at={at}", key=r, wait=60)[0]  # the server answers after 25 seconds
            except OSError: status = 0
            say(status == 200 and time.monotonic() - t > 5, "live updates: the proxy keeps the connection open", "Raise the read timeout of your proxy to 60 seconds.")
        finally:
            say(ask("DELETE", f"/api/s/{sid}", key=w)[0] == 200 and ask("GET", f"/api/pull/{sid}", key=r)[0] == 404, "the test vault is deleted")

print("\nEverything is fine." if not bad else f"\n{bad} problem{'s' if bad > 1 else ''} to fix.")
sys.exit(bool(bad))
