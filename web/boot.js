// Lecture seule sur le web : relie l'appareil, déchiffre ici, puis lance la page de Folio.
(() => {
const te = new TextEncoder, td = new TextDecoder, AZ = '0123456789ABCDEFGHJKMNPQRSTVWXYZ', $ = s => document.querySelector(s);
const ls = { get: k => { try { return localStorage.getItem('folio.' + k) } catch { return null } }, set: (k, v) => { try { v == null ? localStorage.removeItem('folio.' + k) : localStorage.setItem('folio.' + k, v) } catch {} } };
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''), b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const norm = s => { const c = String(s).split('#').pop().toUpperCase().replace(/O/g, '0').replace(/[IL]/g, '1').replace(/[^0-9A-Z]/g, ''); return c.length == 26 && [...c].every(x => AZ.includes(x)) ? c : '' };
const nice = c => c.match(/.{1,5}/g).join('-');
const bytes = c => { const o = []; let v = 0, n = 0; for (const x of c) { v = v << 5 | AZ.indexOf(x); n += 5; if (n >= 8) { n -= 8; o.push(v >> n & 255); v &= (1 << n) - 1 } } return new Uint8Array(o.slice(0, 16)) };
const keys = async code => {
  const m = await crypto.subtle.importKey('raw', bytes(code), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']), d = l => crypto.subtle.sign('HMAC', m, te.encode('folio/1/' + l));
  return { k: await crypto.subtle.importKey('raw', await d('key'), 'AES-GCM', false, ['encrypt', 'decrypt']), sid: hex(await d('space')).slice(0, 32), r: hex(await d('read')).slice(0, 32), p: hex(await d('post')).slice(0, 32) };
};
// Demandes (cocher, ajouter) : chiffrées ici, déposées sur le serveur, faites par la tablette. Elles restent dans la file jusqu'à son retour.
const opSeal = async (k, o) => { const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: te.encode('op/' + o.id) }, k, te.encode(JSON.stringify(o)))); return btoa(String.fromCharCode(...iv, ...c)) };
const opOpen = async (k, id, v) => { const b = b64(v); return JSON.parse(td.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.subarray(0, 12), additionalData: te.encode('op/' + id) }, k, b.subarray(12)))) };
let box = [], posting = false; // box : [{ id, v, sent, at, o }]
// Vrai seulement si la file est vraiment écrite sur l'appareil
const keep = async () => { try { if (!await idb) return false; await tx('readwrite', (i, s) => s.put(box.map(({ id, v, sent, at }) => ({ id, v, sent, at })), 'q')); return true } catch { return false } };
// Message qui reste jusqu'à ce qu'on le ferme
const warn = (t, l = []) => { document.querySelector('.alerte')?.remove(); const w = document.createElement('div'), b = document.createElement('button'), p = document.createElement('p'); w.className = 'alerte'; w.setAttribute('role', 'alert'); p.textContent = [t, ...l].join('\n'); b.textContent = 'OK'; b.onclick = () => w.remove(); w.append(p, b); document.body.append(w) };
const LIFE = 30 * 864e5, late = q => q.at < Date.now() - LIFE;
const NOSAVE = () => RO.lang() == 'en' ? 'Not saved: this device refused to store it and there is no network. Your text is still here, try again.' : 'Pas enregistré : cet appareil refuse de le garder et il n’y a pas de réseau. Ton texte est toujours là, réessaie.';
const post = async () => {
  if (posting || !K) return; posting = true; const mine = K;
  try { for (const q of [...box]) { if (q.sent) continue; const r = await fetch('/api/op/' + mine.sid, { method: 'POST', headers: { Authorization: 'Bearer ' + mine.p, 'Content-Type': 'application/json' }, body: JSON.stringify({ id: q.id, v: q.v }) }); if (!r.ok || K != mine) break; q.sent = 1; await keep() } } catch { } finally { posting = false }
};
const open1 = async (k, id, v) => { const p = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: v.subarray(0, 12), additionalData: te.encode(id) }, k, v.subarray(12));
  return JSON.parse(await new Response(new Blob([p]).stream().pipeThrough(new DecompressionStream('deflate'))).text()) };
