import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { changelogText } from '../src/news/changelog.js';
import { versions } from '../src/news/versions.js';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');

test('la version de l’app a ses nouveautés, en tête', () => {
  const [, name] = /versionName = "(.*?)"/.exec(read('../../app/build.gradle.kts'));
  assert.equal(versions[0].v, name, 'ajoute la version en haut de src/news/versions.js');
});

test('chaque nouveauté existe dans les deux langues, sans doublon ni désordre', () => {
  const rank = v => v.split('.').reduce((sum, n) => sum * 1000 + +n, 0);
  versions.forEach(({ v, fr, en }, i) => {
    assert.ok(fr.length && fr.length === en.length, v);
    if (i) assert.ok(rank(v) < rank(versions[i - 1].v), v);
  });
});

test('CHANGELOG.md est à jour', () => {
  assert.equal(read('../../CHANGELOG.md'), changelogText(), 'lance npm run changelog');
});
