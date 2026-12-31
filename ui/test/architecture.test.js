// The rules of docs/ARCHITECTURE.md, checked at every run.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, normalize, relative } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const source = join(dirname(fileURLToPath(import.meta.url)), '../src');
const files = readdirSync(source, { recursive: true }).filter(file => file.endsWith('.js'));
// The graph comes from esbuild: no kind of import escapes it (from, bare import, re-export, import()).
const { metafile } = await build({
  entryPoints: files.map(file => join(source, file)),
  absWorkingDir: source,
  bundle: true,
  write: false,
  outdir: 'out',
  format: 'esm',
  metafile: true,
  logLevel: 'silent',
});
const imports = Object.fromEntries(
  Object.entries(metafile.inputs).map(([file, input]) => [
    normalize(file),
    input.imports.map(i => normalize(i.path)),
  ]),
);

test('aucun fichier ne dépend de lui-même en faisant le tour', () => {
  const seen = new Map();
  const visit = (file, path) => {
    assert.ok(!path.includes(file), `cercle : ${[...path.slice(path.indexOf(file)), file].join(' → ')}`);
    if (seen.has(file)) return;
    for (const next of imports[file]) visit(next, [...path, file]);
    seen.set(file, true);
  };
  files.forEach(file => visit(file, []));
});

test('les couches basses ignorent celles du dessus', () => {
  const allowed = {
    lib: ['lib'],
    i18n: ['i18n', 'lib'],
    web: ['web', 'lib'],
    state: ['state', 'i18n', 'lib', 'platform/env.js'],
  };
  for (const [layer, below] of Object.entries(allowed))
    for (const file of files.filter(name => name.startsWith(layer + '/')))
      for (const target of imports[file])
        assert.ok(
          below.some(start => target.startsWith(start)),
          `${file} ne doit pas dépendre de ${target}`,
        );
});

test('pages et sujets passent par le registre pour déclencher une action', () => {
  for (const file of files.filter(name => !/^(actions\/|main\.js)/.test(name)))
    for (const target of imports[file].filter(name => name.startsWith('actions/')))
      assert.equal(target, 'actions/registry.js', `${file} → ${target}`);
});

test('un fichier reste lisible d’une traite', () => {
  for (const file of files.filter(name => !name.startsWith('i18n/'))) {
    const lines = readFileSync(join(source, file), 'utf8').split('\n').length;
    assert.ok(lines <= 460, `${relative(source, join(source, file))} : ${lines} lignes, à découper`);
  }
});
