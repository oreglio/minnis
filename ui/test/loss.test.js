// Une perte de données par essai : chacune a été reproduite un jour (docs/REVUE-ADVERSE.md, le numéro est entre parenthèses).
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { disk, stored, storedKeys } from './tablet.js';

const { newNotebook, task, TODAY } = await import('./state.js');
const { registerActions } = await import('../src/actions/index.js');
const { actions } = await import('../src/actions/registry.js');
const { recoverDrafts, flushDrafts } = await import('../src/input/drafts.js');
const { saveUndoPoint } = await import('../src/state/history.js');
const { session } = await import('../src/state/session.js');
const store = await import('../src/state/store.js');
const { appliedOperations, applyOperation } = await import('../src/sync/operations.js');
const { setDone } = await import('../src/tasks/schedule.js');
const { signatureOf } = await import('../src/ink/strokes.js');

registerActions();
const ink = (x = 0) => [{ p: [x, 0, x + 30, 20, x + 60, 0] }];
const id = letter => letter.repeat(32);
const op = (letter, fields) => ({ id: id(letter), at: Date.now(), b: 'c1', ...fields });
// Ce qui est en base est exactement ce qui est à l’écran
const assertStored = () => {
  for (const book of store.state.books) {
    const data = store.notebookData(book.id);
    for (const [type, list] of [
      ['i', data.items],
      ['m', data.meets],
    ]) {
      assert.deepEqual(
        storedKeys(`${book.id}/${type}/`),
        list.map(row => `${book.id}/${type}/${row.id}`).sort(),
      );
      for (const row of list)
        assert.deepEqual(stored(`${book.id}/${type}/${row.id}`), JSON.parse(JSON.stringify(row)));
    }
  }
};
const reopen = () => {
  session.drafts = {};
  store.replaceState(store.unpackRecords(JSON.parse(globalThis.Folio.load())));
  store.fillMissingFields();
  recoverDrafts();
  return store.state;
};
let state;
beforeEach(() => {
  disk.records.clear();
  disk.failing = false;
  store.savedRecords.clear();
  appliedOperations.length = 0;
  Object.assign(session, { drafts: {}, history: [], popup: null, eraseNotice: null });
  state = newNotebook();
  store.save();
});

test('un trait est gardé dès que le stylet se lève (01)', () => {
  session.drafts = { 0: { to: `t|${TODAY}|`, e: ink() } };
  store.saveDrafts();
  // coupure ici : la ligne n’existe pas encore
  assert.equal(storedKeys('c1/i/').length, 0);
  const after = reopen();
  assert.equal(after.items.length, 1);
  assert.deepEqual(after.items[0].e, ink());
  assert.equal(after.items[0].due, TODAY);
  store.save();
  assert.equal(stored('draft'), undefined);
  assert.equal(reopen().items.length, 1);
});

test('une note rapide pas encore « gardée » survit aussi (01)', () => {
  session.drafts = { 0: { to: 'q||', e: ink() } };
  store.saveDrafts();
  assert.deepEqual(
    reopen().inbox.map(e => e.e),
    [ink()],
  );
});

test('une ligne devenue tâche et son brouillon changent ensemble (01)', () => {
  session.drafts = { 0: { to: `t|${TODAY}|`, e: ink() } };
  store.saveDrafts();
  flushDrafts();
  disk.failing = true;
  store.save();
  assert.ok(stored('draft'), 'écriture refusée : le brouillon reste');
  disk.failing = false;
  store.save();
  assert.equal(stored('draft'), undefined);
  assert.equal(storedKeys('c1/i/').length, 1);
});