// Copie locale, chiffrée elle aussi : la page s'ouvre sans réseau
const idb = new Promise((ok, no) => { const r = indexedDB.open('folio', 1); r.onupgradeneeded = () => { r.result.createObjectStore('item'); r.result.createObjectStore('state') }; r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error) }).catch(() => null);
const tx = async (mode, f) => { const d = await idb; if (!d) return; return new Promise((ok, no) => { const t = d.transaction(['item', 'state'], mode); let v; f(t.objectStore('item'), t.objectStore('state'), x => v = x); t.oncomplete = () => ok(v); t.onerror = t.onabort = () => no(t.error) }) };
const readAll = () => tx('readonly', (i, s, set) => { const o = { items: new Map, st: null }; set(o); i.openCursor().onsuccess = e => { const c = e.target.result; if (c) { o.items.set(c.key, c.value); c.continue() } }; s.get('s').onsuccess = e => o.st = e.target.result; s.get('q').onsuccess = e => o.q = e.target.result || [] });

let K, items = new Map, plain = new Map, st = null, busy = false, net = 'wait', started = false;
const rec = () => [...plain.values()];
const decode = async ids => { const bad = []; await Promise.all(ids.map(async id => { try { plain.set(id, await open1(K.k, id, items.get(id))) } catch { bad.push(id) } })); if (bad.length) throw Error('illisible') };
class Gone extends Error {}
const pull = async () => {
  if (busy || !K) return false; busy = true; const mine = K; paintAt();
  try {
    let e = st?.e || '', cur = st?.cur || '', at, w, reset = false; const got = new Map;
    for (;;) {
      const r = await fetch(`/api/pull/${mine.sid}?e=${e}&since=${cur}`, { headers: { Authorization: 'Bearer ' + mine.r }, cache: 'no-store' }), j = await r.json().catch(() => ({}));
      if (r.status == 404 && j.gone) throw new Gone; if (!r.ok || !j.cur) throw Error('réseau');
      if (j.reset && (got.size || st)) { got.clear(); reset = true } else if (j.reset) reset = true;
      for (const [id, v] of j.items) got.set(id, v && b64(v)); e = j.e; cur = j.cur; at = j.at; w = !!j.w; if (!j.more) break;
    }
    if (K != mine) return false;
    // Tout est vérifié avant de remplacer ce qui est affiché
    const next = reset ? new Map : new Map(items), pl = reset ? new Map : new Map(plain);
    for (const [id, v] of got) if (v) { next.set(id, v); pl.set(id, await open1(mine.k, id, v)) } else { next.delete(id); pl.delete(id) }
    items = next; plain = pl; const had = st; st = { e, cur, at, w }; net = 'ok';
    await tx('readwrite', (i, s) => { if (reset) i.clear(); for (const [id, v] of got) v ? i.put(v, id) : i.delete(id); s.put(st, 's') }).catch(() => {});
    return got.size > 0 || reset || !had || had.w != w;
  } catch (x) { if (x instanceof Gone) throw x; net = 'off'; return false } finally { busy = false; paintAt() }
};
const forget = async () => { K = null; items.clear(); plain.clear(); st = null; box = []; ls.set('lien', null); ls.set('code', null); await tx('readwrite', (i, s) => { i.clear(); s.clear() }).catch(() => {}) };

const when = () => { if (!st?.at) return ''; const d = new Date(st.at), n = new Date, en = RO.lang() == 'en', h = d.toLocaleTimeString(en ? 'en-GB' : 'fr-FR', { hour: '2-digit', minute: '2-digit' }), j = d.toDateString() == n.toDateString() ? '' : (en ? 'on ' : 'le ') + d.toLocaleDateString(en ? 'en-GB' : 'fr-FR', { day: 'numeric', month: 'short' }) + ' ';
  return (en ? 'up to date ' : 'à jour ') + (j || !en ? j + (en ? 'at ' : 'à ') : 'at ') + h };
const paintAt = () => { for (const e of document.querySelectorAll('.maj')) { e.textContent = busy && !st ? '…' : (net == 'off' ? (RO.lang() == 'en' ? 'offline, ' : 'hors ligne, ') : '') + when() + (box.length ? `, ${box.length} ${RO.lang() == 'en' ? 'waiting' : 'en attente'}` : '') } };
// Le serveur garde la question en suspens et répond dès que la tablette a envoyé quelque chose. En secours : toutes les minutes.
let ear = null; const nap = t => new Promise(r => setTimeout(r, t));
const live = async () => {
  if (ear || !started) return; const me = ear = new AbortController; let miss = 0;
  while (ear == me && K && !document.hidden) {
    try { const seen = st?.at || 0, r = await fetch(`/api/wait/${K.sid}?at=${seen}`, { headers: { Authorization: 'Bearer ' + K.r }, cache: 'no-store', signal: me.signal }), j = await r.json(); if (r.status == 404) { await tick(); break } if (!r.ok) throw 0; miss = 0; if (j.at != seen) { await tick(); if (st?.at == seen) await nap(2000) } }
    catch { if (me.signal.aborted) break; await nap(Math.min(60000, 2000 * 2 ** miss++)) }
  }
  if (ear == me) ear = null;
};
const hush = () => { ear?.abort(); ear = null };
const tick = async () => { try { await post(); const fresh = await pull(); if (started && (fresh || net == 'ok' && box.some(late))) window.folio?.load(rec()) } catch (e) { if (e instanceof Gone) { await forget(); location.reload() } } };

