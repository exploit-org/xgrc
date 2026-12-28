import { lstat, readFile, readdir } from 'node:fs/promises';
import { join, relative } from 'node:path';

const ALLOWED = [
  /^index\.html$/,
  /^favicon\.svg$/,
  /^static\/[a-zA-Z0-9_-]+(?:-[a-zA-Z0-9_-]{8})?\.(?:js|css)$/,
  /^licenses\/runtime\.txt$/
];
/** Strings that exist only in the example data. One of them in a build means test data was shipped. */
export const EXAMPLE_MARKERS = ['tinybarge', 'support/example', '482915067733'];

export async function checkOutput(directory) {
  const files = await listFiles(directory);

  for (const file of files) {
    const name = relative(directory, file).replaceAll('\\', '/');

    if (!ALLOWED.some((pattern) => pattern.test(name))) throw new Error(`Unexpected file in the build: ${name}`);

    const content = await readFile(file, 'utf8');
    const marker = EXAMPLE_MARKERS.find((value) => content.toLowerCase().includes(value));

    if (marker) throw new Error(`The build contains example data (${marker}): ${name}`);
  }

  if (!files.some((file) => relative(directory, file) === 'index.html')) throw new Error('The build has no index.html.');
}

async function listFiles(directory) {
  const files = [];

  for (const name of await readdir(directory)) {
    const path = join(directory, name);
    const entry = await lstat(path);

    if (entry.isDirectory()) files.push(...(await listFiles(path)));
    else if (entry.isFile()) files.push(path);
    else throw new Error(`The build may contain only regular files: ${path}`);
  }

  return files;
}
