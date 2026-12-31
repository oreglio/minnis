import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findDamage } from '../src/state/integrity.js';

const meta = {
  n: 5,
  today: '2026-12-30',
  view: ['home', ''],
  book: 'c1',
  books: [{ id: 'c1', n: { t: 'Travail' } }],
};
const good = [
  ['meta', meta],
  ['c1/x/names', { B01: { t: 'À trier' } }],
  ['c1/i/1', { id: 1, k: 't', due: '2026-12-30', e: [{ p: [1, 2, 3, 4] }] }],
  [
    'c1/z/m1/0',
    [
      { i: 1, p: [1, 2] },
      { i: 2, t: 'tapé', x: 0, y: 1, s: 17 },
    ],
  ],
  ['c1/m/m1', { id: 'm1', d: '2026-12-30', e: [] }],
];
const broken = (key, value) => [...good.filter(([k]) => k != key), [key, value]];

test('une sauvegarde saine est acceptée', () => assert.equal(findDamage(good), ''));

test('une ancienne sauvegarde, aux champs vides ou absents, est acceptée', () => {
  for (const item of [
    { id: 1, k: 't', e: [] },
    { id: 1, k: 't', due: '', first: null, done: 0, w: '', e: [], links: null, src: null },
  ])
    assert.equal(findDamage(broken('c1/i/1', item)), '');
});

test('une sauvegarde que la page ne saurait pas afficher est refusée', () => {
  for (const records of [
    good.slice(1),
    good.filter(([k]) => k != 'c1/x/names'),
    broken('meta', { ...meta, book: 'c9' }),
    broken('meta', { ...meta, books: [] }),
    broken('c1/i/1', { id: 1, k: 't', e: [{}] }),
    broken('c1/i/1', { id: 1, k: 't', due: '2026-02-31', e: [] }),
    broken('c1/z/m1/0', [{ i: 1, p: [1, null] }]),
    broken('c1/x/hab', { h1: { e: [] } }),
  ])
    assert.notEqual(findDamage(records), '');
});

const strokes = n => Array.from({ length: n }, (_, i) => ({ i, p: [1, 2] }));
const page = (...chunks) => [
  ...good.filter(([k]) => k != 'c1/z/m1/0'),
  ...chunks.map(([n, size]) => ['c1/z/m1/' + n, strokes(size)]),
];

test('a page of ink with all its chunks is accepted, in any order', () =>
  assert.equal(findDamage(page([1, 100], [2, 3], [0, 100])), ''));

test('a page of ink with a missing, short or doubled chunk is refused', () => {
  assert.match(findDamage(page([0, 100], [2, 3])), /c1\/z\/m1/);
  assert.match(findDamage(page([1, 3])), /c1\/z\/m1/);
  assert.match(findDamage(page([0, 40], [1, 3])), /c1\/z\/m1/);
  assert.match(findDamage(page([0, 100], [1, 3], [1, 3])), /c1\/z\/m1/);
  assert.match(findDamage(page([0, 100], ['x', 3])), /c1\/z\/m1/);
});
