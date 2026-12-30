import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readdir, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { EXAMPLE_MARKERS, checkOutput } from '../config/output.mjs';
import { checkRuntimePackage, productionBuildGuard } from '../config/production-build.mjs';
import { backendOrigin, CONTENT_SECURITY_POLICY } from '../config/security.mjs';
import { ORGANIZATION, SOURCES } from './support/example/data.ts';

function bundle(chunk) {
  const context = {
    error(message) {
      throw new Error(message);
    }
  };

  productionBuildGuard().generateBundle.call(context, {}, {
    'app.js': { type: 'chunk', modules: {}, imports: [], dynamicImports: [], ...chunk },
    'style.css': { type: 'asset', source: '' }
  });
}

function modules(...paths) {
  return { modules: Object.fromEntries(paths.map((path) => [path, {}])) };
}

test('a production bundle has only application code', () => {
  assert.equal(productionBuildGuard().apply, 'build');
  assert.doesNotThrow(() => bundle(modules('/project/src/main.tsx', '/project/config/vendor/preact.mjs', '\0virtual')));

  assert.throws(() => bundle(modules('/project/node_modules/preact/dist/preact.mjs')), /bypasses its compartment/);
  assert.throws(() => bundle(modules('/project/tests/support/example/ExampleApi.ts')), /includes test code/);
  assert.throws(() => bundle(modules('C:\\project\\tests\\support\\example\\catalog.ts')), /includes test code/);
  assert.throws(() => bundle(modules('/elsewhere/helper.js')), /Unexpected module/);
});

test('a production bundle imports nothing from outside', () => {
  for (const id of ['https://cdn.example/payload.js', 'node:fs', 'package'])
    assert.throws(() => bundle({ imports: [id] }), /external module/);

  assert.throws(() => bundle({ dynamicImports: ['https://cdn.example/a.js'] }), /external module/);
});

test('a new, changed or nested runtime package needs a review', () => {
  const approved = { preact: { version: '1.0.0', integrity: 'sha512-reviewed' } };
  const check = (path, packages) => checkRuntimePackage(`/project/${path}/index.js`, { packages }, approved);
  const preact = 'node_modules/preact';

  assert.doesNotThrow(() => check(preact, { [preact]: approved.preact }));
  assert.throws(() => check(preact, {}), /Review the production dependency/);
  assert.throws(() => check(preact, { [preact]: { ...approved.preact, version: '1.0.1' } }), /Review/);
  assert.throws(() => check(preact, { [preact]: { ...approved.preact, integrity: 'sha512-x' } }), /Review/);
  assert.throws(() => check('node_modules/other', { 'node_modules/other': approved.preact }), /Review/);
  assert.throws(() => check(`node_modules/other/${preact}`, { [preact]: approved.preact }), /Review/);
});

test('the build output has an allowlist and no example data', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'xgrc-output-test-'));

  t.after(() => rm(root, { recursive: true, force: true }));
  await assert.rejects(checkOutput(root), /no index\.html/);

  await mkdir(join(root, 'static'));
  await writeFile(join(root, 'index.html'), '<!doctype html>');
  await writeFile(join(root, 'static/index-a1b2c3d4.js'), 'render();');
  await assert.doesNotReject(checkOutput(root));

  await writeFile(join(root, 'static/index-a1b2c3d4.js'), `const name = "${ORGANIZATION}";`);
  await assert.rejects(checkOutput(root), /example data/);
  await writeFile(join(root, 'static/index-a1b2c3d4.js'), '');

  await writeFile(join(root, 'static/index.js.map'), '{}');
  await assert.rejects(checkOutput(root), /Unexpected file/);
  await rm(join(root, 'static/index.js.map'));

  await symlink('/etc/hosts', join(root, 'static/link.js'));
  await assert.rejects(checkOutput(root), /only regular files/);
});

test('the markers of example data still exist in the example', () => {
  assert.ok(EXAMPLE_MARKERS.includes(ORGANIZATION.toLowerCase()));
  assert.ok(SOURCES.length > 0);
});

test('the policy forbids inline code and other origins, and the proxy target is an origin', () => {
  assert.doesNotMatch(CONTENT_SECURITY_POLICY, /unsafe|\*|https?:/);
  assert.equal(backendOrigin('http://localhost:8080'), 'http://localhost:8080');
  assert.equal(backendOrigin('https://xgrc.example.com/'), 'https://xgrc.example.com');

  for (const value of ['http://xgrc.example.com', 'https://user:pass@xgrc.example.com', 'https://a.example/path', 'file:///etc'])
    assert.throws(() => backendOrigin(value), /XGRC_BACKEND_URL/);
});

test('the build runs every browser test that exists', async () => {
  const build = await readFile(new URL('../config/build.mjs', import.meta.url), 'utf8');
  const listed = [...build.matchAll(/'tests\/([\w-]+\.browser\.mjs)'/g)].map(([, name]) => name);
  const files = (await readdir(new URL('.', import.meta.url))).filter((name) => name.endsWith('.browser.mjs'));

  assert.deepEqual(listed.toSorted(), files.toSorted());
});