// Ce qui reste utile en lecture : se déplacer, filtrer, chercher. Tout le reste est inerte ou retiré.
const GO = new Set(['bks', 'bkgo', 'go', 'back', 'hub', 'cutp', 'tf', 'nf', 'mf', 'nts', 'hbp', 'hbe', 'hbmo', 'open', 'jump', 'far', 'npage', 'popx', 'allnow', 'dallon', 'dalloff', 'hdn', 'bmon', 'ro', 'fnt', 'fna', 'fnc', 'fnw', 'fnu', 'fnm']), KEEP = new Set(['hck', 'chk', 'xchk', 'when', 'kind', 'rew', 'mtime']);
const ok = a => { const [f, ...r] = a.split('|'); if (GO.has(f)) return !(f == 'go' && (r[0] == 'inbox' || r[0] == 'tri')); if (f == 'rnote') return RO.canNote; if (f == 'rmove') return RO.canMove; if (f == 'rpri') return RO.canPri; if (f == 'hck') return RO.canHab; if (['chk', 'xchk', 'radd'].includes(f)) return RO.can && !((f == 'chk' || f == 'radd' && r[0] != 'b') && RO.api.book().arch); return f == 'pick' && ['filt', 'nfil', 'mfil'].includes(r[0]) || f == 'dpick' && r[0] == 'mv' || f == 'cfg' && r[0] == 'lang' };
// Nouvelle version du site : cherchée à chaque retour sur la page, posée sans déranger (jamais pendant une lecture ou une saisie)
const maj = {
  reg: null, ready: false, seen: Date.now(), last: Date.now(), want: false,
  free: () => !document.querySelector('.add') && !RO.api?.pop,
  go() { if (maj.ready && (maj.want || maj.free() && (document.hidden || Date.now() - maj.seen < 6000))) { maj.ready = false; location.reload() } },
  async start() { const sw = navigator.serviceWorker; if (!sw) return; let old = !!sw.controller; sw.addEventListener('controllerchange', () => { if (!old) { old = true; return } maj.ready = true; maj.go() }); try { maj.reg = await sw.register('sw.js') } catch { return }
    document.addEventListener('visibilitychange', () => { if (!document.hidden) { maj.seen = Date.now(); if (Date.now() - maj.last > 60000) { maj.last = Date.now(); maj.reg.update().catch(() => {}) } } maj.go() }) },
  async ask() { const say = (t, n) => { RO.vsaid = t; RO.api.render(); n && setTimeout(() => { RO.vsaid = ''; RO.api.render() }, n) }; if (maj.want) return; if (!maj.reg) return location.reload(); maj.want = true; say('Recherche…');
    try { if (!navigator.onLine) throw 0; await maj.reg.update() } catch { maj.want = false; return say('Pas de réseau', 3000) }
    if (maj.ready) return maj.go(); if (maj.reg.installing || maj.reg.waiting) { say('Mise à jour…'); setTimeout(() => location.reload(), 15000); return } maj.want = false; say('✓ À jour', 3000) },
};
const RO = window.FolioRO = {
  get can() { return !!st?.w }, get queue() { return box.map(q => q.o) },
  // Faites par la tablette : retirées. Trop vieilles : elle les refusera, alors on rend le texte au lieu de le faire disparaître
  settle(l) { const n = box.length, left = box.filter(q => !l.includes(q.id)), lost = left.filter(late); box = left.filter(q => !late(q)); if (box.length != n) { keep(); paintAt() }
    if (lost.length) warn(RO.lang() == 'en' ? 'Waited more than 30 days, the tablet never received:' : 'En attente depuis plus de 30 jours, jamais reçu par la tablette :', lost.map(q => '• ' + (q.o.t || (RO.lang() == 'en' ? 'a change' : 'une modification')))) },
  async put(o) { o = { id: hex(crypto.getRandomValues(new Uint8Array(16))), at: Date.now(), ...o }; const mine = K, v = await opSeal(mine.k, o); if (K != mine) return false; const q = { id: o.id, v, at: Date.now(), o }; box.push(q);
    // Rien ne s'affiche comme noté avant d'être gardé ici, ou à défaut reçu par le serveur
    if (!await keep()) { await post(); if (!q.sent) { box = box.filter(x => x != q); warn(NOSAVE()); return false } }
    if (K != mine) return false; RO.api.opDo(o, 1); RO.api.render(); paintAt(); post(); return true },
  chk(b, id) { const S = RO.api.S, i = RO.api.data(b)?.items.find(i => i.id == id); if (!i || i.pend == 2) return; RO.put({ a: 'chk', b, i: id, ...(i.o ? { o: i.o } : {}), on: !i.done, d: S.today }) },
  htab: () => !!ls.get('hbt'),
  // La police de la tablette, sauf si cet appareil en a choisi une autre
  font(w, k) { const n = w ? 'police-taches' : 'police', d = w ? 'caveat' : 'manrope', t = (w ? RO.api?.S.fw : RO.api?.S.fn) || ''; if (k !== undefined) ls.set(n, k == t ? null : k || d); const m = ls.get(n); return m ? m == d ? '' : m : t },
  keep: id => ls.set('carnet', id), kept: () => ls.get('carnet'),
  get canHab() { return RO.can && RO.api.S.cap >= 2 && !RO.api.book().arch },
  hck(b, h, d) { const x = RO.api.data(b)?.hab?.[h]; if (x) RO.put({ a: 'hab', b, h, d, on: !x.log[d] }) },
  get canPri() { return RO.can && RO.api.S.cap >= 4 && !RO.api.book().arch },
  pri(id) { const i = RO.api.S.items.find(i => i.id == id); if (!RO.canPri || !i || i.k != 't' || i.done || i.pend == 2) return; RO.put({ a: 'pri', b: RO.api.S.book, i: i.id, ...(i.o ? { o: i.o } : {}), on: !i.pri }) },
  get canMove() { return RO.can && RO.api.S.cap >= 3 && !RO.api.book().arch },
  // Quand et où, dans la même fenêtre : ce qu'on y voit est ce qu'on obtient
  move(id) {
    const { S, add, mon, qName, qOf, qRaw, esc, every, V, tr } = RO.api, i = S.items.find(i => i.id == id); if (!RO.canMove || !i || i.done || i.pend == 2) return;
    document.querySelector('.add')?.remove(); const b = S.book, T = S.today, t = i.k == 't', q0 = qOf(i), p0 = i.place || '', w = document.createElement('div'), W = 'W' + mon(T), D = [[T, 'Aujourd’hui'], [add(T, 1), 'Demain'], ...(t ? [[W, 'Cette semaine'], ['W' + add(mon(T), 7), 'Semaine prochaine']] : []), ['', 'Sans date']];
    const chip = (v, n, on, c = '') => `<label class="${c}"><input type="radio" name="q" value="${v}" ${on ? 'checked' : ''}><span>${n}</span></label>`, seen = D.some(x => x[0] == q0), nom = c => `${c} ${esc(S.names[c]?.t || '')}`;
    w.className = 'add'; w.innerHTML = `<div class="dim"></div><form class="sh" role="dialog" aria-modal="true"><h2>Déplacer</h2><fieldset><legend>Quand</legend>${seen ? '' : chip(q0, qName(q0), 1, 'sien')}${D.map(([v, n]) => chip(v, n, v == q0)).join('')}</fieldset>
      <label class="in"><b>Autre date</b><input type="date" name="j" min="${T}"></label>
      <label class="in"><b>Dans</b><select name="p"><option value="">Sans projet</option>${[...every('P'), ...every('B')].filter(c => !S.names[c].arch || c == p0).map(c => `<option value="${c}" ${c == p0 ? 'selected' : ''}>${nom(c)}</option>`).join('')}</select></label>
      ${p0 ? `<button type="button" class="ouvre">${p0[0] == 'P' ? 'Ouvrir le projet ›' : 'Ouvrir la liste ›'}</button>` : ''}
      <div class="go2"><button type="button" class="non">Annuler</button><button>Valider</button></div></form>`;
    const f = w.querySelector('form'), j = f.elements.j, o = w.querySelector('.ouvre');
    j.onchange = () => { const v = j.value; if (!/^\d{4}-\d\d-\d\d$/.test(v)) return; if (v < T) { j.value = ''; return } let r = [...f.querySelectorAll('[name=q]')].find(r => r.value == v); if (!r) { w.querySelector('.libre')?.remove(); f.querySelector('legend').insertAdjacentHTML('afterend', chip(v, qName(v), 0, 'libre')); r = w.querySelector('.libre input'); if (S.lang == 'en') tr(w) } r.checked = true };
    if (o) o.onclick = () => { w.remove(); RO.api.A.go(p0[0] == 'P' ? 'proj' : 'bl', p0); RO.api.render() };
    RO.show(w, f => { const q = f.elements.q.value, p = f.elements.p.value; if (q == q0 && p == p0) return; return RO.put({ a: 'move', b, i: i.id, ...(i.o ? { o: i.o } : {}), w: [qRaw(i), p0], ...(q != q0 ? { q } : {}), ...(p != p0 ? { p } : {}) }) });
  },
  get canNote() { return RO.can && RO.api.S.cap >= 1 && !RO.api.book().arch },
  note(k, id) {
    const S = RO.api.S, i = k == 'i' && S.items.find(i => i.id == id), m = k == 'm' && S.meets.find(m => m.id == id); if (!RO.canNote || !i && !m || RO.api.low(i ? 'i' + i.id : m.id)) return;
    document.querySelector('.add')?.remove(); const b = S.book, w = document.createElement('div'); w.className = 'add';
    w.innerHTML = `<div class="dim"></div><form class="sh" role="dialog" aria-modal="true"><h2>Note</h2><textarea name="t" maxlength="1000" rows="6" aria-label="Texte" required></textarea><div class="go2"><button type="button">Annuler</button><button>Ajouter</button></div></form>`;
    RO.show(w, f => RO.put({ a: 'note', b, ...(m ? { m: m.id } : { i: i.id, ...(i.o ? { o: i.o } : {}) }), t: f.elements.t.value.trim() }));
  },
  form(k, q, p) {
    document.querySelector('.add')?.remove(); const { S, add, mon, qName, esc, every } = RO.api, T = S.today, W = 'W' + mon(T), w = document.createElement('div'), D = [[T, 'Aujourd’hui'], [add(T, 1), 'Demain'], [W, 'Cette semaine'], ['', 'Sans date']];
    if (k == 'b') { w.className = 'add'; w.innerHTML = `<div class="dim"></div><form class="sh" role="dialog" aria-modal="true"><h2>Nouveau carnet</h2><input name="t" maxlength="40" autocomplete="off" enterkeyhint="done" aria-label="Nom" placeholder="Nom" required><div class="go2"><button type="button">Annuler</button><button>Créer</button></div></form>`; return RO.show(w, f => RO.put({ a: 'book', t: f.elements.t.value.trim() })) }
    k = ['t', 'd', 'n'].includes(k) ? k : 't'; q = q || ''; if (k != 't') { D.length = 2; q ||= T } if (!D.some(x => x[0] == q)) D.unshift([q, qName(q)]);
    w.className = 'add'; w.innerHTML = `<div class="dim"></div><form class="sh" role="dialog" aria-modal="true"><h2>${{ t: 'Nouvelle tâche', d: 'Nouvelle décision', n: 'Nouvelle note' }[k]}</h2><input name="t" maxlength="80" autocomplete="off" enterkeyhint="done" aria-label="Texte" required>
      <fieldset><legend>Quand</legend>${D.map(([v, t]) => `<label><input type="radio" name="q" value="${v}" ${v == q ? 'checked' : ''}><span>${t}</span></label>`).join('')}</fieldset>
      <label class="in"><b>Dans</b><select name="p"><option value="">Sans projet</option>${[...every('P'), ...every('B')].filter(c => !S.names[c].arch).map(c => `<option value="${c}" ${c == p ? 'selected' : ''}>${c} ${esc(S.names[c].t || '')}</option>`).join('')}</select></label>
      <div class="go2"><button type="button">Annuler</button><button>Ajouter</button></div></form>`;
    const b = S.book; RO.show(w, f => RO.put({ a: 'add', b, k, t: f.elements.t.value.trim(), q: f.elements.q.value, p: f.elements.p.value }));
  },
  show(w, go) {
    let busy = false; const f = w.querySelector('form'), bye = () => w.remove(); w.querySelector('.dim').onclick = (f.querySelector('.non') || f.querySelector('[type=button]')).onclick = bye; w.onkeydown = e => { if (e.key == 'Escape') bye() };
    f.onsubmit = e => { e.preventDefault(); if (busy || f.elements.t && !f.elements.t.value.trim()) return; busy = true; Promise.resolve(go(f)).then(r => { busy = false; if (r !== false) bye() }, () => { busy = false; warn(NOSAVE()) }) };
    if (RO.api.S.lang == 'en') RO.api.tr(w); document.body.append(w); (f.elements.t || f.querySelector('[name=q]:checked'))?.focus();
  },
  rec: [], lang: () => ls.get('lang') || (RO.api?.S.lang == 'en' ? 'en' : 'fr'), phone: () => innerWidth < 700,
  fit(S, d) { S.today = d; S.view = ['home', '']; S.back = []; S.tool = 'pen'; S.shelf ??= {}; if (S.books.find(b => b.id == S.book)?.arch) S.book = S.book; const l = ls.get('lang'); if (l) S.lang = l; S.hdn = !!ls.get('masquer'); return S },
  hide(on) { ls.set('masquer', on ? '1' : null) }, // tâches faites masquées : un choix par appareil, rien n’est envoyé
  may(f, r, pop) { if (f == 'cfg' && r[0] == 'lang') { ls.set('lang', r[1]); return true } if (ok([f, ...r].join('|'))) return true; return (f == 'choose' && pop?.t == 'pick' && ['filt', 'nfil', 'mfil'].includes(pop.f[0])) || (f == 'dset' && pop?.w == 'mv') },
  clean(dev) {
    // Les lignes vides restent, sans bouton : la page garde l'allure de la tablette
    for (const e of dev.querySelectorAll('.row.new')) {
      const n = (e.querySelector('[data-new]')?.dataset.new || '').split('|'), add = RO.can && !RO.api.book().arch && ['t', 'd', 'n'].includes(n[0]) && n.length == 3, a = 'radd|' + n.join('|');
      if (add) { e.innerHTML = `<button data-a="${a}" aria-label="Ajouter"><span class="bx ${n[0]}">+</span></button><button class="vide" data-a="${a}" tabindex="-1" aria-hidden="true"></button>`; e.classList.remove('mi') } else if (['all', 'meets', 'hab'].includes(RO.api.S.view[0])) e.remove(); else { e.replaceChildren(); e.setAttribute('aria-hidden', 'true') }
    }
    { const [v, id] = RO.api.S.view, k = { item: 'i', meet: 'm' }[v], z = k && dev.querySelector('.col svg.zone[data-z]'), h = z?.previousElementSibling; if (h?.tagName == 'H3' && RO.canNote && !RO.api.low(z.dataset.z)) h.insertAdjacentHTML('beforeend', `<button class="more" data-a="rnote|${k}|${id}">+ Écrire une note</button>`) }
    for (const e of dev.querySelectorAll('.nb,.mb,.wait')) e.remove(); { const q = dev.querySelector('.qk'); q?.previousElementSibling?.remove(); if (q && RO.can) q.outerHTML = `<div class="ps" style="margin-top:calc(6*var(--u))">${RO.api.pill('+ Ajouter une tâche', 'radd|t|' + RO.api.S.today + '|')}</div>`; else q?.remove() }
    for (const e of dev.querySelectorAll('.col [data-a],.rail [data-a]')) {
      const a = e.dataset.a, f = a.split('|')[0], t = e.textContent.trim();
      if (f == 'tog') { e.dataset.a = 'go|item|' + a.split('|')[1]; e.querySelector('.dot')?.remove(); continue }
      if (f == 'hsel') { e.replaceChildren(); e.removeAttribute('data-a'); continue }
      if (f == 'set' && a.split('|')[2] == 'pri' && RO.canPri) { const i = RO.api.S.items.find(i => i.id == a.split('|')[1]); if (i && !i.done && i.pend != 2) { e.dataset.a = 'rpri|' + i.id; continue } }
      if ((f == 'when' || f == 'pick' && a.split('|')[1] == 'item') && RO.canMove) { const i = RO.api.S.items.find(i => i.id == a.split('|').pop()); if (i && !i.done && i.pend != 2) { e.dataset.a = 'rmove|' + i.id; continue } }
      if (ok(a)) continue;
      const fact = KEEP.has(f) || f == 'rep' && !/^Répéter/.test(t) || f == 'dpick' && a.split('|')[1] == 'meet' || f == 'pick' && a.split('|')[1] == 'item' && !/^Nulle/.test(t) || f == 'set' && e.classList.contains('on');
      if (fact && !(f == 'mtime' && /^(Heure|heure)/.test(t)) && !(['rew', 'chk'].includes(f) && e.classList.contains('p'))) { e.removeAttribute('data-a'); e.classList.add('fixe'); for (const n of e.childNodes) if (n.nodeType == 3) n.data = n.data.replace(/[\s\u00a0]*▾/, '') }
      else if (f == 'mtime') { e.replaceChildren(); e.removeAttribute('data-a') } else e.remove();
    }
    for (const b of dev.querySelectorAll('.bar,.ps,.late header')) if (!b.textContent.trim()) b.remove();
    const pr = dev.querySelector('.pr3'); if (pr && !pr.querySelector('.row:not(.new)')) pr.remove(); // aucune priorité : pas de cadre vide
    for (const h of dev.querySelectorAll('.col h3')) { const n = h.nextElementSibling; if (!n || n.matches('h3')) h.insertAdjacentHTML('afterend', '<div class="empty">Rien ici.</div>') }
    const s = dev.querySelector('.sub'); if (s && /^Touche (une ligne|un rond)/.test(s.textContent)) { const t = s.querySelector('.hdp'); s.replaceChildren(...(t ? [t] : [])) } for (const e of dev.querySelectorAll('.empty')) if (/^Rien encore\./.test(e.textContent)) e.textContent = 'Rien ici.'; for (const e of dev.querySelectorAll('h3 span')) if (/^Un repère/.test(e.textContent)) e.textContent = '';
    dev.querySelector('.pg').insertAdjacentHTML('beforeend', '<span class="maj"></span>'); paintAt();
  },
  cfg() { const S = RO.api.S, p = RO.api.pill, code = ls.get('code') || ''; return `<section class="grp"><h3>Affichage</h3><div class="ln"><b>Langue</b><div class="ps">${p('Français', 'cfg|lang|fr', S.lang != 'en')}${p('English', 'cfg|lang|en', S.lang == 'en')}</div></div><div class="ln"><b>Police</b><div class="ps">${p('<span class="raw">' + RO.api.fname(RO.api.fnNow()) + '</span>&nbsp;›', 'go|pol|')}</div></div>${S.hbv ? `<div class="ln"><b>Habitudes</b><div class="ps">${p('Dans Tâches', 'ro|hb0', !RO.htab())}${p('Onglet en bas', 'ro|hb1', RO.htab())}</div></div>` : ''}</section>
    <section class="grp"><h3>Cet appareil</h3><div class="ln"><b>Version</b><div class="ps">${p(RO.vsaid || 'Mettre à jour', 'ro|maj')}<span class="raw vsn">VERSION_SITE</span></div></div><div class="ln"><b>Code</b><div class="raw code">${nice(code)}</div></div><div class="ln"><b></b><div class="ps">${p(RO.said || 'Copier le lien', 'ro|copy')}${p(RO.sure ? 'Confirmer' : 'Dissocier', 'ro|unlink')}</div></div><div class="empty">Ce code ouvre tous tes carnets synchronisés et permet d’y ajouter : ne le donne à personne.</div></section>` },
  async act(x) { if (x == 'maj') return maj.ask(); if (x == 'hb0' || x == 'hb1') { ls.set('hbt', x == 'hb1' ? 1 : null); return RO.api.render() } if (x == 'copy') { try { await navigator.clipboard.writeText(location.origin + '/#' + nice(ls.get('code'))); RO.said = 'Copié' } catch { RO.said = 'Copie impossible' } RO.api.render(); setTimeout(() => { RO.said = ''; RO.api.render() }, 2000) }
    if (x == 'unlink') { if (!RO.sure) { RO.sure = 1; setTimeout(() => { RO.sure = 0; RO.api.render() }, 4000); return } await forget(); ls.set('carnet', null); bare(); location.reload() } },
  page(dev, tr) { window.FolioPhone(dev, tr); paintAt() },
  en: { 'Version': 'Version', 'Mettre à jour': 'Update', 'Recherche…': 'Checking…', 'Mise à jour…': 'Updating…', 'Pas de réseau': 'No network', '✓ À jour': '✓ Up to date', 'Déplacer': 'Move', 'Autre date': 'Other date', 'Semaine prochaine': 'Next week', 'Valider': 'Save', 'Ouvrir le projet': 'Open the project', 'Ouvrir la liste': 'Open the list', 'Cet appareil': 'This device', 'Code': 'Code', 'Copier le lien': 'Copy the link', 'Copié': 'Copied', 'Copie impossible': 'Could not copy', 'Dissocier': 'Unlink', 'Confirmer': 'Confirm', 'Ce code ouvre tous tes carnets synchronisés : ne le donne à personne.': 'This code opens all your synced notebooks: do not give it to anyone.', 'Listes': 'Lists', 'Rien ce jour.': 'Nothing this day.', 'Carnets archivés': 'Archived notebooks', 'Priorité': 'Priority', 'Nouvelle tâche': 'New task', 'Nouvelle décision': 'New decision', 'Nouvelle note': 'New note', 'Note': 'Note', '+ Écrire une note': '+ Write a note', 'Jour': 'Day', 'Par date': 'By date', 'Souvent reportées': 'Often moved', 'Aucune tâche reportée plus d’une fois.': 'No task moved more than once.', 'Nouveau carnet': 'New notebook', 'Créer': 'Create', 'Nom': 'Name', 'Quand': 'When', 'Demain': 'Tomorrow', '+ Ajouter une tâche': '+ Add a task', 'Ce code ouvre tous tes carnets synchronisés et permet d’y ajouter : ne le donne à personne.': 'This code opens all your synced notebooks and can add to them: do not give it to anyone.', 'Archivés': 'Archived' }, rx: [],
};
const start = () => { started = true; RO.rec = rec(); document.documentElement.classList.add('app', 'ro'); $('#lien').remove(); $('main').hidden = false; const s = document.createElement('script'); s.src = 'app.js'; s.onload = paintAt; document.body.append(s);
  let ph = RO.phone(); addEventListener('resize', () => { if (RO.phone() != ph) { ph = !ph; RO.api?.render() } }); setInterval(() => document.hidden || tick(), 60000); setInterval(() => document.hidden || !box.length || tick(), 15000); addEventListener('online', () => { hush(); tick(); live() }); document.addEventListener('visibilitychange', () => { if (document.hidden) return hush(); tick(); live() }); live() };
