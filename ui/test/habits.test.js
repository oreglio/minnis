import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  habitMonths,
  habitStats,
  habitStreak,
  habitTotals,
  isHabitDay,
  setHabitDay,
} from '../src/habits/habits.js';
import { TODAY, newNotebook } from './state.js';

const habit = fields => ({
  id: 'h1',
  e: [],
  days: [1, 2, 3, 4, 5],
  from: '2026-12-01',
  to: null,
  log: {},
  ...fields,
});

test('une habitude n’est attendue que ses jours choisis, entre début et fin', () => {
  const h = habit({ to: '2026-12-31' });
  assert.ok(isHabitDay(h, TODAY));
  assert.ok(!isHabitDay(h, '2026-12-27'));
  assert.ok(!isHabitDay(h, '2027-01-01'));
  assert.ok(!isHabitDay(h, '2026-11-30'));
});

test('la série saute les jours non prévus et supporte qu’aujourd’hui ne soit pas encore fait', () => {
  newNotebook();
  const log = { '2026-12-24': 1, '2026-12-25': 1, '2026-12-28': 1, '2026-12-29': 1 };
  assert.equal(habitStreak(habit({ log })), 4);
  assert.equal(habitStreak(habit({ log: { ...log, [TODAY]: 1 } })), 5);
  assert.deepEqual(habitTotals(habit({ log }), '2026-12-21', '2026-12-27'), [2, 5]);
});

test('cocher remplace l’habitude sans toucher à l’ancienne', () => {
  const h = habit(),
    notebook = { hab: { h1: h } };
  setHabitDay(notebook, 'h1', TODAY, true);
  assert.deepEqual(notebook.hab.h1.log, { [TODAY]: 1 });
  assert.deepEqual(h.log, {});
});

test('les chiffres d’une habitude : série, record, 30 jours, total', () => {
  newNotebook();
  const log = { '2026-12-07': 1, '2026-12-08': 1, '2026-12-09': 1, '2026-12-28': 1, '2026-12-29': 1 },
    s = habitStats(habit({ log }));
  assert.deepEqual([s.now, s.best, s.total], [2, 3, 5]);
  assert.equal(s.month[0], 5);
  const ended = habitStats(habit({ log, to: '2026-12-09' }));
  assert.deepEqual([ended.now, ended.best, ended.month], [0, 3, [3, 7]]);
  assert.deepEqual(habitStats(habit({ from: '2027-01-04' })), { now: 0, best: 0, month: [0, 0], total: 0 });
});

test('les mois montrés ne remontent pas avant le début, ni après aujourd’hui', () => {
  newNotebook();
  const old = habit({ from: '2026-06-15' });
  assert.deepEqual(habitMonths(old), {
    months: ['2026-10-01', '2026-11-01', '2026-12-01'],
    before: '2026-09-01',
    after: '',
  });
  assert.equal(habitMonths(old, '2026-06-01').before, '');
  assert.equal(habitMonths(old, '2026-06-01').after, '2026-07-01');
  assert.deepEqual(habitMonths(habit()).months, ['2026-12-01', '2027-01-01', '2027-02-01']);
  assert.deepEqual(habitMonths(old, '2026-12-01', 1), {
    months: ['2026-12-01'],
    before: '2026-11-01',
    after: '',
  });
});
