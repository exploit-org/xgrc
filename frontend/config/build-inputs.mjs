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
const COLLECTOR = 'src/main/java/org/exploit/xgrc/collector';
/** Every code with which a collector says why it could not read everything. */
export const REASON_FILES = [
  `collector/${COLLECTOR}/constant/IncompleteReason.java`,
  `collector/${COLLECTOR}/constant/ProviderReason.java`,
  ...[
    ['app', 'ApplicationReason'],
    ['aws', 'ExplorerReason'],
    ['aws', 'GapReason'],
    ['azure', 'AzureReason'],
    ['devices', 'DeviceReason'],
    ['directory', 'DirectoryReason'],
    ['directory', 'EntraConstants'],
    ['directory', 'GoogleConstants'],
    ['gcp', 'GcpReason'],
    ['github', 'MemberReason'],
    ['gitlab', 'GitLabReason'],
    ['linux', 'LinuxReason'],
    ['oci', 'OciReason']
  ].map(([kind, name]) => `collector-${kind}/${COLLECTOR}/${kind}/constant/${name}.java`)
];
/** What the tests compare the interface with: the API contract, the real catalog, and the commands of the guides. */
const PROJECT_INPUTS = [
  'openapi.yaml',
  ...REASON_FILES,
  'catalog/src/main/resources/catalog',
  // The example company has this application.
  'collector-app/src/testFixtures/resources/applications/crm-controls.yaml',
  ...['aws', 'azure', 'gcp', 'oci'].map((cloud) => `deploy/${cloud}/variables.tf`),
  ...['app', 'aws', 'azure', 'devices', 'directory', 'gcp', 'github', 'gitlab', 'linux', 'oci'].map((kind) => `deploy/${kind}/README.md`)
];
const ENV_FILE = /(?:^|\/)\.env(?:\.|$)/;

async function includeSource(path) {
  if (ENV_FILE.test(path)) return false;

  if ((await realpath(path)) !== path) throw new Error(`Build input must not traverse a symbolic link: ${path}`);

  return true;
}

export async function copyBuildSources(frontend, workspace) {
  const root = dirname(await realpath(frontend));
  const inputs = [...FRONTEND_INPUTS.map((path) => 'frontend/' + path), ...PROJECT_INPUTS];

  for (const path of inputs)
    await cp(join(root, path), join(workspace, path), { recursive: true, filter: includeSource });

  await writeFile(
    join(workspace, 'frontend/.npmrc'),
    'ignore-scripts=true\nsave-exact=true\nregistry=https://registry.npmjs.org/\n'
  );
}
