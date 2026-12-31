# On the web: the pages chosen on the tablet, meetings and names in text, and a size of text kept by each device
import sys, datetime as dt; from coffre import *; from echecs import note; from playwright.sync_api import sync_playwright as P
ok = lambda n, v, d='': note(n, v) or print('OK ' if v else 'ECHEC', n, '' if v else str(d)[:500], flush=True); err = []; T = str(dt.date.today()); O = sys.argv[3] if len(sys.argv) > 3 else None
s = Serveur(sys.argv[1]); t = Tablette(s.url); t.open()
ink = lambda x: [{'t': x, 'x': 0, 'y': 15, 's': 17}]
base = lambda **m: [['meta', {'n': 100, 'cap': 5, 'rh': 22, 'side': 'R', 'pw': 1.25, 'book': 'c1', 'books': [{'id': 'c1', 'n': {'t': 'Travail'}}], **m}], ['c1/x/names', {'P01': {'t': 'Site'}}], ['c1/i/1', {'id': 1, 'k': 't', 'due': T, 'first': T, 'place': 'P01', 'e': ink('Relancer')}], ['c1/m/m5', {'id': 'm5', 'd': T, 'h': '10:00', 'place': None, 'e': ink('Comité')}]]
try:
  with P() as p:
    b = p.chromium.launch(channel='chrome')
    for kind, size in (('phone', (390, 844)), ('computer', (1240, 1500))):
        t.push(base(pg={'home': ['now', 'proj'], 'day': ['todo', 'notes']}, op='week', zf=12, zw=13), full=True, p=t.door(), w=t.w); g = b.new_context(viewport={'width': size[0], 'height': size[1]}, locale='fr-FR').new_page(); g.set_default_timeout(5000); g.on('pageerror', lambda e: err.append(str(e))); g.goto(s.url + '/#' + t.code); g.wait_for_selector('.ph,.pg'); g.wait_for_timeout(500)
        act = lambda a: (g.evaluate("a=>{const b=document.createElement('button');b.dataset.a=a;document.body.append(b);b.click();b.remove()}", a), g.wait_for_timeout(120)); L = kind + ': '; px = lambda q: g.evaluate("q=>{const e=document.querySelector(q);return e?parseFloat(getComputedStyle(e).fontSize):0}", q)
        act('go|home|'); home = g.inner_text('body'); O and g.screenshot(path=f'{O}/web18-{kind}-home.png'); act('go|day|' + T); day = g.inner_text('body'); O and g.screenshot(path=f'{O}/web18-{kind}-day.png'); ok(L + 'the task and the day are there', 'Relancer' in day, day[:300])
        if kind == 'computer': ok(L + 'the blocks of the tablet', 'Noter vite' not in home and 'Projets' in home and 'Mes priorités' not in day and 'Notes' in day, home[:300]); act('go|cfg|'); ok(L + 'pages are chosen on the tablet', 'Mes pages' not in g.inner_text('body'))
        else: ok(L + 'its own pages', 'Comité' in day, day[:300])
        act('go|day|' + T); a = px('.tw,.hw'); act('go|pol|'); n = g.locator('.sz').count(); ok(L + ('sizes for the app' if kind == 'computer' else 'its own size for the app'), n == (4 if kind == 'computer' else 0), n); act('fnw|1'); ok(L + 'sizes for tasks', g.locator('.sz').count() == 4 and g.locator('.sz.z1.on').count() == 1, 'the size of the tablet should not apply'); g.click('.sz.z2'); O and g.screenshot(path=f'{O}/web18-{kind}-taille.png'); ok(L + 'nothing wider than the screen', g.evaluate("document.documentElement.scrollWidth<=innerWidth")); g.click('.fcd.on .p'); act('go|day|' + T); c = px('.tw,.hw'); ok(L + 'larger tasks', a and abs(c / a - 1.2) < .03, (a, c)); g.reload(); g.wait_for_selector('.ph,.pg'); g.wait_for_timeout(500); act('go|day|' + T); ok(L + 'remembered here', abs(px('.tw,.hw') - c) < .1)
    print('erreurs', err)
finally: s.stop()
