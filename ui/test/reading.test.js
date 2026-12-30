import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isWithinEdits, matchScore, normalizeText } from '../src/lib/text.js';
import { orderStrokes, readTextOf, signatureOf } from '../src/ink/strokes.js';
import { splitRows } from '../src/reading/convert.js';
import { newNotebook } from './state.js';

const stroke = (x, y, height = 20) => ({ p: [x, y, x + 10, y + height] });

test('la recherche ignore les accents et tolère une lettre mal lue', () => {
  assert.equal(normalizeText('Réunion d’ÉQUIPE !'), 'reunion d equipe');
  assert.ok(isWithinEdits('devls', 'devis', 1));
  assert.ok(!isWithinEdits('devis', 'facture', 2));
  assert.equal(matchScore('Relancer le devis', 'devis'), 2);
  assert.equal(matchScore('Relancer le devls', 'devis'), 1);
  assert.equal(matchScore('Relancer', 'devis'), 0);
});

test('l’écriture est découpée en lignes avant d’être lue', () => {
  newNotebook();
  const rows = splitRows([stroke(0, 0), stroke(30, 2), stroke(0, 60), stroke(30, 61)]);
  assert.deepEqual(
    rows.map(row => row.length),
    [2, 2],
  );
});

test('un mot réécrit au milieu est lu à sa place', () => {
  newNotebook();
  const first = stroke(0, 0),
    last = stroke(100, 0),
    added = stroke(50, 0);
  assert.deepEqual(orderStrokes([first, last, added], [first, last]), [first, added, last]);
});

test('le texte lu ne vaut que pour l’encre dont il vient', () => {
  newNotebook();
  const item = { e: [stroke(0, 0)], tv: 1 };
  item.tx = { s: signatureOf(item.e), t: 'Pain' };
  assert.equal(readTextOf(item), 'Pain');
  item.e = [...item.e, stroke(40, 0)];
  assert.equal(readTextOf(item), '');
});
