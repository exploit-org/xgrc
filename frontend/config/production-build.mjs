import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const APPLICATION_MODULE = /\/(?:src\/|config\/vendor\/|index\.html)/;
const TEST_MODULE = /\/tests\//;
const APPROVED = JSON.parse(readFileSync(new URL('./runtime-dependencies.json', import.meta.url), 'utf8'));
export const VENDOR_ASSETS = ['static/xgrc-lockdown.js', 'static/xgrc-vendor.js'];

export function checkRuntimePackage(path, lock, approved = APPROVED) {
  const normalized = path.replaceAll('\\', '/');
  const start = normalized.indexOf('/node_modules/');

  if (start < 0) return;

  const end = normalized.lastIndexOf('/node_modules/') + '/node_modules/'.length;
  const parts = normalized.slice(end).split('/');
  const name = parts.slice(0, parts[0].startsWith('@') ? 2 : 1).join('/');
  const expected = Object.hasOwn(approved, name) ? approved[name] : null;
  const installed = lock.packages[normalized.slice(start + 1, end) + name];
  const known = expected && installed;

  if (!known || expected.version !== installed.version || expected.integrity !== installed.integrity)
    throw new Error(`Review the production dependency before building: ${name}`);
}

export function productionBuildGuard() {
  return {
    name: 'xgrc-production-build',
    apply: 'build',
    transformIndexHtml() {
      return VENDOR_ASSETS.map((src) => ({ tag: 'script', attrs: { src: '/' + src }, injectTo: 'head' }));
    },
    buildStart() {
      const directory = process.env.XGRC_VENDOR_DIRECTORY;

      if (!directory) this.error('Build the protected runtime with npm run build.');

      for (const fileName of VENDOR_ASSETS) {
        this.emitFile({ type: 'asset', fileName, source: readFileSync(join(directory, fileName.split('/').at(-1))) });
      }

      this.emitFile({
        type: 'asset',
        fileName: 'licenses/runtime.txt',
        source: readFileSync(join(directory, 'runtime-licenses.txt'))
      });
    },
    generateBundle(_options, bundle) {
      for (const chunk of Object.values(bundle)) {
        if (chunk.type === 'chunk') checkChunk(chunk, bundle, (message) => this.error(message));
      }
    }
  };
}

function checkChunk(chunk, bundle, fail) {
  for (const id of Object.keys(chunk.modules).map((path) => path.replaceAll('\\', '/'))) {
    if (id.includes('/node_modules/')) fail(`A runtime dependency bypasses its compartment: ${id}`);
    if (TEST_MODULE.test(id)) fail(`The production bundle includes test code: ${id}`);
    if (!id.startsWith('\0') && !APPLICATION_MODULE.test(id)) fail(`Unexpected module in the production bundle: ${id}`);
  }

  for (const id of [...(chunk.imports ?? []), ...(chunk.dynamicImports ?? [])]) {
    if (!Object.hasOwn(bundle, id)) fail(`The production bundle imports an external module: ${id}`);
  }
}
