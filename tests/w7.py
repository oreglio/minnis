# Le site se met à jour : au retour sur la page, à la demande, jamais pendant une saisie
import sys, shutil, tempfile, re; from coffre import *; from playwright.sync_api import sync_playwright as P
from echecs import note
ok = lambda n, v, d='': note(n, v) or print('OK ' if v else 'ECHEC', n, '' if v else str(d)[:400], flush=True); err = []; d = tempfile.mkdtemp() + '/site'; shutil.copytree(sys.argv[1], d); ACT = "a=>{const b=document.createElement('button');b.dataset.a=a;document.body.append(b);b.click();b.remove()}"
s = Serveur(d); t = Tablette(s.url); t.open(); t.push([['meta', {'n': 9, 'book': 'c1', 'books': [{'id': 'c1', 'n': {'t': 'Work'}}], 'lang': 'fr', 'rh': 22, 'side': 'R', 'bg': 'grid', 'pw': 1.25, 'cap': 3}], ['c1/x/names', {'B01': {'t': 'À trier'}}]], full=True, p=t.door())
def sortie(n):
    for f in ('boot.js', 'sw.js'):
        x = open(f'{sys.argv[1]}/{f}').read(); x = re.sub(r'0\.\d+(\.\d+)? \(\w+\)', f'V{n}', x) if f == 'boot.js' else re.sub(r"'folio-\w+'(,\s+FO)", rf"'folio-v{n}'\1", x); open(f'{d}/{f}', 'w').write(x)
    s.stop(); s.start()
try:
  with P() as p:
    b = p.chromium.launch(channel='chrome')
    for nom, k in (('ordinateur', {'viewport': {'width': 1240, 'height': 1000}}), ('téléphone', {'viewport': {'width': 390, 'height': 844}, 'is_mobile': True, 'has_touch': True})):
        sortie(1); c = b.new_context(**k); g = c.new_page(); g.set_default_timeout(6000); g.on('pageerror', lambda e: err.append(str(e))); g.goto(s.url + '/#' + t.code); g.wait_for_selector('.ph,.pg'); g.wait_for_timeout(1500); g.reload(); g.wait_for_timeout(800)
        act = lambda a: g.evaluate(ACT, a); v = lambda: (act('go|cfg|'), g.wait_for_selector('.vsn'), g.inner_text('.vsn'))[2]; back = lambda: g.evaluate("()=>{const n=Date.now;window.__d=(window.__d||0)+70000;const q=window.__d;if(!window.__n)window.__n=n;Date.now=()=>window.__n()+q;document.dispatchEvent(new Event('visibilitychange'))}")
        ok(nom + ' : version affichée', v() == 'V1', v()); g.locator('[data-a="ro|maj"]').click(); g.wait_for_timeout(700); ok(nom + ' : déjà à jour, le dit', 'À jour' in g.locator('[data-a="ro|maj"]').inner_text()); g.wait_for_timeout(2700); sortie(2); g.locator('[data-a="ro|maj"]').click(); g.wait_for_timeout(2500); ok(nom + ' : bouton, nouvelle version', v() == 'V2', v())
        sortie(3); back(); g.wait_for_timeout(2500); ok(nom + ' : toute seule au retour', v() == 'V3', v()); g.wait_for_timeout(500)
        sortie(4); act('go|day|' + g.evaluate('FolioRO.app.state.today')); act('radd|t||B01'); g.fill('.add input[name=t]', 'En cours'); back(); g.wait_for_timeout(2500); ok(nom + ' : pas pendant une saisie', g.locator('.add input[name=t]').input_value() == 'En cours'); g.keyboard.press('Enter'); g.wait_for_timeout(500); n = g.evaluate('FolioRO.queue.length'); back(); g.wait_for_timeout(2500); ok(nom + ' : après, sans rien perdre', v() == 'V4' and n == g.evaluate('FolioRO.queue.length') and n > 0, (v(), n, g.evaluate('FolioRO.queue.length')))
        say = lambda: g.locator('[data-a="ro|maj"]').inner_text(); c.set_offline(True); g.locator('[data-a="ro|maj"]').click(); g.wait_for_timeout(500); ok(nom + ' : hors ligne, le dit', 'réseau' in say(), say()); c.set_offline(False); g.wait_for_timeout(3000); s.stop(); g.locator('[data-a="ro|maj"]').click(); g.wait_for_timeout(1200); ok(nom + ' : serveur absent, le dit', 'réseau' in say(), say()); s.start(); g.screenshot(path=f'{nom[0]}7.png'); c.close()
    print('erreurs', err)
finally: s.stop()
