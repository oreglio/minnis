# Titles of weeks on the web: shown on the phone and the computer, never changed there, never offered as a project
import sys, json, datetime as dt; from coffre import *; from echecs import note; from playwright.sync_api import sync_playwright as P
ok = lambda n, v, d='': note(n, v) or print('OK ' if v else 'ECHEC', n, '' if v else str(d)[:500], flush=True); err = []; D = dt.date.today(); T = str(D); L = str(D - dt.timedelta(D.weekday())); O = sys.argv[3] if len(sys.argv) > 3 else None
s = Serveur(sys.argv[1]); t = Tablette(s.url); t.open(); INK = [{'i': 1, 'p': [0, 8, 30, 2, 60, 14, 90, 3, 150, 12]}]
base = [['meta', {'n': 100, 'cap': 5, 'rh': 22, 'side': 'R', 'pw': 1.25, 'book': 'c1', 'books': [{'id': 'c1', 'n': {'t': 'Travail'}}]}], ['c1/x/names', {'B01': {'t': 'Divers'}, 'P01': {'t': 'Site'}, 'W' + L: {'e': INK, 'tx': {'s': '10.0.150', 't': 'x'}}, 'W' + str(dt.date.fromisoformat(L) + dt.timedelta(7)): {'e': [{'t': 'Vacances', 'x': 0, 'y': 15, 's': 17}]}}]]
try:
  with P() as p:
    b = p.chromium.launch(channel='chrome'); t.push(base, full=True, p=t.door(), w=t.w)
    for kind, size in (('phone', (390, 844)), ('computer', (1240, 900))):
        g = b.new_context(viewport={'width': size[0], 'height': size[1]}, locale='fr-FR').new_page(); g.set_default_timeout(5000); g.on('pageerror', lambda e: err.append(str(e))); g.on('console', lambda m: 'erreur' in m.text and err.append(m.text[:600])); g.goto(s.url + '/#' + t.code); g.wait_for_selector('.ph,.pg'); g.wait_for_timeout(500)
        act = lambda a: (g.evaluate("a=>{const b=document.createElement('button');b.dataset.a=a;document.body.append(b);b.click();b.remove()}", a), g.wait_for_timeout(150)); H = 'h1' if kind == 'phone' else 'h2'; nxt = str(dt.date.fromisoformat(L) + dt.timedelta(7))
        act('go|week|' + L); ok(kind + ': ink title', g.locator(H + ' svg').count() == 1 and g.evaluate("h=>{const s=document.querySelector(h+' svg').getBoundingClientRect();return s.width>20&&s.right<=innerWidth}", H), g.inner_text('body')[:200]); O and g.screenshot(path=f'{O}/web-{kind}.png'); act('go|week|' + nxt); ok(kind + ': typed title', 'Vacances' in g.inner_text(H)); act('go|week|' + str(dt.date.fromisoformat(L) + dt.timedelta(14))); ok(kind + ': none', 'Ma semaine' in g.inner_text(H))
        act('name|W' + L); ok(kind + ': cannot be written here', g.locator('.pop svg.zone').count() == 0 and g.locator('[data-a^="name|W"]').count() == 0)
        act('go|wks|'); ok(kind + ': weeks page', (g.locator('.wk').count() == 13 and 'Vacances' in g.inner_text('.wl') and g.locator('.wp').count() == 0) if kind == 'computer' else g.locator('h1 svg').count() == 1, g.inner_text('body')[:300]); O and g.screenshot(path=f'{O}/web-{kind}-wks.png')
        if kind == 'computer': g.click('[data-a="cfg|wv|y"]'); g.wait_for_timeout(100); ok('computer: the year too', g.locator('.wb').count() >= 52 and g.locator('.wb.ti').count() >= 1); g.reload(); g.wait_for_selector('.pg'); g.wait_for_timeout(500); act('go|wks|'); ok('computer: remembered', g.locator('.wb').count() >= 52)
        act('radd|t||'); ok(kind + ': not offered as a project', g.locator('.add option').count() == 3, g.locator('.add option').all_text_contents())
    print('erreurs', err)
finally: s.stop()
