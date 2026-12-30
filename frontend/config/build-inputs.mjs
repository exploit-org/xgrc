import { readFileSync } from 'node:fs';
import { cp, realpath, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

const FRONTEND_INPUTS = [
  'src',
  'tests',
  'config',
  'public',
  'package.json',
  'package-lock.json',
  'tsconfig.json',
  'vite.config.mjs',
  'index.html'
];
/**
 * What the tests compare the interface with: the API contract, the real catalog, an application, the commands of the
 * guides, and every code with which a collector says why it could not read everything. Gradle reads the same file, so a
 * change of any of them runs the tests again.
 */
const PROJECT_INPUTS = JSON.parse(readFileSync(new URL('project-inputs.json', import.meta.url), 'utf8'));
export const REASON_FILES = PROJECT_INPUTS.reasons;
const ENV_FILE = /(?:^|\/)\.env(?:\.|$)/;

async function includeSource(path) {
  if (ENV_FILE.test(path)) return false;

  if ((await realpath(path)) !== path) throw new Error(`Build input must not traverse a symbolic link: ${path}`);

  return true;
}

export async function copyBuildSources(frontend, workspace) {
  const root = dirname(await realpath(frontend));
  const inputs = [...FRONTEND_INPUTS.map((path) => 'frontend/' + path), ...PROJECT_INPUTS.reasons, ...PROJECT_INPUTS.others];

  for (const path of inputs)
    await cp(join(root, path), join(workspace, path), { recursive: true, filter: includeSource });

  await writeFile(
    join(workspace, 'frontend/.npmrc'),
    'ignore-scripts=true\nsave-exact=true\nregistry=https://registry.npmjs.org/\n'
  );
}
