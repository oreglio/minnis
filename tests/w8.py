# Priorité depuis le web : vraie page de la tablette (Android simulé) <-> vrai serveur <-> vrai navigateur
import sys, re, json, datetime as dt; from coffre import *; from playwright.sync_api import sync_playwright as P
from echecs import note
ok = lambda n, v, d='': note(n, v) or print('OK ' if v else 'ECHEC', n, '' if v else str(d)[:600], flush=True); err = []; T = str(dt.date.today()); ACT = "a=>{const b=document.createElement('button');b.dataset.a=a;document.body.append(b);b.click();b.remove()}"
STUB = """window.DB=new Map(JSON.parse(localStorage.db||'[]'));window.DONE=[];window.Folio=new Proxy({load:()=>JSON.stringify([...DB].map(([k,v])=>[k,JSON.parse(v)])),save:j=>{if(window.FAIL)return'plein';const c=JSON.parse(j);c.put.forEach(([k,v])=>DB.set(k,v));c.del.forEach(k=>DB.delete(k));localStorage.db=JSON.stringify([...DB]);return''},sync:()=>'',opsDone:l=>DONE.push(...JSON.parse(l))},{get:(t,k)=>k in t?t[k]:()=>''})"""
s = Serveur(sys.argv[1]); t = Tablette(s.url); t.open()
try:
  with P() as p:
    b = p.chromium.launch(channel='chrome')
    def new(w, h, init=None, **k):
        g = b.new_context(locale='fr-FR',viewport={'width': w, 'height': h}, **k).new_page(); g.set_default_timeout(5000); init and g.add_init_script(init); g.on('pageerror', lambda e: err.append(str(e))); g.on('dialog', lambda d: (err.append('ALERTE'), d.dismiss())); return g
    tab = new(1240, 1000, STUB); tab.goto(sys.argv[2]); tab.wait_for_timeout(300)
    db = lambda: tab.evaluate("()=>[...DB].map(([k,v])=>[k,JSON.parse(v)])"); items = lambda bk='c1': {v['id']: v for k, v in db() if k.startswith(bk + '/i/')}; tact = lambda a: tab.evaluate(ACT, a)
    it = lambda id, **k: [f'c1/i/{id}', {'id': id, 'k': 't', 'due': T, 'first': T, 'place': 'B01', 'e': [{'t': f'Ligne {id}', 'x': 0, 'y': 15, 's': 17}], **k}]
    tab.evaluate("l=>{Folio.save(JSON.stringify({put:l.map(([k,v])=>[k,JSON.stringify(v)]),del:[]}))}", [it(1), it(2), it(3, k='d'), it(4, done=T), it(5)]); tab.reload(); tab.wait_for_timeout(300)
    def up(door=True):  # ce que fait Sync.kt : envoyer l'état et les demandes faites
        full = [[k, {a: c for a, c in v.items() if a not in ('view', 'back', 'tool', 'today')} if k == 'meta' else v] for k, v in db()]; ack = tab.evaluate("()=>DONE.splice(0)"); return t.push(full, full=True, ack=ack, **({'p': t.door()} if door else {}))[0]
    def give(): l = t.ops(); l and tab.evaluate("l=>folio.ops(l)", l); return l
    up(); act = lambda g, a: (g.evaluate(ACT, a), g.wait_for_timeout(200)); poke = lambda g: (g.evaluate("()=>document.dispatchEvent(new Event('visibilitychange'))"), g.wait_for_timeout(600)); b1 = lambda g, id: g.locator(f'[data-a="rpri|{id}"]')
    for n, g in (('ordinateur', new(1240, 1000)), ('téléphone', new(390, 844, is_mobile=True, has_touch=True, device_scale_factor=2))):
        g.goto(s.url + '/#' + t.code); g.wait_for_selector('.ph,.pg'); g.wait_for_timeout(500); act(g, 'go|item|1'); ok(n + ' : bouton', b1(g, 1).count() == 1 and 'on' not in b1(g, 1).get_attribute('class').split()); b1(g, 1).click(); g.wait_for_timeout(300); ok(n + ' : tout de suite, en attente', 'on' in b1(g, 1).get_attribute('class').split() and 'attente' in g.inner_text('.maj'))
        r = b1(g, 1).bounding_box(); ok(n + ' : visible sans glisser', r['x'] + r['width'] <= g.viewport_size['width'], r); g.screenshot(path=n[0] + '8.png'); give(); ok(n + ' : sur la tablette', items()[1]['pri'] == 1 and 'pend' not in items()[1]); tact('go|day|' + T); ok(n + ' : dans les priorités de la tablette', tab.locator('.row [data-a="chk|1"]').count() == 1 and tab.evaluate("()=>{const h=document.querySelector('.pr3>b'),r=document.querySelector('[data-a=\"chk|1\"]'),x=[...document.querySelectorAll('h3')].find(h=>/^À faire/.test(h.textContent));return !!(h.compareDocumentPosition(r)&4)&&!!(r.compareDocumentPosition(x)&4)}")); up(); poke(g); ok(n + ' : confirmé', 'attente' not in g.inner_text('.maj') and 'on' in b1(g, 1).get_attribute('class').split()); act(g, 'go|day|' + T); g.screenshot(path=n[0] + '9.png'); ok(n + ' : Mes priorités', 'priorités' in g.inner_text('#dev'))
        act(g, 'go|item|1'); b1(g, 1).click(); g.wait_for_timeout(300); give(); ok(n + ' : retirée', not items()[1]['pri']); up(); poke(g); act(g, 'go|item|3'); ok(n + ' : pas pour une décision', b1(g, 3).count() == 0); act(g, 'go|item|4'); ok(n + ' : pas pour une tâche faite', b1(g, 4).count() == 0)
        act(g, 'go|item|2'); b1(g, 2).click(); g.wait_for_timeout(400); tact('set|2|pri|1'); tact('set|2|pri|'); give(); ok(n + ' : le choix plus récent de la tablette gagne', not items()[2]['pri'], items()[2]); up(); poke(g); ok(n + ' : et revient ici', 'on' not in b1(g, 2).get_attribute('class').split())
        act(g, 'cfg|lang|en'); act(g, 'go|item|1'); ok(n + ' : anglais', b1(g, 1).inner_text() == 'Priority', b1(g, 1).inner_text()); act(g, 'cfg|lang|fr')
        m = {k: v for k, v in db()}['meta']; t.push([['meta', {**{k: v for k, v in m.items() if k not in ('view', 'back', 'tool', 'today')}, 'cap': 3}]]); poke(g); act(g, 'go|item|1'); ok(n + ' : tablette pas à jour, pas de bouton', b1(g, 1).count() == 0); up(); poke(g)
    for o in ({'on': True, 'b': 'zz', 'i': 1}, {'on': True, 'b': 'c1', 'i': 999}, {'on': True, 'b': 'c1', 'i': 3}, {'b': 'c1', 'i': '__proto__', 'on': '<img>'}): t.ask({'id': secrets.token_hex(16), 'at': int(time.time() * 1000), 'a': 'pri', **o}, t.p)
    a0 = items(); give(); ok('demandes bizarres : sans effet', items() == a0)
    print('erreurs', err)
finally: s.stop()
