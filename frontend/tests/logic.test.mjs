import test from 'node:test';
import assert from 'node:assert/strict';
import { addMonths, isOver } from '../src/util/calendar.ts';
import { parseMarkdown } from '../src/util/markdown.ts';
import { mergeChanges, overlaps } from '../src/util/merge.ts';
import { shortName } from '../src/util/name.ts';
import { changedWords, changesBetween } from '../src/util/policy-changes.ts';
import { splitReferences } from '../src/util/references.ts';

test('Markdown never becomes HTML, an image or an unsafe link', () => {
  assert.deepEqual(parseMarkdown('<img src=x onerror=alert(1)>\n\n<script>alert(1)</script>'), [
    { kind: 'paragraph', children: [{ kind: 'text', text: '<img src=x onerror=alert(1)>' }] },
    { kind: 'paragraph', children: [{ kind: 'text', text: '<script>alert(1)</script>' }] }
  ]);
  assert.deepEqual(parseMarkdown('![a logo](https://evil.example/x.png)'), [{ kind: 'paragraph', children: [{ kind: 'text', text: 'a logo' }] }]);

  for (const href of ['javascript:alert(1)', 'JaVaScRiPt:alert(1)', 'data:text/html,x', 'vbscript:x', '//evil.example', '/auth/logout', 'file:///etc/passwd'])
    assert.doesNotMatch(JSON.stringify(parseMarkdown(`[click](${href})`)), /"kind":"link"/, href);

  assert.match(JSON.stringify(parseMarkdown('[docs](https://example.com/a) and [mail](mailto:a@example.com)')), /"href":"https:\/\/example.com\/a".*"href":"mailto:a@example.com"/);
});

test('Markdown knows the parts that policies use', () => {
  const kinds = parseMarkdown('# One\ntext **bold** and *it* `x`\nmore\n\n- a\n- b\n  c\n\n1. x\n2. y\n\n> said\n\n---\n```\ncode **x**\n```').map(({ kind }) => kind);

  assert.deepEqual(kinds, ['heading', 'paragraph', 'list', 'list', 'quote', 'line', 'code']);
  assert.deepEqual(parseMarkdown('- a\n  b')[0].items, [[{ kind: 'text', text: 'a b' }]]);
  assert.deepEqual(parseMarkdown('snake_case_name'), [{ kind: 'paragraph', children: [{ kind: 'text', text: 'snake_case_name' }] }]);
});

test('a hostile text cannot stop the page', () => {
  // As long as a document may be. The preview reads it again with every key.
  for (const part of ['**', '*a', '[', '![', '[a](', '[a](b ', '[a](b "', '`', '> ', '#', '**a*b*', '_a']) {
    const text = part.repeat(Math.floor(100_000 / part.length));
    const started = process.cpuUsage();

    parseMarkdown(text);

    // Time of the processor, because other programs on the computer make the clock on the wall useless.
    const { user, system } = process.cpuUsage(started);
    const spent = Math.round((user + system) / 1_000);

    assert.ok(spent < 1_000, `${part}: ${spent} ms`);
  }
});

test('a link keeps a long address and a title', () => {
  const href = `https://example.com/${'a'.repeat(1_900)}`;

  assert.deepEqual(parseMarkdown(`[Guide](${href} "How to")`), [{ kind: 'paragraph', children: [{ kind: 'link', href, children: [{ kind: 'text', text: 'Guide' }] }] }]);
});

test('a conflict keeps what I changed and takes the rest from the other person', () => {
  const base = { name: 'A', owner: 'Dana', data: ['x'] };
  const mine = { ...base, owner: 'Theo' };
  const theirs = { ...base, name: 'B' };

  assert.deepEqual(mergeChanges(base, mine, theirs), { name: 'B', owner: 'Theo', data: ['x'] });
  assert.equal(overlaps(base, mine, theirs), false);
  assert.equal(overlaps(base, mine, { ...base, owner: 'Mira' }), true);
});

const TEXT = {
  category: 'SECURITY',
  topics: ['a'],
  title: '[[company]] policy',
  purpose: 'p',
  scope: 's',
  body: { format: 'RULES', sections: [{ title: 'One', statements: [{ id: 'AC-1', text: 'Every [[interval]] months at [[company]]', controls: [] }] }] }
};

test('the change view shows only what differs', () => {
  const next = structuredClone(TEXT);

  next.body.sections[0].statements = [
    { id: 'AC-1', text: 'Every 3 months at [[company]]', controls: [] },
    { id: 'AC-2', text: 'New', controls: [] }
  ];
  assert.deepEqual(changesBetween(TEXT, next).map(({ where, before }) => [where, before === null]), [['AC-1', false], ['AC-2', true]]);
  assert.deepEqual(changesBetween(next, TEXT).map(({ where, after }) => [where, after === null]), [['AC-1', false], ['AC-2', true]]);
  assert.deepEqual(changesBetween(TEXT, TEXT), []);
  assert.deepEqual(changedWords('a b c d', 'a x y d'), { start: 'a', removed: 'b c', added: 'x y', end: 'd' });
  assert.deepEqual(changedWords('a a', 'a a a'), { start: 'a a', removed: '', added: 'a', end: '' });
});

test('a reference to a rule is found inside a sentence, and nothing else is', () => {
  assert.deepEqual(splitReferences('Ask (information-security#IS-5) or see operations#OP-18.'), [
    { text: 'Ask (' },
    { policyId: 'information-security', rule: 'IS-5' },
    { text: ') or see ' },
    { policyId: 'operations', rule: 'OP-18' },
    { text: '.' }
  ]);
  assert.deepEqual(splitReferences('По information-security#IS-17'), [{ text: 'По ' }, { policyId: 'information-security', rule: 'IS-17' }]);

  for (const text of ['', 'Write to #security', 'issue#12', 'a#is-5', 'AC-1']) assert.deepEqual(splitReferences(text), text ? [{ text }] : [], text);
});

test('a long cloud name becomes short, and a sentence stays whole', () => {
  assert.equal(shortName('arn:aws:cloudtrail:eu-west-1:123:trail/organization'), 'organization');
  assert.equal(shortName('acme/web'), 'web');
  assert.equal(shortName('Активов: 2'), 'Активов: 2');
  assert.equal(shortName('acme/web and 2 more'), 'web and 2 more');
  assert.equal(shortName('/boot/'), 'boot/');
  assert.equal(shortName('staff@id.acme.example:8443'), 'staff@id.acme.example:8443');
  assert.equal(shortName('fleet.acme.example:8080'), 'fleet.acme.example:8080');
  assert.equal(shortName('arn:aws:sns:eu-west-1:123:4567'), '4567');
});

test('days follow the rules of the server', () => {
  assert.equal(addMonths('2026-01-31', 1), '2026-02-28');
  assert.equal(addMonths('2026-03-31', -1), '2026-02-28');
  assert.equal(isOver('2026-12-25', Date.parse('2026-12-25T23:59:59Z')), false);
  assert.equal(isOver('2026-12-25', Date.parse('2026-12-26T00:00:00Z')), true);
});
