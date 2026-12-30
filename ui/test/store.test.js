import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createFirstState } from '../src/state/schema.js';
import { sanitize, unpackRecords } from '../src/state/store.js';

test('un texte écrit reste entier, le reste ne peut pas devenir du code', () => {
  const clean = sanitize({ 'a"b': '<img onerror=x>', list: ['"&'], t: 'Pain & <b>beurre</b>' });
  assert.deepEqual(clean, { ab: 'img onerror=x', list: [''], t: 'Pain & <b>beurre</b>' });
});

test('les enregistrements se rassemblent par carnet, l’encre dans l’ordre', () => {
  const state = unpackRecords([
    ['c1/z/m1/1', [{ i: 3 }]],
    ['c1/i/12', { id: 12 }],
    ['meta', { book: 'c1', books: [{ id: 'c1' }, { id: 'c2' }] }],
    ['c1/z/m1/0', [{ i: 1 }, { i: 2 }]],
    ['c1/i/2', { id: 2 }],
    ['c2/m/m4', { id: 'm4' }],
    ['disparu/i/1', { id: 1 }],
  ]);
  assert.deepEqual(
    state.items.map(item => item.id),
    [2, 12],
  );
  assert.deepEqual(
    state.zones.m1.map(stroke => stroke.i),
    [1, 2, 3],
  );
  assert.deepEqual(state.shelf.c2.meets, [{ id: 'm4' }]);
});

test('une base vide n’est pas un carnet', () => assert.equal(unpackRecords([]), null));

test('the first start follows the language of the device', () => {
  const [en, fr, de, none] = ['en-US', 'fr-CA', 'de', undefined].map(createFirstState);
  assert.deepEqual([en.lang, fr.lang, de.lang, none.lang], ['en', 'fr', 'en', 'en']);
  assert.equal(en.names.B01.t, 'To sort');
  assert.equal(en.shelf.c2.names.B01.t, 'To sort');
  assert.equal(fr.names.B01.t, 'À trier');
});
