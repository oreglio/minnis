# On the web: the sections hidden on the tablet, and each device's own language
import sys, json, datetime as dt; from coffre import *; from echecs import note; from playwright.sync_api import sync_playwright as P
ok = lambda n, v, d='': note(n, v) or print('OK ' if v else 'ECHEC', n, '' if v else str(d)[:500], flush=True); err = []; T = str(dt.date.today()); O = sys.argv[3] if len(sys.argv) > 3 else None
s = Serveur(sys.argv[1]); t = Tablette(s.url); t.open()
base = lambda **m: [['meta', {'n': 100, 'cap': 5, 'rh': 22, 'side': 'R', 'pw': 1.25, 'book': 'c1', 'books': [{'id': 'c1', 'n': {'t': 'Travail'}}, {'id': 'c2', 'n': {'t': 'Perso'}}], **m}], ['c1/x/names', {'B01': {'t': 'Divers'}, 'P01': {'t': 'Site'}}], ['c2/x/names', {'B01': {'t': 'Divers'}}], ['c1/i/1', {'id': 1, 'k': 't', 'due': T, 'first': T, 'place': 'P01', 'e': [{'t': 'Une', 'x': 0, 'y': 15, 's': 17}]}], ['c2/i/2', {'id': 2, 'k': 't', 'due': T, 'first': T, 'place': None, 'e': [{'t': 'Une autre', 'x': 0, 'y': 15, 's': 17}]}]]
try:
  with P() as p:
    b = p.chromium.launch(channel='chrome')
    for kind, size in (('phone', (390, 844)), ('computer', (1240, 900))):
        for hidden in (0, 1):
            t.push(base(**({'hp': '1', 'hc': '1'} if hidden else {})), full=True, p=t.door(), w=t.w); g = b.new_context(viewport={'width': size[0], 'height': size[1]}, locale='fr-FR').new_page(); g.set_default_timeout(5000); g.on('pageerror', lambda e: err.append(str(e))); g.on('console', lambda m: 'erreur' in m.text and err.append(m.text[:400])); g.goto(s.url + '/#' + t.code); g.wait_for_selector('.ph,.pg'); g.wait_for_timeout(500)
            act = lambda a: (g.evaluate("a=>{const b=document.createElement('button');b.dataset.a=a;document.body.append(b);b.click();b.remove()}", a), g.wait_for_timeout(120)); L = f'{kind}, {"hidden" if hidden else "shown"}: '; N = lambda q: g.locator(q).count()
            act('go|day|' + T); body = g.inner_text('body'); ok(L + 'the task is there', 'Une' in body); ok(L + 'projects', (N('[data-a="hub|P"]') == 0) == bool(hidden)); ok(L + 'notebook name', ('Travail' in body) != bool(hidden), body[:200]); O and g.screenshot(path=f'{O}/web17-{kind}-{hidden}.png')
            act('radd|t||'); ok(L + 'choices when adding', N('.add option') == (2 if hidden else 3), g.locator('.add option').all_text_contents()); g.keyboard.press('Escape'); act('go|find|'); g.fill('input', 'une'); g.wait_for_timeout(300); ok(L + 'search', N('#hits button') == (1 if hidden else 2), g.inner_text('#hits'))
            if hidden and kind == 'phone': act('go|day|' + T); g.click('header button >> nth=0'); g.wait_for_timeout(100); ok(L + 'settings stay within reach', 'Langue' in g.inner_text('body'))
        act('go|cfg|'); ok(kind + ': eight languages', N('select.lg option') == 8); O and g.screenshot(path=f'{O}/web17-{kind}-langues.png'); g.select_option('select.lg', 'de'); g.wait_for_timeout(200); ok(kind + ': German', 'Sprache' in g.inner_text('body') and g.evaluate("document.documentElement.lang") == 'de', g.inner_text('body')[:200]); O and g.screenshot(path=f'{O}/web17-{kind}-de.png')
        g.reload(); g.wait_for_selector('.ph,.pg'); g.wait_for_timeout(500); act('go|day|' + T); ok(kind + ': remembered on this device', g.evaluate("document.documentElement.lang") == 'de' and 'Aujourd’hui' not in g.inner_text('body')); ok(kind + ': even the time of the last update', 'à jour' not in g.inner_text('body'), g.inner_text('body')[:200]); act('radd|t||'); ok(kind + ': and the forms', 'Aujourd’hui' not in g.inner_text('.add'), g.inner_text('.add'))
    print('erreurs', err)
finally: s.stop()
