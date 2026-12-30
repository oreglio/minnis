# Snapshot of every web screen, to prove that a refactor changes nothing.
# instantane.py <site folder> <tablet page> <output.json> [phone|desktop], once before and once after, then compare the two files.
import sys, re, json, datetime as dt; from coffre import *; from playwright.sync_api import sync_playwright as P
SITE, PAGE, OUT = sys.argv[1:4]; ONLY = sys.argv[4:]; T = '2026-12-28'; NOW = dt.datetime(2026, 12, 28, 9, 41)
D = lambda k: str(dt.date(2026, 12, 28) + dt.timedelta(k)); e = lambda t: [{'t': t, 'x': 0, 'y': 15, 's': 17}]
ACT = "a=>{const b=document.createElement('button');b.dataset.a=a;document.body.append(b);b.click();b.remove()}"
INK = [{'p': [x for k in range(60) for x in (k * 5, 10 + (k % 2) * 9)], 'w': 1.2}]
HAB = {'h1': {'id': 'h1', 'e': e('Marcher'), 'days': [0, 1, 2, 3, 4, 5, 6], 'from': D(-100), 'to': None, 'log': {D(-1): 1, D(-2): 1, D(-5): 1, T: 1}},
       'h2': {'id': 'h2', 'e': e('Lire'), 'days': [1, 3], 'from': D(-40), 'to': None, 'log': {D(-7): 1}}}