test('décocher ne retire la suivante que si elle est intacte (02)', () => {
  for (const [name, touch, kept] of [
    ['intacte', () => {}, false],
    ['réécrite', n => (n.e = ink(5)), true],
    ['rangée', n => (n.place = 'P01'), true],
    ['prioritaire', n => (n.pri = 1), true],
    ['annotée', n => (state.zones['i' + n.id] = ink()), true],
  ]) {
    const item = task(1, { due: TODAY, first: TODAY, e: ink(), rep: { k: 'd', a: TODAY } });
    state.items = [item];
    setDone(state, item, true);
    touch(state.items[1]);
    setDone(state, item, false);
    assert.equal(state.items.length, kept ? 2 : 1, name);
  }
});

test('annuler ne perd pas une note reçue du téléphone (04)', () => {
  saveUndoPoint();
  state.items.push(task(101));
  state.n = 101;
  const note = op('a', { a: 'note', i: 101, t: 'Prix < 50 € et "A" > B' });
  assert.equal(applyOperation(note), 'done');
  appliedOperations.push(note);
  actions.undo();
  assert.equal(store.state.items.length, 0);
  assert.equal(store.state.inbox[0].e[0].t, note.t);
});

test('annuler ne redonne jamais un numéro déjà servi (11)', () => {
  saveUndoPoint();
  const last = (state.n += 5);
  actions.undo();
  assert.ok(store.state.n >= last);
});

test('déplacer une habitude vers la copie du carnet garde les deux historiques (05)', () => {
  const habit = log => ({ id: 'h42', e: ink(), days: [1], from: TODAY, to: null, log });
  state.hab = { h42: habit({ '2026-12-28': 1 }) };
  state.shelf.c2.hab = { h42: habit({ [TODAY]: 1 }) };
  session.popup = { t: 'hbto', id: 'h42' };
  actions.hbmv('c2', 'm');
  const logs = Object.entries(state.shelf.c2.hab).map(([k, h]) => [k == h.id, h.log]);
  assert.deepEqual(logs, [
    [true, { [TODAY]: 1 }],
    [true, { '2026-12-28': 1 }],
  ]);
});

test('une tâche partie ne laisse rien derrière elle (07)', () => {
  for (const leave of [() => actions.mvgo('c2'), () => actions.del1()]) {
    state = newNotebook();
    state.items = [task(1, { e: ink() }), task(2, { src: { z: 'i1', ids: [7] }, e: [] })];
    state.zones = { i1: [{ i: 7, ...ink()[0] }] };
    state.ocr = { x1: { t: 'privé' }, zi1: { t: 'privé' } };
    session.pickedTasks = new Set([1]);
    leave();
    store.save();
    assert.deepEqual(storedKeys('c1/z/'), []);
    assert.deepEqual(state.ocr, {});
    assert.equal(state.items[0].e.length, 1, 'l’extrait garde sa copie');
  }
});

test('un enregistrement refusé se signale tout de suite, et reprend (08)', () => {
  const seen = [];
  store.watchSaves(error => seen.push(error));
  state.zones.m1 = Array.from({ length: 201 }, (_, i) => ({ i, p: [i, 0] }));
  disk.failing = true;
  store.save();
  assert.equal(seen.at(-1), 'stockage plein');
  // un petit brouillon qui passe ne fait pas taire l’alerte
  disk.failing = false;
  session.drafts = { 0: { to: 'q||', e: ink() } };
  store.saveDrafts();
  assert.equal(store.saveError, 'stockage plein');
  session.drafts = {};
  disk.failing = false;
  store.save();
  assert.equal(seen.at(-1), '');
  assert.deepEqual(
    [0, 1, 2].map(n => stored('c1/z/m1/' + n).length),
    [100, 100, 1],
  );
  assert.deepEqual(
    reopen().zones.m1.map(s => s.i),
    Array.from({ length: 201 }, (_, i) => i),
  );
});

test('un texte tapé revient au caractère près (09)', () => {
  const text = 'prix < 50 € et "A" > B & C';
  applyOperation(op('b', { a: 'add', k: 't', t: text, q: TODAY }));
  store.save();
  assert.equal(reopen().items[0].e[0].t, text);
});

