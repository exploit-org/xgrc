import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript';

const SOURCE = join(import.meta.dirname, '../src');
const VISIBLE_ATTRIBUTES = new Set(['aria-label', 'title', 'placeholder', 'alt', 'label', 'hint', 'action']);
const LETTER = /\p{L}/u;
/** The name of the signature algorithm is the same in every language. */
const NAMES = [': ed25519'];
const SMALLEST_CONTRAST = 4.5;

function files(directory, extension) {
  return readdirSync(directory, { withFileTypes: true, recursive: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(extension))
    .map((entry) => join(entry.parentPath, entry.name));
}

function visit(node, inspect) {
  inspect(node);
  ts.forEachChild(node, (child) => visit(child, inspect));
}

test('components take visible text from the dictionary', () => {
  const problems = [];

  for (const file of files(SOURCE, '.tsx')) {
    const tree = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);

    visit(tree, (node) => {
      if (ts.isJsxText(node) && LETTER.test(node.text) && !NAMES.includes(node.text.trim())) problems.push(`${file}: ${node.text.trim()}`);
      if (!ts.isJsxAttribute(node) || !node.initializer || !ts.isStringLiteral(node.initializer)) return;
      if (VISIBLE_ATTRIBUTES.has(node.name.getText()) && LETTER.test(node.initializer.text)) problems.push(`${file}: ${node.getText()}`);
    });
  }

  assert.deepEqual(problems, []);
});

test('components never set raw HTML, inline styles or script addresses', () => {
  for (const file of [...files(SOURCE, '.tsx'), ...files(SOURCE, '.ts')]) {
    const text = readFileSync(file, 'utf8');

    assert.doesNotMatch(text, /dangerouslySetInnerHTML|innerHTML|outerHTML|insertAdjacentHTML|document\.write/, file);
    assert.doesNotMatch(text, /\sstyle=|\beval\(|new Function|new (?:Shared)?Worker/, file);
  }
});

test('content is never invisible at the start of a movement', () => {
  const css = files(SOURCE, '.css').map((file) => readFileSync(file, 'utf8')).join('\n');
  const hiding = [...css.matchAll(/@keyframes ([\w-]+) \{\s*from \{[^}]*opacity: 0;/g)].map(([, name]) => name);
  const users = [...css.matchAll(/([^{}]+)\{[^{}]*animation: ([\w-]+)/g)].filter(([, , name]) => hiding.includes(name)).map(([, selector]) => selector.trim());

  assert.deepEqual(users, ['.skeleton'], 'When frames are late, a person must still be able to read');
  assert.doesNotMatch(/@starting-style \{[\s\S]*?\n\}/.exec(css)[0], /opacity/);
});

function luminance(color) {
  const [red, green, blue] = [1, 3, 5]
    .map((start) => parseInt(color.slice(start, start + 2), 16) / 255)
    .map((value) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));

  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrast(first, second) {
  const [light, dark] = [luminance(first), luminance(second)].sort((a, b) => b - a);

  return (light + 0.05) / (dark + 0.05);
}

test('texts have enough contrast on their backgrounds', () => {
  const base = readFileSync(join(SOURCE, 'styles/base.css'), 'utf8');
  const token = (name) => new RegExp(`--${name}: (#[0-9a-f]{6});`).exec(base)[1];
  const dim = token('dim');
  const areas = [...readFileSync(join(SOURCE, 'styles/area.css'), 'utf8').matchAll(/--area: (#[0-9a-f]{6});/g)].map(([, color]) => color);

  assert.equal(new Set(areas).size, 5);

  const pairs = [
    ...['#ffffff', token('soft'), token('hover'), token('selected'), '#fff1ed', '#fff7e2'].map((background) => [dim, background]),
    ['#1b0a05', token('coral')],
    ['#1b0a05', '#ff6c4f'],
    [token('bad-text'), '#ffffff'],
    [token('bad-text'), '#fff1ed'],
    ['#8a5f00', '#ffffff'],
    ['#a5a5ac', token('dark')],
    ['#c9c9ce', token('dark')],
    ['#ff8a6b', token('dark')],
    ['#e9e9ec', token('dark')],
    [token('ink'), '#b9dcff'],
    [token('ink'), '#ddd6fa'],
    ['#ffffff', '#167a42'],
    ...areas.map((background) => [token('ink'), background])
  ];

  for (const [text, background] of pairs) assert.ok(contrast(text, background) >= SMALLEST_CONTRAST, `${text} on ${background}: ${contrast(text, background).toFixed(2)}`);
});
