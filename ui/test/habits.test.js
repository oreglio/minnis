import assert from 'node:assert/strict';
import { test } from 'node:test';
import { habitStreak, habitTotals, isHabitDay, setHabitDay } from '../src/habits/habits.js';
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
