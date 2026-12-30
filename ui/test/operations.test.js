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

test('a list created on the phone keeps its tasks, even if the tablet took its number meanwhile', () => {
  const state = newNotebook();
  const list = request('a', { a: 'place', k: 'B', t: 'Courses' });
  const add = request('b', { a: 'add', k: 't', t: 'Pain', q: '', p: 'B02', po: id('a') });
  state.names = { ...state.names, B02: { t: 'Tablette' } };
  assert.equal(applyOperation(add), 'waiting');
  assert.equal(applyOperation(list), 'done');
  assert.equal(applyOperation(list), 'duplicate');
  assert.equal(applyOperation(add), 'done');
  assert.equal(state.names.B03.t, 'Courses');
  assert.equal(state.names.B02.t, 'Tablette');
  assert.equal(state.items[0].place, 'B03');
});

test('a list deleted on the tablet since: its task goes to the first list, a move changes nothing', () => {
  const state = newNotebook();
  applyOperation(request('a', { a: 'place', k: 'P', t: 'Site' }));
  delete state.names.P01;
  applyOperation(request('b', { a: 'add', k: 't', t: 'Pain', q: '', p: 'P01', po: id('a') }));
  assert.equal(state.items[0].place, 'B01');
  applyOperation(request('c', { a: 'move', i: state.items[0].id, w: ['', 'B01'], p: 'P01', po: id('a') }));
  assert.equal(state.items[0].place, 'B01');
});

test('a list needs a name and a known kind', () => {
  const state = newNotebook();
  const before = Object.keys(state.names).length;
  applyOperation(request('a', { a: 'place', k: 'B', t: '  ' }));
  applyOperation(request('b', { a: 'place', k: '"><b>', t: 'Non' }));
  assert.equal(Object.keys(state.names).length, before);
});
