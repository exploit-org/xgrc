import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { checkDependencyLock } from '../config/check-dependencies.mjs';

const manifest = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const lock = JSON.parse(readFileSync(new URL('../package-lock.json', import.meta.url), 'utf8'));
const PREACT = 'node_modules/preact';

function changedLock(change) {
  const changed = structuredClone(lock);

  Object.assign(changed.packages[PREACT], change);

  return changed;
}

test('the checked-in lock has exact versions and registry SHA-512 integrity for every package', () => {
  assert.doesNotThrow(() => checkDependencyLock(manifest, lock));
  assert.deepEqual(Object.keys(manifest.dependencies), ['preact']);

  const npmrc = readFileSync(new URL('../.npmrc', import.meta.url), 'utf8');

  assert.match(npmrc, /^ignore-scripts=true$/m);
  assert.match(npmrc, /^save-exact=true$/m);
});

test('ranges, git sources, local links, missing hashes and other registries are rejected', () => {
  const range = structuredClone(manifest);
  const rangeLock = structuredClone(lock);

  range.dependencies.preact = '^11.0.0';
  rangeLock.packages[''].dependencies.preact = '^11.0.0';
  assert.throws(() => checkDependencyLock(range, rangeLock), /Pin an exact/);

  for (const change of [
    { resolved: 'git+https://github.com/example/repo' },
    { resolved: 'file:../local' },
    { resolved: 'https://registry.attacker.example/a.tgz' },
    { resolved: 'https://registry.npmjs.org@attacker.example/a.tgz' },
    { integrity: undefined },
    { link: true },
    { version: 'latest' }
  ])
    assert.throws(() => checkDependencyLock(manifest, changedLock(change)));
});

test('a package cannot replace a build command or leave its directory', () => {
  assert.throws(() => checkDependencyLock(manifest, changedLock({ bin: { node: 'a.js' } })), /shadows a build command/);
  assert.throws(() => checkDependencyLock(manifest, changedLock({ bin: { tool: '../a.js' } })), /escapes its package/);

  const traversal = structuredClone(lock);

  traversal.packages['node_modules/../escape'] = traversal.packages[PREACT];
  assert.throws(() => checkDependencyLock(manifest, traversal), /Invalid package path/);
});
