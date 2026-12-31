# Téléphone : ce qui ne peut pas être gardé n'est jamais affiché comme noté ; une demande trop vieille est rendue
import sys, json, datetime as dt; from coffre import *; from echecs import note; from playwright.sync_api import sync_playwright as P
ok = lambda n, v, d='': note(n, v) or print('OK ' if v else 'ECHEC', n, '' if v else str(d)[:500], flush=True); err = []; T = str(dt.date.today()); ACT = "a=>{const b=document.createElement('button');b.dataset.a=a;document.body.append(b);b.click();b.remove()}"
s = Serveur(sys.argv[1]); t = Tablette(s.url); t.open()
base = [['meta', {'n': 100, 'book': 'c1', 'books': [{'id': 'c1', 'n': {'t': 'Travail'}}]}], ['c1/x/names', {'B01': {'t': 'Divers'}, 'P01': {'t': 'A < B & "C"'}}], ['c1/i/1', {'id': 1, 'k': 't', 'due': T, 'first': T, 'place': 'P01', 'e': [{'t': 'Une', 'x': 0, 'y': 15, 's': 17}]}]]
try:
  with P() as p:
    b = p.chromium.launch(channel='chrome')
    def new(init=None):
        g = b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True).new_page(); g.set_default_timeout(5000); init and g.add_init_script(init); g.on('pageerror', lambda e: err.append(str(e))); g.goto(s.url + '/#' + t.code); g.wait_for_selector('.ph'); g.wait_for_timeout(500); return g
    act = lambda g, a: (g.evaluate(ACT, a), g.wait_for_timeout(250)); add = lambda g, x: (act(g, 'radd|t|' + T + '|'), g.fill('.add input[name=t]', x), g.keyboard.press('Enter'), g.wait_for_timeout(700))
    t.push(base, full=True, p=t.door())
    # file refusée par l'appareil : IndexedDB en panne pour la file seulement
    CASSE = "const P0=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=function(v,k){if(window.PLEIN&&String(k).startsWith('q:'))throw new DOMException('plein','QuotaExceededError');return P0.apply(this,arguments)}"
    g = new(CASSE); ok('nom avec < & " : entier', 'A < B & "C"' in g.inner_text('body') or (act(g, 'go|proj|P01') or 'A < B & "C"' in g.inner_text('body')), g.inner_text('body')); act(g, 'go|day|' + T)
    g.evaluate('window.PLEIN=1'); g.context.set_offline(True); add(g, 'Pain')
    ok('ni gardée ni envoyée : pas affichée', 'Pain' not in g.inner_text('.b'), g.inner_text('.b')); ok('le texte reste dans la fenêtre', g.locator('.add input[name=t]').count() == 1 and g.input_value('.add input[name=t]') == 'Pain'); ok('et c’est dit', 'refuse de garder ce texte' in g.inner_text('.alerte')); g.screenshot(path='m10.png')
    g.click('.alerte button'); g.context.set_offline(False); g.focus('.add input[name=t]'); g.keyboard.press('Enter'); g.wait_for_timeout(900); ok('réseau revenu : envoyée, affichée, une fois', g.locator('.add').count() == 0 and g.inner_text('.b').count('Pain') == 1 and len(t.ops()) == 1, (g.inner_text('.b'), t.ops()))
    g.evaluate('window.PLEIN=0'); g.context.set_offline(True); add(g, 'Lait'); ok('hors ligne mais gardée ici : affichée', 'Lait' in g.inner_text('.b') and g.locator('.alerte').count() == 0); g.context.set_offline(False)
    # textes piégés : affichés, jamais exécutés
    X = '"><img src=x onerror=window.pirate=1><b class=pirate>'; e = [{'i': 1, 't': X, 'x': 0, 'y': 15, 's': 17}]; M = str(dt.date.today() - dt.timedelta(dt.date.today().weekday()))
    t.push([['meta', {'n': 100, 'book': 'c1', 'books': [{'id': 'c1', 'n': {'t': X}}, {'id': 'c2', 'n': {'t': X}}]}], ['c1/x/names', {'B01': {'t': X}, 'P01': {'t': X}}], ['c2/x/names', {'B01': {'t': X}}], ['c1/i/1', {'id': 1, 'k': 't', 'due': T, 'first': T, 'place': 'P01', 'e': e, 'pri': 1}], ['c1/m/m9', {'id': 'm9', 'd': T, 'h': '10:00', 'place': 'P01', 'e': e}], ['c1/z/m9/0', e], ['c1/z/P01/0', e], ['c1/z/i1/0', e], ['c1/x/zt', {'m9': T, 'P01': T, 'i1': T}], ['c1/x/hab', {'h9': {'id': 'h9', 'e': e, 'days': [0, 1, 2, 3, 4, 5, 6], 'from': M, 'to': None, 'log': {}}}]], full=True, p=t.door())
    for n, large in (('téléphone', 0), ('ordinateur', 1)):
        q = new() if not large else b.new_context(viewport={'width': 1240, 'height': 1000}).new_page()
        if large: q.on('pageerror', lambda e: err.append(str(e))); q.goto(s.url + '/#' + t.code); q.wait_for_selector('.pg'); q.wait_for_timeout(500)
        mal = []; sale = lambda: q.evaluate("()=>window.pirate||document.querySelectorAll('.pirate,img[src=x]').length||0")
        for v in ('home|', 'day|' + T, 'week|' + M, 'all|', 'notes|', 'meets|', 'hab|', 'bl|B01', 'proj|P01', 'meet|m9', 'item|1', 'books|', 'hub|P', 'hub|B', 'find|', 'cfg|'):
            act(q, 'go|' + v); sale() and mal.append(v)
        for a in ('radd|t|' + T + '|', 'rmove|1', 'rnote|1'): act(q, 'go|item|1'); act(q, a); sale() and mal.append(a); q.evaluate("()=>document.querySelector('.add')?.remove()")
        ok(n + ' : textes piégés inoffensifs', not mal, mal)
    # trente jours plus tard
    h = new(); h.context.set_offline(True); add(h, 'Oubliée'); h.context.set_offline(False); h.evaluate("()=>{const n=Date.now;Date.now=()=>n()+31*864e5}"); h.evaluate("()=>document.dispatchEvent(new Event('visibilitychange'))"); h.wait_for_timeout(1200)
    ok('trop vieille : rendue, pas avalée', h.locator('.alerte').count() == 1 and 'Oubliée' in h.inner_text('.alerte'), h.inner_text('body')[:300]); ok('et plus affichée comme notée', 'Oubliée' not in h.inner_text('.b'), h.inner_text('.b')); ok('erreurs', not err, err)
finally: s.stop() if hasattr(s, 'stop') else None
