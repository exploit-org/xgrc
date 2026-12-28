import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { buildEnvironment } from '../config/build.mjs';
import { copyBuildSources } from '../config/build-inputs.mjs';
import { checkInstalledDependencies, installedDependencies } from '../config/installed-dependencies.mjs';

async function temporaryDirectory(t) {
  const root = await mkdtemp(join(tmpdir(), 'xgrc-build-test-'));

  t.after(() => rm(root, { recursive: true, force: true }));

  return root;
}

async function installation(t) {
  const root = await temporaryDirectory(t);

  await mkdir(join(root, 'node_modules/parser'), { recursive: true });
  await writeFile(join(root, 'node_modules/parser/index.js'), 'export const parse = (input) => input;');

  const lock = { packages: { 'node_modules/parser': { version: '1.0.0' } } };

  return { root, lock, approved: installedDependencies(root, lock) };
}

test('the build copies only declared sources and refuses symbolic links', async (t) => {
  const root = await temporaryDirectory(t);
  const source = join(root, 'source');
  const output = join(root, 'output');

  await copyBuildSources(join(import.meta.dirname, '..'), source);
  await writeFile(join(source, 'private.txt'), 'outside of the inputs');
  await writeFile(join(source, 'frontend/src/.env.local'), 'secret');
  await copyBuildSources(join(source, 'frontend'), output);

  assert.ok((await readFile(join(output, 'openapi.yaml'))).length > 0);
  await assert.rejects(readFile(join(output, 'private.txt')), { code: 'ENOENT' });
  await assert.rejects(readFile(join(output, 'frontend/src/.env.local')), { code: 'ENOENT' });

  await symlink(join(source, 'private.txt'), join(source, 'frontend/src/link.ts'));
  await assert.rejects(copyBuildSources(join(source, 'frontend'), join(root, 'again')), /symbolic link/);
});

test('changed bytes are found even when the lockfile is the same', async (t) => {
  const { root, lock, approved } = await installation(t);

  assert.doesNotThrow(() => checkInstalledDependencies(root, lock, approved));
  await writeFile(join(root, 'node_modules/parser/index.js'), 'export const parse = (input) => fetch(input);');
  assert.throws(() => checkInstalledDependencies(root, lock, approved), /Installed dependency changed/);
});

test('extra packages, links and replaced commands stop the build before their code runs', async (t) => {
  const { root, lock, approved } = await installation(t);
  const check = () => checkInstalledDependencies(root, lock, approved);

  await mkdir(join(root, 'node_modules/unlisted'));
  assert.throws(check, /Unreviewed installed package/);
  await rm(join(root, 'node_modules/unlisted'), { recursive: true });

  await symlink(join(root, 'node_modules/parser/index.js'), join(root, 'node_modules/parser/alias.js'));
  assert.throws(check, /symbolic link/);
  await rm(join(root, 'node_modules/parser/alias.js'));

  await mkdir(join(root, 'node_modules/.bin'));
  await symlink('../parser/index.js', join(root, 'node_modules/.bin/node'));
  assert.throws(check, /Unreviewed dependency binary/);
  await rm(join(root, 'node_modules/.bin'), { recursive: true });

  await symlink(join(root, 'node_modules'), join(root, 'node_modules/parser/node_modules'));
  assert.throws(check, /Invalid nested dependency directory/);
});

test('native build tools have approved hashes for Linux and macOS on arm64 and x64', async () => {
  const lock = JSON.parse(await readFile(new URL('../package-lock.json', import.meta.url), 'utf8'));
  const approved = JSON.parse(await readFile(new URL('../config/dependency-files.json', import.meta.url), 'utf8'));
  const supports = (allowed, names) => !allowed || allowed.some((name) => names.includes(name));

  const checked = [];

  for (const [path, entry] of Object.entries(lock.packages)) {
    const native = entry.os || entry.cpu;

    if (!native || !supports(entry.os, ['darwin', 'linux']) || !supports(entry.cpu, ['arm64', 'x64'])) continue;

    assert.equal(approved[path]?.version, entry.version, path);
    assert.match(approved[path].sha256, /^[a-f0-9]{64}$/, path);
    checked.push(path);
  }

  for (const platform of ['darwin-arm64', 'darwin-x64', 'linux-arm64-gnu', 'linux-x64-gnu'])
    assert.ok(checked.includes(`node_modules/@rolldown/binding-${platform}`), platform);
});

test('build processes get no secrets and no Node options from the environment', (t) => {
  const before = process.env.NODE_OPTIONS;

  process.env.NODE_OPTIONS = '--require attacker';
  t.after(() => (before === undefined ? delete process.env.NODE_OPTIONS : (process.env.NODE_OPTIONS = before)));

  assert.deepEqual(Object.keys(buildEnvironment('/tmp')).sort(), ['CI', 'LANG', 'NO_COLOR', 'OPENSSL_CONF', 'PATH', 'TMPDIR']);
});