clean = lambda h: re.sub(r'\d+\.\d+ \(\w{4}\)', 'V', re.sub(r'(<span class="maj">)[^<]*', r'\1', h))
snap, err, hits = {}, [], []; COV = os.environ.get('COV')
s = Serveur(SITE)
try:
  with P() as p:
    b = p.chromium.launch(channel='chrome')
    c0 = b.new_context(); c0.clock.set_fixed_time(NOW); g0 = c0.new_page(); g0.goto(PAGE); g0.wait_for_timeout(300); g0.evaluate(ACT, 'go|all|')
    base = json.loads(g0.evaluate("localStorage['folio-maquette-1']"))
    def state(cap, tab):
        j = json.loads(json.dumps(base)); j.update(hab=HAB, hbv=1, hbt=tab, today=T, cap=cap)
        it = j['items']; n = max(i['id'] for i in it)
        it += [{'id': n + 1, 'k': 't', 'e': e('Relancer'), 'due': D(-3), 'first': D(-20), 'place': 'B01'}, {'id': n + 2, 'k': 't', 'e': e('Payer'), 'due': T, 'first': T, 'pri': 1, 'place': ''},
               {'id': n + 3, 'k': 't', 'e': e('Ranger'), 'due': T, 'first': T, 'done': T, 'place': 'P01'}, {'id': n + 4, 'k': 't', 'e': e('Trier'), 'due': None, 'w': D(0), 'first': D(-14), 'place': ''},
               {'id': n + 5, 'k': 't', 'e': e('Arroser'), 'due': T, 'first': T, 'rep': {'k': 'd', 'a': T}, 'place': ''}, {'id': n + 6, 'k': 'd', 'e': e('On garde le lundi'), 'due': T, 'first': T, 'place': 'P01'},
               {'id': n + 7, 'k': 'd', 'e': e('Vu'), 'due': T, 'first': T, 'done': T, 'place': ''}, {'id': n + 8, 'k': 't', 'e': INK, 'due': T, 'first': T, 'place': '', 'aa': 1, 'links': [{'e': e('Suite')}]}]
        j.setdefault('ocr', {})[f'i{n + 8}'] = {'t': 'lu', 'h': 0}
        for k in ('B', 'P'):
            l = [c for c in j['names'] if c[0] == k]
            if len(l) > 1: j['names'][l[-1]]['arch'] = 1
        if len(j['books']) > 1: next(x for x in reversed(j['books']) if x['id'] != j['book'])['arch'] = 1
        return j
    def shoot(g, key): snap[key] = clean(g.evaluate("()=>document.body.innerHTML"))
    def tour(g, tag, j):
        V = [f'go|day|{D(k)}' for k in (-200, -9, -1, 0, 1, 5, 200)] + [f'go|{v}|{D(k)}' for v in ('week', 'rev') for k in (-203, -7, 0, 7, 203)] + ['go|cal|2026-12-01', 'go|cal|2027-01-01', 'hub|B', 'hub|P', 'hub|Ba', 'hub|Pa', 'go|all|', 'go|all|rep', 'go|hab|', 'go|hab|w' + D(-7), 'go|hab|m2026-12-01', 'go|habit|h1', 'go|habit|h1~2026-11-01', 'go|habit|h2', 'go|habit|h9', 'go|hab|w' + D(-203), 'go|hab|m2026-05-01',
             'go|notes|', 'nf|f|m', 'nf|f|t', 'nf|f|d', 'nf|f|p', 'nf|f|all', 'go|meets|', 'go|find|', 'go|pol|', 'go|cfg|', 'go|books|', 'go|home|', 'go|inbox|', 'go|list|' + T]
        V += [f"go|{'bl' if k[0] == 'B' else 'proj'}|{k}" for k in j['names'] if k[0] in 'BP'] + [f"go|meet|{m['id']}" for m in j['meets'][:8]] + [f"go|item|{i['id']}" for i in j['items'][:14] + j['items'][-8:]] + [f"go|note|i{j['items'][0]['id']}", 'go|item|99999']
        for a in V: g.evaluate(ACT, a); shoot(g, f'{tag} {a}')
        for i in [i for i in j['items'] if i.get('links') or i.get('src') or i.get('rep') or i.get('done') or i.get('h')][:12]: g.evaluate(ACT, f"go|item|{i['id']}"); shoot(g, f"{tag} rich {i['id']}")
        g.evaluate(ACT, 'go|find|')
        if g.locator('#q').count(): g.fill('#q', 'a'); g.wait_for_timeout(60); shoot(g, f'{tag} search'); g.fill('#q', '')
        if g.locator('[data-s="1"]').count():
            for q in ('[data-s="1"]', '[data-s="2"]'):
                if g.evaluate("q=>{const x=document.querySelector(q);x?.click();return !!x}", q): shoot(g, f'{tag} sheet {q}')
            g.evaluate("()=>document.querySelector('.dim')?.click()")
    def empty(g, tag, book):
        g.evaluate(ACT, 'open|' + book)
        for a in ['go|day|' + T, 'go|day|' + D(-3), 'go|week|' + T, 'go|rev|' + T, 'go|cal|' + T, 'hub|B', 'hub|P', 'hub|Ba', 'go|all|', 'go|all|rep', 'go|hab|', 'go|hab|m2026-12-01', 'go|notes|', 'go|meets|', 'go|bl|B01', 'go|proj|P01']: g.evaluate(ACT, a); shoot(g, f'{tag} book {book} {a}')
        g.evaluate(ACT, 'open|c1')
    def forms(g, tag, j):
        n = j['items'][-8]['id']; m = j['meets'][0]['id']; g.evaluate(ACT, 'go|day|' + T)
        for a in ('radd|t||', f'radd|t|{T}|B01', 'radd|d||', 'radd|n||', f'radd|t|{D(40)}|', 'radd|b', f'rmove|{n}', f'rmove|{n + 3}', f'rnote|i|{n}', f'rnote|m|{m}'):
            g.evaluate(ACT, a); shoot(g, f'{tag} form {a}'); g.evaluate("()=>document.querySelector('.add')?.remove()")
        g.evaluate(ACT, f'rmove|{n + 3}')
        if g.locator('.add').count(): g.locator('.add [name=q]').nth(1).check(force=True); g.select_option('.add [name=p]', 'B01'); g.locator('.add form button').last.click(); g.wait_for_timeout(150); shoot(g, f'{tag} do move')
        g.evaluate(ACT, f'rnote|i|{n}')
        if g.locator('.add textarea').count(): g.fill('.add textarea', 'Une note'); g.locator('.add form button').last.click(); g.wait_for_timeout(150); g.evaluate(ACT, f'go|item|{n}'); shoot(g, f'{tag} do note'); g.evaluate(ACT, 'go|day|' + T)
        for a in (f'chk|{n}', f'rpri|{n + 3}', f'hck|h2|{T}', 'hdn'): g.evaluate(ACT, a); g.wait_for_timeout(120); shoot(g, f'{tag} do {a}')
        g.evaluate(ACT, 'radd|t||'); g.fill('.add [name=t]', 'Écrit ici'); g.locator('.add form button').last.click(); g.wait_for_timeout(200); shoot(g, f'{tag} do add')
        g.evaluate(ACT, 'radd|b')
        if g.locator('.add').count(): g.fill('.add [name=t]', 'Neuf'); g.locator('.add form button').last.click(); g.wait_for_timeout(200); g.evaluate("()=>document.querySelector('[data-s=\"1\"]')?.click()"); shoot(g, f'{tag} do book')
        for a in ('go|day|' + T, f'go|item|{n}', 'go|all|', 'go|week|' + T, 'go|hab|'): g.evaluate(ACT, a); shoot(g, f'{tag} pending {a}')
        snap[f'{tag} queue'] = json.dumps(g.evaluate("()=>FolioRO.queue.map(({id,at,...o})=>o)"), sort_keys=True)
    for name, opt in (('phone', {'viewport': {'width': 390, 'height': 844}}), ('desktop', {'viewport': {'width': 1240, 'height': 1000}})):
        if ONLY and name not in ONLY: continue
        for cap, tab, door in ((9, 1, 1), (9, 0, 1), (0, 0, 1), (9, 0, 0)):
            j = state(cap, tab); t = Tablette(s.url, bytes(range(16))[::-1][:15] + bytes([cap * 4 + tab * 2 + door + (100 if name == 'phone' else 0)])); t.open(); t.push(rec(j), full=True, **({'p': t.door()} if door else {}))
            c = b.new_context(**opt); c.clock.set_fixed_time(NOW); g = c.new_page(); g.set_default_timeout(6000); g.on('pageerror', lambda x: err.append(str(x)))
            if COV: cdp = c.new_cdp_session(g); cdp.send('Profiler.enable'); cdp.send('Profiler.startPreciseCoverage', {'callCount': False, 'detailed': True})
            g.goto(s.url); g.wait_for_selector('#lien form'); g.wait_for_timeout(150); shoot(g, f'{name} link')
            g.goto('about:blank'); g.goto(s.url + '/#' + t.code); g.wait_for_selector('.ph,.pg'); g.wait_for_timeout(400)
            if tab: g.evaluate(ACT, 'ro|hb1')
            for lang in ('fr', 'en'):
                tag = f'{name} cap{cap} tab{tab} door{door} {lang}'; g.evaluate(ACT, 'cfg|lang|' + lang); g.wait_for_timeout(50); tour(g, tag, j); [empty(g, tag, x['id']) for x in j['books'] if x['id'] != j['book']]
                if door and lang == 'en' or cap == 0: forms(g, tag, j)
            if tab:
                g.evaluate(ACT, 'cfg|lang|fr'); forms(g, f'{name} fr again', j)
            if COV: hits.extend(x for x in cdp.send('Profiler.takePreciseCoverage')['result'] if x['url'].endswith(('boot.js', 'phone.js')))
            c.close()
finally: s.stop()
if COV:  # What no screen reached: a change there would go unseen
    json.dump(hits, open(COV + '-' + '-'.join(ONLY) + '.json', 'w'))
json.dump(snap, open(OUT, 'w'), ensure_ascii=False, indent=0); print(len(snap), 'screens,', sum(map(len, snap.values())) // 1024, 'KB, errors', err[:5])
