import { readFile } from 'node:fs/promises';

const ROOT = new URL('../../../../', import.meta.url);
const ADDRESS = /^\/guides\/(?:([\w-]+)\.md|([\w-]+)\/(permissions[\w-]*\.json))$/;

/** The files that the build of the server puts next to the web app. Null for any other address. */
export async function guideAt(path: string): Promise<string | null> {
  const [, name, folder, file] = ADDRESS.exec(path) ?? [];
  const places = name ? [`docs/${name}.md`, `deploy/${name}/README.md`] : folder ? [`deploy/${folder}/${file}`] : [];

  for (const place of places) {
    const content = await readFile(new URL(place, ROOT), 'utf8').catch(() => null);

    if (content !== null) return content;
  }

  return null;
}
