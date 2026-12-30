# Lecture sur ordinateur et téléphone : lien, exactitude, lecture seule, hors ligne, mises à jour, anglais
import sys, re, json; from coffre import *; from playwright.sync_api import sync_playwright as P
from echecs import note
ok = lambda n, v, d='': note(n, v) or print('OK ' if v else 'ECHEC', n, '' if v else str(d)[:700]); err = []
s = Serveur(sys.argv[1]); t = Tablette(s.url); t.open(); B = sys.argv[2]
try:
  with P() as p:
    b = p.chromium.launch(channel='chrome')
    g = b.new_context(viewport={'width': 1240, 'height': 1000}).new_page(); g.goto(B); g.wait_for_timeout(500)
    g.clock.install() if 0 else None
    # La démo est datée du 28/12/2026 : on décale tout sur la vraie date pour que « aujourd'hui » soit plein
    S = g.evaluate("()=>JSON.parse(localStorage.getItem('folio-maquette-1'))"); import datetime as dt
    D = (dt.date.today() - dt.date(2026, 12, 28)).days; mv = lambda o: json.loads(re.sub(r'\d{4}-\d\d-\d\d', lambda m: str(dt.date.fromisoformat(m[0]) + dt.timedelta(D)), json.dumps(o))); S = mv(S); T = str(dt.date.today())
    line = lambda y, n: [{'i': 900 + j, 'p': [20 + j * 30, y, 30 + j * 30, y + 14, 40 + j * 30, y - 3]} for j in range(n)]
    S['zones']['m1'] = S['zones'].get('m1', []) + line(700, 6); S['zones']['P01'] = line(40, 250); R = rec(S); t.push(R)
    def new(w, h, **k):
        c = b.new_context(viewport={'width': w, 'height': h}, **k); g = c.new_page(); g.set_default_timeout(5000); g.on('pageerror', lambda e: err.append(str(e))); g.on('console', lambda m: m.type == 'error' and '404' not in m.text and 'INTERNET' not in m.text and 'Failed to load' not in m.text and err.append(m.text)); return g
    g = new(1240, 1000); g.goto(s.url); g.wait_for_selector('#code'); ok('demande le code', True); g.fill('#code', 'ABC'); g.click('#lien button'); ok('code trop court', '26' in g.inner_text('#dit'))
    g.fill('#code', code(b'0' * 16)); g.click('#lien button'); g.wait_for_function("()=>/inconnu/.test(document.querySelector('#dit').textContent)"); ok('code inconnu dit clairement', True)
    c = '-'.join(re.findall('.{1,5}', t.code)); g.fill('#code', c.lower().replace('0', 'o').replace('1', 'l')); g.click('#lien button'); g.wait_for_selector('.pg'); ok('relié au clavier, minuscules et o/0 compris', True)
    st = lambda: g.evaluate("()=>{const S=FolioRO.app.state;return JSON.parse(JSON.stringify({i:S.items,m:S.meets,z:S.zones,n:S.names,sh:S.shelf,b:S.books}))}")
    x = st(); key = lambda l: sorted(l, key=lambda i: str(i['id'])); ok('chaque tâche, réunion, trait identique à la tablette', key(x['i']) == key(S['items']) and key(x['m']) == key(S['meets']) and x['z'] == S['zones'] and x['n'] == S['names'] and key(x['sh']['c2']['items']) == key(S['shelf']['c2']['items']))
    ok('à jour affiché', re.search(r'à jour à \d\d:\d\d', g.inner_text('.maj')), g.inner_text('.maj')); g.locator('#dev').screenshot(path='web_home.png')
    M = str(dt.date.today() - dt.timedelta(dt.date.today().weekday())); V = [('home', ''), ('day', T), ('list', T), ('week', M), ('rev', M), ('cal', T), ('all', ''), ('notes', ''), ('find', ''), ('books', ''), ('hub', 'B'), ('hub', 'P'), ('bl', 'B01'), ('proj', 'P01'), ('proj', 'P02'), ('meet', 'm1'), ('note', 'm1~2'), ('item', '5'), ('item', '2'), ('cfg', '')]
    ACT = "a=>{const b=document.createElement('button');b.dataset.a=a;document.body.append(b);b.click();b.remove()}"; act = lambda a: g.evaluate(ACT, a)
    BAD = re.compile(r'^(mvto|pk|set|bulk|name|arch|barch|del|line|kset|rew|file|keep|plan|unplan|mv$|hsel|hdel|tool|undo|chk|xchk|tog|tri|pio|addt|edit|next|reset)')
    before = json.dumps(st()); left = []
    for v in V:
        act('go|' + '|'.join(v)); l = g.evaluate("()=>[...document.querySelectorAll('#dev [data-a]')].map(e=>e.dataset.a)"); left += [(v, q) for q in l if BAD.match(q.split('|')[0])]
        if v[0] in ('day', 'meet', 'cfg', 'all', 'item'): g.locator('#dev').screenshot(path=f'web_{v[0]}.png')
        for a in ('chk|2', 'chk|5', 'del|2', 'kset|2|n', 'set|2|pri|1', 'undo', 'arch|P01', 'barch|c1', 'bulk|x', 'reset', 'keepall', 'cfg|rh|28', 'radd|t||', 'xchk|c2|201', 'choose|P01', 'hdelok', 'mvto|day|' + T, 'newbook|x', 'constructor'): act(a)
        q = g.locator('#dev').bounding_box(); g.mouse.move(q['x'] + 200, q['y'] + 400); g.mouse.down(); g.mouse.move(q['x'] + 320, q['y'] + 430, steps=4); g.mouse.up()
    # Liste sur deux colonnes : mêmes lignes que sur la tablette, vides comprises
    n = lambda q: q.evaluate("()=>[...document.querySelectorAll('#dev .b2>.row')].map(e=>{const r=e.getBoundingClientRect(),p=document.querySelector('.pg').getBoundingClientRect();return[Math.round((r.x-p.x)/p.width*100),Math.round((r.y-p.y)/p.width*100)]})")
    tab = b.new_page(viewport={'width': 1240, 'height': 1000}); tab.goto(B); tab.evaluate("s=>localStorage.setItem('folio-maquette-1',s)", json.dumps({**S, 'b2': 1, 'view': ['bl', 'B01']})); tab.reload(); tab.wait_for_selector('.b2'); g.evaluate("()=>{FolioRO.app.state.b2=1}"); act('go|bl|B01'); ok('deux colonnes pleines comme sur la tablette', len(n(g)) > 10 and n(g) == n(tab), (n(g), n(tab))); g.locator('#dev').screenshot(path='web_bl.png'); g.evaluate("()=>{FolioRO.app.state.b2=0}"); before = json.dumps(st())
    ok('aucun bouton qui modifie', not left, left[:10]); ok('rien ne peut changer', json.dumps(st()) == before)
    # Mise à jour en direct, sans perdre sa page
    act('go|proj|P02'); S['items'][0]['done'] = T; i2 = [i for i in S['items'] if i.get('place') == 'P02'][-1]; t.push([[f"c1/i/{S['items'][0]['id']}", S['items'][0]]], [f"c1/i/{i2['id']}"]); g.evaluate("()=>document.dispatchEvent(new Event('visibilitychange'))"); g.wait_for_timeout(700)
    x = st(); ok('mise à jour reçue, page gardée', [i for i in x['i'] if i['id'] == S['items'][0]['id']][0].get('done') == T and not any(i['id'] == i2['id'] for i in x['i']) and g.evaluate("FolioRO.app.state.view[1]") == 'P02')
    act('go|item|' + str(S['items'][3]['id'])); t.push([], [f"c1/i/{S['items'][3]['id']}"]); g.evaluate("()=>document.dispatchEvent(new Event('visibilitychange'))"); g.wait_for_timeout(500); ok('fiche ouverte puis supprimée : pas de panne', g.locator('.pg').count() == 1)
    act('open|c2'); act('cfg|lang|en'); ok('anglais', 'Today' in g.inner_text('#dev') and 'up to date' in g.inner_text('.maj'), g.inner_text('.maj')); g.wait_for_timeout(500); g.context.set_offline(True); g.reload(); g.wait_for_selector('.pg'); g.wait_for_timeout(500); ok('hors ligne : la page s’ouvre avec tout, et le dit', g.evaluate("FolioRO.app.state.items.length") > 0 and 'offline' in g.inner_text('.maj'), g.inner_text('.maj')); g.context.set_offline(False)
    # Rien en clair dans le navigateur, hors du code
    ok('copie locale chiffrée', g.evaluate("""()=>new Promise(k=>{const r=indexedDB.open('folio');r.onsuccess=()=>{r.result.transaction('item').objectStore('item').getAll().onsuccess=e=>k(e.target.result.length>20&&e.target.result.every(v=>v instanceof Uint8Array))}})"""))
    # Téléphone, par le lien du QR code
    g = new(390, 844, device_scale_factor=2, is_mobile=True, has_touch=True); g.goto(s.url + '/#' + c); g.wait_for_selector('.ph'); ok('téléphone relié par le lien', True)
    u = g.url; q = new(390, 844, is_mobile=True, has_touch=True); q.goto(u); q.wait_for_selector('.ph'); ok('aperçu puis autre navigateur, ou écran d’accueil : relié aussi', t.code in u.replace('-', '') and 'start_url' not in q.evaluate("()=>fetch('app.webmanifest').then(r=>r.text())"))
    q.evaluate("()=>{FolioRO.runSetting('unlink');FolioRO.runSetting('unlink')}"); q.wait_for_selector('#lien:not([hidden])'); ok('dissocié : ne se relie pas tout seul', '#' not in q.url); q.goto('about:blank'); q.goto(u); q.wait_for_selector('#lien:not([hidden])'); q.wait_for_timeout(300); ok('ancien lien rouvert : champ rempli, à valider', q.input_value('#code') == c and q.locator('.ph').count() == 0); q.click('#lien button'); q.wait_for_selector('.ph')
    q = new(390, 844, is_mobile=True, has_touch=True); q.goto(s.url); q.wait_for_selector('#code'); q.evaluate("h=>{location.hash=h}", t.code); q.wait_for_selector('.ph'); ok('page déjà ouverte, lien sans tirets : relié', True)
    q = new(390, 844, is_mobile=True, has_touch=True); q.goto(s.url + '/#' + code(b'1' * 16)); q.wait_for_function("()=>/inconnu/.test(document.querySelector('#dit').textContent)"); ok('lien périmé : champ rempli et raison', len(q.input_value('#code')) == 31)
    q = new(1240, 1000); q.goto(s.url + '/#' + t.code); q.wait_for_selector('.pg'); ok('ordinateur : code retiré de l’adresse', '#' not in q.url)
    wide = []; left = []; fr = re.compile('undefined|NaN|null|\\[object')
    for lang in ('fr', 'en'):
        act('cfg|lang|' + lang)
        for v in V + [('hub', 'Ba'), ('note', 'rev' + M + '~1'), ('item', '3')]:
            act('go|' + '|'.join(v)); g.wait_for_timeout(30); o = g.evaluate("()=>document.documentElement.scrollWidth-innerWidth"); o > 0 and wide.append((v, o)); tx = g.inner_text('#dev'); fr.search(tx) and wide.append((v, fr.search(tx)[0])); left += [(v, q) for q in g.evaluate("()=>[...document.querySelectorAll('#dev [data-a]')].map(e=>e.dataset.a)") if BAD.match(q.split('|')[0])]
            if lang == 'en': m = re.findall(r'\b(?:Aujourd|Semaine|Listes|Toutes|Projets|Tâches?|Réunions?|ouvertes?|Notes libres|Rien|Aucune|Retour|Archives \d|faites?|Déjà|Plus tard|Sans date|Terminé)\b[^\n]*', tx); m and left.append((v, m[:3]))
            elif v[0] in ('day', 'week', 'cal', 'notes', 'proj', 'meet', 'item', 'hub', 'cfg', 'find', 'all'): g.screenshot(path=f'tel_{v[0]}.png')
            if v[0] == 'books': g.click('.dim', position={'x': 20, 'y': 20})
    ok('téléphone : tient en largeur', not wide, wide[:8]); ok('téléphone : rien qui modifie, tout traduit', not left, left[:12]); act('cfg|lang|fr'); act('go|day|' + T)
    g.locator('header button').first.tap(); g.wait_for_timeout(100); g.screenshot(path='tel_carnets.png'); g.locator('.cb', has_text='Perso').tap(); ok('changer de carnet', 'Perso' in g.inner_text('header') and g.locator('.sh').count() == 0); g.locator('nav >> text=Projets').tap(); ok('listes de ce carnet', 'Déménagement' in g.inner_text('.b'))
    g.locator('.cd').first.tap(); g.locator('.r').first.tap(); g.locator('.up').tap(); ok('retour', 'Déménagement' in g.inner_text('.b')); g.set_viewport_size({'width': 900, 'height': 1000}); g.wait_for_timeout(200); ok('grand écran : page de la tablette', g.locator('.pg').count() == 1)
    VA = "a=>{const b=document.createElement('button');b.dataset.a=a;document.body.append(b);b.click();b.remove()}"; g.evaluate(VA, 'go|day|' + T); g.wait_for_timeout(150); z = g.evaluate("[document.querySelectorAll('.strip').length,document.querySelectorAll('.pr3').length,document.querySelectorAll('.pr3 .row:not(.new)').length]"); ok('grand écran : pas de cadre de priorités vide', z[0] == 1 and bool(z[1]) == bool(z[2]), z); print('cadre', z); g.screenshot(path='gd.png')
    g.set_viewport_size({'width': 390, 'height': 844}); g.wait_for_timeout(200)
    # Code changé sur la tablette : l'appareil perd l'accès et oublie tout
    t.req('DELETE', '/api/s/' + t.sid, Authorization='Bearer ' + t.w); g.evaluate("()=>document.dispatchEvent(new Event('visibilitychange'))"); g.wait_for_selector('#lien:not([hidden])'); g.wait_for_timeout(300); ok('appareil coupé : tout est oublié', g.evaluate("()=>localStorage.getItem('folio.code')") is None and g.evaluate("()=>new Promise(k=>{const r=indexedDB.open('folio');r.onsuccess=()=>{r.result.transaction('item').objectStore('item').count().onsuccess=e=>k(e.target.result)}})") == 0)
    print('erreurs', err)
finally: s.stop()
