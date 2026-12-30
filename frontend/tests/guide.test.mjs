import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { SETUP_GUIDES } from '../src/constant/collector.ts';
import { AI_GUIDE, APPLICATION_GUIDE, DEVELOPER_GUIDE, GUIDES } from '../src/constant/guides.ts';
import { anchorOf, linksOf, plainText } from '../src/util/guide.ts';
import { parseGuide, parseMarkdown } from '../src/util/markdown.ts';
import { parseRoute } from '../src/util/route.ts';
import { guideAt } from './support/example/guides.ts';

const ROOT = new URL('../../', import.meta.url);
/** The first page of the repository is for whoever has no XGRC yet, and the contract is for developers. */
const NOT_SHIPPED = ['../README.md', '../openapi.yaml'];
const sources = new Map(await Promise.all(GUIDES.map(async (name) => [name, await guideAt(`/guides/${name}.md`)])));

function anchorsOf(name) {
  return parseGuide(sources.get(name), linksOf(name)).filter(({ kind }) => kind === 'heading').map(({ children }) => anchorOf(plainText(children)));
}

test('every guide of the repository comes with the server', () => {
  const docs = readdirSync(new URL('docs/', ROOT)).filter((file) => file.endsWith('.md')).map((file) => file.slice(0, -3));
  const folders = readdirSync(new URL('deploy/', ROOT)).filter((folder) => readdirSync(new URL(`deploy/${folder}/`, ROOT)).includes('README.md'));

  assert.deepEqual([...GUIDES].toSorted(), [...docs, ...folders].toSorted());
});

test('each step opens a part that its guide really has', () => {
  for (const { name, part } of [...Object.values(SETUP_GUIDES), AI_GUIDE, APPLICATION_GUIDE, DEVELOPER_GUIDE]) if (part) assert.ok(anchorsOf(name).includes(part), `${name}#${part}`);
});

test('no link of a guide leads nowhere', () => {
  for (const [name, source] of sources) {
    const linkOf = linksOf(name);

    for (const [, isImage, href] of source.matchAll(/(!?)\[[^\]]+\]\(([^)\s]+)\)/g)) {
      const address = linkOf(href);

      if (isImage || NOT_SHIPPED.includes(href.split('#')[0])) continue;

      assert.ok(address, `${name}: ${href}`);

      if (!address.startsWith('/guide/')) continue;

      const { page, id, rule } = parseRoute(address);

      assert.equal(page, 'guide');
      assert.ok(rule === '' || anchorsOf(id).includes(rule), `${name}: ${href}`);
    }
  }
});

test('a file that does not come with the server leaves only its name', () => {
  const [{ children }] = parseGuide('See [the image](../server/Dockerfile) and [try it](../README.md#try-it), [script](javascript:alert(1)).', linksOf('aws'));

  assert.equal(plainText(children), 'See the image and try it, script).');
  assert.ok(children.every(({ kind }) => kind === 'text'));
});

test('a file next to a guide is there to download', async () => {
  assert.equal(linksOf('azure')('permissions.json'), '/guides/azure/permissions.json');
  assert.match(await guideAt('/guides/directory/permissions-aws.json'), /"Statement"|"actions"|\[/);
  for (const path of ['/guides/../package.json', '/guides/aws/main.tf', '/guides/nothing.md', '/guides/']) assert.equal(await guideAt(path), null, path);
});

test('steps keep their commands and their numbers, and a table its cells', () => {
  const [steps, table] = parseGuide('1. First:\n\n   ```shell\n   run it\n   ```\n\n2. Second\n   - inner\n\n| A | B |\n| --- | --- |\n| `x` | [y](roles.md) |', linksOf('aws'));

  assert.equal(steps.kind, 'steps');
  assert.deepEqual(steps.items.map((item) => item.map(({ kind }) => kind)), [['paragraph', 'code'], ['paragraph', 'steps']]);
  assert.equal(steps.items[0][1].text, 'run it');
  assert.deepEqual([table.head.map(plainText), table.rows[0].map(plainText)], [['A', 'B'], ['x', 'y']]);
  assert.equal(table.rows[0][1][0].href, '/guide/roles');
});

test('a policy still has no tables and no links to our pages', () => {
  assert.deepEqual(parseMarkdown('| A | B |\n| --- | --- |\n| x | y |').map(({ kind }) => kind), ['paragraph']);
  assert.doesNotMatch(JSON.stringify(parseMarkdown('[roles](roles.md) [ai](/guide/ai)')), /"kind":"link"/);
});

test('no guide has HTML, which would stay visible as text', () => {
  for (const [name, source] of sources) assert.doesNotMatch(source.replaceAll(/```[\s\S]*?```|`[^`]*`/g, ''), /<\/?[a-z]+[ >]/i, name);
});
