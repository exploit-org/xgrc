import test from 'node:test';
import assert from 'node:assert/strict';
import { POLICY_TEMPLATES } from './support/example/catalog.ts';
import { plural } from '../src/text/plural.ts';
import { COMPANY_PLACE, POLICY_QUESTIONS } from '../src/text/questions.ts';
import { text } from '../src/text/text.ts';
import { placesOf } from '../src/util/policy-places.ts';

/** Numbers, names, and lists of names. Texts take only these. */
const EXAMPLES = [[1, 1, 1, 1], [3, 2, 2, 2], ['a', 'b', 'c'], [['a', 'b'], 'c'], [['a'], 'c']];

function called(sentence, examples) {
  try {
    return sentence(...examples);
  } catch (failure) {
    if (!(failure instanceof TypeError)) throw failure;

    return [];
  }
}

function strings(value) {
  if (typeof value === 'string' || typeof value === 'number') return [String(value)];
  if (typeof value === 'function') return EXAMPLES.flatMap((examples) => strings(called(value, examples)));

  return Object.values(value).flatMap(strings);
}

/** Values that explain themselves. */
const NOTHING_TO_SAY = ['.assets.importance.because.OPEN', '.assets.importance.because.OVERRIDE'];

function emptyTexts(value, path = '') {
  if (typeof value !== 'object') return value === '' ? [path] : [];

  return Object.entries(value).flatMap(([name, item]) => emptyTexts(item, `${path}.${name}`)).sort();
}

test('no text is empty, and all of them are English', () => {
  assert.deepEqual(emptyTexts(text), NOTHING_TO_SAY);
  for (const item of strings(text)) assert.doesNotMatch(item, /[^\p{Script=Latin}\p{Script=Common}]/u, item);
});

/** A page is for work. Whoever needs an explanation of the page itself finds it in the documentation. */
test('no text talks about the page or about what something means', () => {
  for (const item of strings(text)) assert.doesNotMatch(item, /\bthis (?:page|screen|list|tab)\b|\b(?:here you|you can|you will|means that|this means|in other words|what this)\b/i, item);
});

/** Whoever sits in front of a browser has no repository. The guides are pages of XGRC. */
test('no text and no command leads into the repository', () => {
  for (const item of strings(text)) assert.doesNotMatch(item, /\bREADME\b|\.md\b|\b(?:docs|deploy)\//, item);
});

test('the interface makes no claim that an auditor must make', () => {
  for (const item of strings(text)) {
    assert.doesNotMatch(item, /complian(?:t|ce)|certified|guarantee/i, item);
    assert.doesNotMatch(item, /\p{Extended_Pictographic}|!$/u, item);
  }
});

test('every empty place of the policy templates has a label', () => {
  const places = new Set(POLICY_TEMPLATES.flatMap(({ text }) => placesOf(text)).filter((place) => place !== COMPANY_PLACE));

  assert.deepEqual([...places].filter((place) => !Object.hasOwn(POLICY_QUESTIONS, place)), []);
  assert.deepEqual(Object.keys(POLICY_QUESTIONS).filter((place) => !places.has(place)), [], 'No template asks this any more');
});

test('numbers take the right form', () => {
  assert.deepEqual([1, 2].map((count) => plural(count, 'gap', 'gaps')), ['1 gap', '2 gaps']);
});
