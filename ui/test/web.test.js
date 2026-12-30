// The web version receives the page's functions through one list (platform/remote.js), and the page calls the web
// through another (web/remote.js). A name missing from either only shows on the screen that needs it: check them all.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { parse } from '@babel/parser';
import babelTraverse from '@babel/traverse';

const traverse = babelTraverse.default || babelTraverse;
const source = join(dirname(fileURLToPath(import.meta.url)), '../src');
const files = readdirSync(source, { recursive: true }).filter(file => file.endsWith('.js'));
const tree = file => parse(readFileSync(join(source, file), 'utf8'), { sourceType: 'module' });

// Names read on `object`, as object.name, object?.name or { name } = object
const namesReadOn = (object, among) => {
  const names = new Map();
  for (const file of among) {
    const member = ({ node }) => {
      if (node.object.type == 'Identifier' && node.object.name == object) names.set(node.property.name, file);
    };
    traverse(tree(file), {
      MemberExpression: member,
      OptionalMemberExpression: member,
      VariableDeclarator({ node }) {
        if (node.init?.type == 'Identifier' && node.init.name == object && node.id.type == 'ObjectPattern')
          for (const property of node.id.properties) names.set(property.key.name, file);
      },
    });
  }
  return names;
};
const keysOf = object => object.properties.map(property => property.key.name);

test('the page gives the web every function it uses', () => {
  let given;
  traverse(tree('platform/remote.js'), {
    CallExpression({ node }) {
      if (node.callee.property?.name == 'connect') given = keysOf(node.arguments[0]);
    },
  });
  const used = namesReadOn(
    'app',
    files.filter(file => file.startsWith('web/')),
  );
  assert.ok(used.size > 50);
  for (const [name, file] of used) assert.ok(given.includes(name), `${file} uses app.${name}`);
  for (const name of given) assert.ok(used.has(name), `app.${name} is no longer used by the web`);
});

test('the web answers everything the page asks of it', () => {
  let answers;
  traverse(tree('web/remote.js'), {
    VariableDeclarator({ node }) {
      if (node.id.name == 'remote') answers = keysOf(node.init);
    },
  });
  const asked = namesReadOn(
    'remote',
    files.filter(file => !file.startsWith('web/')),
  );
  assert.ok(asked.size > 15);
  for (const [name, file] of asked) assert.ok(answers.includes(name), `${file} asks remote.${name}`);
});