test('une longue note garde toutes ses lignes (09)', () => {
  state.items = [task(1)];
  const lines = Array.from({ length: 200 }, (_, i) => 'L' + i);
  applyOperation(op('c', { a: 'note', i: 1, t: lines.join('\n') }));
  assert.deepEqual(
    state.zones.i1.map(s => s.t),
    lines,
  );
});

test('une demande arrivée avant sa cible attend, puis s’applique une fois (10)', () => {
  const add = op('d', { a: 'add', k: 't', t: 'Pain', q: TODAY }),
    check = op('e', { a: 'chk', o: add.id, i: 999, on: true });
  assert.equal(applyOperation(check), 'waiting');
  assert.equal(applyOperation(add), 'done');
  assert.equal(applyOperation(check), 'done');
  assert.equal(applyOperation(check), 'duplicate');
  assert.equal(state.items[0].done, TODAY);
  // supprimée depuis : elle n’attendra pas pour toujours
  state.items = [];
  assert.equal(applyOperation(op('f', { a: 'chk', o: add.id, i: 999, on: false })), 'done');
});

test('« tout garder » date son choix : une vieille demande ne le défait pas (13)', () => {
  state.items = [task(1, { due: '2026-12-29', first: '2026-12-29' })];
  const old = op('g', { a: 'move', i: 1, q: '2027-01-04', w: ['2026-12-29', 'B01'], at: Date.now() - 1000 });
  actions.keepall();
  applyOperation(old);
  assert.equal(state.items[0].due, TODAY);
});

test('une horloge qui saute ne fait pas refaire une demande (13)', t => {
  const add = op('h', { a: 'add', k: 't', t: 'Une fois', q: TODAY }),
    now = Date.now();
  applyOperation(add);
  t.mock.method(Date, 'now', () => now + 40 * 864e5);
  applyOperation({ ...op('i', { a: 'add', k: 't', t: 'Autre', q: TODAY }), at: now + 40 * 864e5 });
  t.mock.method(Date, 'now', () => now);
  assert.equal(applyOperation(add), 'duplicate');
});

test('deux écritures différentes n’ont pas la même empreinte (15)', () => {
  assert.notEqual(signatureOf([{ p: [5, 20, 5, 20] }]), signatureOf([{ p: [5, 5, 20, 20] }]));
});

test('toute modification d’une ligne est vue par l’enregistrement, et elle seule est réécrite', () => {
  state.items = [task(1, { e: ink() }), task(2, { e: [...ink(), ...ink(9)] })];
  state.meets = [{ id: 'm1', d: TODAY, e: ink() }];
  store.save();
  assertStored();
  const [stroke] = ink(50);
  for (const change of [
    i => (i.e = [...i.e, stroke]),
    i => i.e.push(ink(70)[0]),
    i => (i.e = i.e.slice(1)),
    i => (i.e = i.e.map(s => ({ ...s, p: s.p.map(v => v + 1) }))),
    i => (i.e = [{ t: 'tapé', x: 0, y: 15, s: 17 }]),
    i => (i.e[0].t = 'corrigé'),
    i => (i.due = TODAY),
    i => (i.links = [{ e: ink(3) }]),
    i => i.links[0].e.push(ink(4)[0]),
    i => delete i.e,
  ])
    for (const row of [state.items[1], state.meets[0]]) {
      const before = new Map(disk.records);
      change(row);
      store.save();
      assertStored();
      const written = [...disk.records].filter(([k, v]) => before.get(k) !== v).map(([k]) => k);
      assert.deepEqual(written, [row === state.meets[0] ? 'c1/m/m1' : 'c1/i/2']);
    }
  // rouvrir, annuler : rien ne se perd, rien ne se réécrit pour rien
  reopen();
  const saves = disk.saves;
  store.save();
  assert.equal(disk.saves, saves);
  saveUndoPoint();
  store.state.items[0].e = [...store.state.items[0].e, stroke];
  store.save();
  actions.undo();
  store.save();
  assertStored();
});
