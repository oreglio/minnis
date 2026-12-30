"""Makes web/dist from the app's page: a single source, no script inside the HTML."""
import hashlib, json, re, shutil, subprocess, sys
from pathlib import Path
here = Path(__file__).parent; out = Path(sys.argv[1]) if len(sys.argv) > 1 else here / "dist"
src = (here.parent / "app/src/main/assets/index.html").read_text()
css = src[src.index("<style>") + 7:src.index("</style>")]; scripts = re.findall(r"<script>(.*?)</script>", src, re.S); app = scripts[-1]
assert len(scripts) == 2 and "window.FolioRO" in app
shutil.rmtree(out, ignore_errors=True); out.mkdir(parents=True)
(out / "app.js").write_text(app); (out / "web.css").write_text(css + (here / "web.css").read_text())
subprocess.run(["node", str(here.parent / "ui/build.mjs"), "--web", str((out / "boot.js").resolve())], check=True)
shutil.copy(here / "icon.png", out / "icon.png"); shutil.copytree(here.parent / "app/src/main/assets/fonts", out / "fonts")
(out / "app.webmanifest").write_text(json.dumps({"name": "Minnis", "short_name": "Minnis", "display": "standalone", "background_color": "#ffffff", "theme_color": "#ffffff", "icons": [{"src": "icon.png", "sizes": "512x512", "type": "image/png", "purpose": "any maskable"}]}))
(out / "index.html").write_text("""<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8"><title>Minnis</title>
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#ffffff"><meta name="robots" content="noindex"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="Folio">
<link rel="icon" href="icon.png"><link rel="apple-touch-icon" href="icon.png"><link rel="manifest" href="app.webmanifest"><link rel="stylesheet" href="web.css"></head><body style="background:#fff">
<section id="lien" hidden><h1>Minnis</h1><p>Tes carnets, à lire et à compléter. Sur la tablette, ouvre Réglages puis Synchro, et scanne le QR code ou recopie le code.</p><form><label for="code">Code de liaison</label><input id="code" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="XXXXX-XXXXX-…"><button>Relier cet appareil</button></form><p id="dit" role="status"></p></section>
<main hidden><div class="wrap"><div class="dev" id="dev"></div></div></main>
<script src="boot.js"></script></body></html>""")
v = hashlib.sha256(b"".join(p.read_bytes() for p in sorted(out.rglob("*")) if p.is_file())).hexdigest()[:12]
nom = re.search(r'versionName = "(.*?)"', (here.parent / "app/build.gradle.kts").read_text())[1]
b = (out / "boot.js").read_text(); assert b.count("VERSION_SITE") == 1; (out / "boot.js").write_text(b.replace("VERSION_SITE", f"{nom} ({v[:4]})"))
(out / "sw.js").write_text((here / "sw.js").read_text().replace("VERSION", v)); print(v, sum(p.stat().st_size for p in out.iterdir() if p.is_file()) // 1024, "Ko")
