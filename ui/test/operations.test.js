import assert from 'node:assert/strict';
import { test } from 'node:test';
import { applyOperation } from '../src/sync/operations.js';
import { TODAY, newNotebook, task } from './state.js';

const id = letter => letter.repeat(32);
const request = (letter, fields) => ({ id: id(letter), at: Date.now(), b: 'c1', ...fields });

test('une demande du téléphone n’est faite qu’une fois', () => {
  const state = newNotebook();
  const add = request('a', { a: 'add', k: 't', t: 'Acheter du pain', q: TODAY });
  applyOperation(add);
  applyOperation(add);
  assert.equal(state.items.length, 1);
  assert.equal(state.items[0].due, TODAY);
});

test('cocher depuis le téléphone garde le jour vu là-bas', () => {
  const state = newNotebook();
  state.items = [task(1, { due: TODAY, first: TODAY })];
  applyOperation(request('b', { a: 'chk', i: 1, on: true, d: '2026-12-29' }));
  assert.equal(state.items[0].done, '2026-12-29');
});

test('si la tablette a changé la tâche après, c’est elle qui a raison', () => {
  const state = newNotebook();
  state.items = [task(1, { due: TODAY, first: TODAY, mt: Date.now() + 1000 })];
  applyOperation(request('c', { a: 'move', i: 1, q: '2027-01-05', w: ['2026-12-20', 'B01'] }));
  assert.equal(state.items[0].due, TODAY);
});

test('une demande trop vieille, mal formée ou pour un carnet inconnu ne fait rien', () => {
  const state = newNotebook();
  const add = { a: 'add', k: 't', t: 'Non' };
  applyOperation(request('d', { ...add, at: Date.now() - 40 * 864e5 }));
  applyOperation(request('e', { ...add, b: 'c99' }));
  applyOperation({ ...add, b: 'c1' });
  assert.equal(state.items.length, 0);
});