const bare = () => history.replaceState(null, '', location.pathname);
const link = msg => { $('#lien').hidden = false; $('#dit').textContent = msg || '' };
const enter = async code => {
  $('#code').value = nice(code); link('Ouverture…'); K = await keys(code); $('#lien form').hidden = true;
  try { await pull() } catch { await forget(); $('#lien form').hidden = false; return link('Code inconnu. Vérifie-le sur la tablette, dans Réglages puis Synchro.') }
  if (net == 'off' && !st) { $('#lien form').hidden = false; return link('Pas de réseau. Réessaie dans un instant.') }
  ls.set('code', code); ls.set('vu', K.sid); if (location.hash) setTimeout(bare, 6e5); start(); post();
};
(async () => {
  maj.start();
  $('#lien form').addEventListener('submit', e => { e.preventDefault(); const c = norm($('#code').value); c ? enter(c) : link('Le code compte 26 lettres et chiffres.') });
  // Sur téléphone le code reste dix minutes dans l'adresse : l'aperçu du lecteur de QR et l'écran d'accueil ne partagent pas leur mémoire avec le navigateur
  addEventListener('hashchange', () => { if (norm(location.hash)) location.reload() });
  const h = norm(location.hash), old = ls.get('code'); ls.set('lien', null); if (location.hash && (!RO.phone() || h == old)) bare();
  // Un lien déjà utilisé ici ne relie pas une seconde fois : l'appareil a pu être dissocié, ou relié depuis avec un nouveau code
  if (h && h != old && (await keys(h)).sid != ls.get('vu')) { await forget(); return enter(h) }
  if (!old) { if (h) $('#code').value = nice(h); return link() }
  K = await keys(old); const c = await readAll().catch(() => null);
  if (c?.st && c.items.size) { items = c.items; for (const q of c.q) try { box.push({ ...q, o: await opOpen(K.k, q.id, q.v) }) } catch { } try { await decode([...items.keys()]); st = c.st; net = 'ok'; start(); return tick() } catch { items = new Map; plain = new Map; box = [] } }
  enter(old);
})();
})();
