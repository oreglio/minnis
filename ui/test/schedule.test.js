import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  nextOccurrence,
  postponedCount,
  schedule,
  setDone,
  whenOf,
  workdaysBetween,
} from '../src/tasks/schedule.js';
import { lateTasks, tasksOfDay } from '../src/tasks/queries.js';
import { addDays, parseDate } from '../src/lib/dates.js';
import { TODAY, newNotebook, task } from './state.js';

const ids = list => list.map(item => item.id);

test('une tâche pas faite se retrouve aujourd’hui sans être recopiée', () => {
  const state = newNotebook();
  state.items = [task(1, { due: '2026-12-29', first: '2026-12-29' }), task(2, { due: TODAY, first: TODAY })];
  assert.deepEqual(ids(tasksOfDay(TODAY)), [1, 2]);
  assert.deepEqual(ids(lateTasks()), [1]);
  assert.equal(state.items[0].due, '2026-12-29');
});

test('une tâche faite reste au jour où elle l’a été', () => {
  const state = newNotebook();
  state.items = [task(1, { due: '2026-12-28', first: '2026-12-28', done: '2026-12-29' })];
  assert.deepEqual(ids(tasksOfDay('2026-12-29')), [1]);
  assert.deepEqual(ids(tasksOfDay('2026-12-28')), []);
  assert.deepEqual(ids(tasksOfDay(TODAY)), []);
});

test('repousser compte un report, avancer n’en compte pas', () => {
  newNotebook();
  const item = task(1);
  schedule(item, TODAY);
  assert.equal(postponedCount(item), 0);
  schedule(item, '2027-01-04');
  assert.equal(postponedCount(item), 1);
  schedule(item, '2026-12-31');
  assert.equal(postponedCount(item), 1);
});

test('le week-end ne compte pas comme un retard', () => {
  newNotebook({ today: '2027-01-04' });
  assert.equal(postponedCount(task(1, { due: '2027-01-01', first: '2027-01-01' })), 1);
});

test('une semaine passée devient la semaine en cours', () => {
  newNotebook();
  assert.equal(whenOf(task(1, { w: '2026-12-14' })), 'W2026-12-28');
  assert.equal(whenOf(task(1, { w: '2027-01-11' })), 'W2027-01-11');
});

test('la prochaine occurrence saute le week-end et les mois courts', () => {
  assert.equal(nextOccurrence({ k: 'd', a: TODAY }, TODAY), '2026-12-31');
  assert.equal(nextOccurrence({ k: 'wd', a: TODAY }, '2027-01-01'), '2027-01-04');
  assert.equal(nextOccurrence({ k: 'w', a: '2026-12-28' }, TODAY), '2027-01-04');
  assert.equal(nextOccurrence({ k: 'w2', a: '2026-12-28' }, TODAY), '2027-01-11');
  assert.equal(nextOccurrence({ k: 'm', a: '2027-01-31' }, '2027-01-31'), '2027-02-28');
  assert.equal(nextOccurrence({ k: 'm', a: '2027-01-31' }, '2027-02-28'), '2027-03-31');
});

test('cocher une tâche répétée crée la suivante, décocher la retire', () => {
  const state = newNotebook();
  const item = task(1, { due: TODAY, first: TODAY, rep: { k: 'd', a: TODAY } });
  state.items = [item];
  setDone(state, item, true);
  assert.equal(item.done, TODAY);
  assert.equal(state.items.length, 2);
  assert.equal(state.items[1].due, '2026-12-31');
  setDone(state, item, false);
  assert.deepEqual(ids(state.items), [1]);
});

test('unticking keeps the next one if its text was corrected', () => {
  const state = newNotebook();
  const item = task(1, { due: TODAY, first: TODAY, rep: { k: 'd', a: TODAY }, tx: { s: 'a', t: 'Arroser' } });
  state.items = [item];
  setDone(state, item, true);
  state.items[1].tx = { s: 'a', t: 'Arroser les plantes' };
  setDone(state, item, false);
  assert.equal(state.items[1]?.tx.t, 'Arroser les plantes');
  assert.equal(item.rep, null);
  // Only the first one corrected since: the next one is still an untouched copy
  const first = task(5, { due: TODAY, first: TODAY, rep: { k: 'd', a: TODAY } });
  state.items = [first];
  setDone(state, first, true);
  first.tx = { s: 'a', t: 'Lire' };
  setDone(state, first, false);
  assert.deepEqual(ids(state.items), [5]);
});

test('les jours ouvrés, par calcul, valent le compte jour par jour', () => {
  const byHand = (a, b) => {
    let n = 0;
    for (let d = a; d < b; d = addDays(d, 1)) if (parseDate(d).getDay() % 6) n++;
    return a >= b ? 0 : n || 1;
  };
  for (let start = 0; start < 15; start++)
    for (const length of [-3, 0, 1, 2, 3, 5, 6, 7, 8, 30, 90, 366, 700]) {
      const a = addDays('2026-03-20', start),
        b = addDays(a, length);
      assert.equal(workdaysBetween(a, b), byHand(a, b), a + ' ' + b);
    }
});
