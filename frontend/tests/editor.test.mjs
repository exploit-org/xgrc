import test from 'node:test';
import assert from 'node:assert/strict';
import { continueList, mark } from '../src/util/markdown-edit.ts';
import { addRules, addSection, changedPlace, changeRule, changeSection, emptyPlacesOf, freeNumber, linesOf, maySave, moveRule, moveSection, prefixOf, removeRule, removeSection, spotOf, toDraft } from '../src/util/policy-editor.ts';
import { push, redo, startHistory, undo } from '../src/util/undo.ts';

const rule = (id, text = id) => ({ id, text, controls: [], howTo: null });
const policy = (...sections) => ({ title: 'Access control policy', topics: [], answers: [], audience: 'EVERYBODY', purpose: null, scope: null, body: { format: 'RULES', sections: sections.map((ids, index) => ({ title: `S${index}`, why: null, statements: ids.map((id) => rule(id)) })) } });
const ids = (text) => text.body.sections.map(({ statements }) => statements.map(({ id }) => id));
const value = (text, change = {}) => ({ text, owner: { personId: null, name: 'Team' }, changeSummary: ' New ', effectiveFrom: '2027-01-01', reviewBy: '2027-12-01', ...change });

test('a number is never used twice, also after its rule is gone', () => {
  const text = policy(['AC-2', 'AC-7'], ['AC-3']);

  assert.equal(freeNumber(text, 1), 8);
  assert.equal(freeNumber(removeRule(text, 'AC-7'), 8), 8, 'What a version has used stays used');
  assert.deepEqual([prefixOf(text), prefixOf(policy([])), prefixOf({ ...policy([]), title: 'Travel' }), prefixOf({ ...policy([]), title: 'A b c d e f' })], ['AC', 'AC', 'TP', 'ABCD']);
});

test('a rule moves step by step, and at the edge into the next section', () => {
  const text = policy(['A-1', 'A-2'], [], ['A-3']);

  assert.deepEqual(ids(moveRule(text, 'A-1', 1)), [['A-2', 'A-1'], [], ['A-3']]);
  assert.deepEqual(ids(moveRule(text, 'A-2', 1)), [['A-1'], ['A-2'], ['A-3']]);
  assert.deepEqual(ids(moveRule(text, 'A-3', -1)), [['A-1', 'A-2'], ['A-3'], []]);
  assert.deepEqual([moveRule(text, 'A-1', -1), moveRule(text, 'A-3', 1), moveRule(text, 'A-9', 1)].map(ids), [ids(text), ids(text), ids(text)]);
  assert.deepEqual(ids(moveSection(text, 0, 1)), [[], ['A-1', 'A-2'], ['A-3']]);
  assert.equal(moveSection(text, 2, 1), text);
  assert.deepEqual([ids(removeSection(text, 0)), ids(addSection(text, 1))], [[[], ['A-3']], [['A-1', 'A-2'], [], [], ['A-3']]]);
  assert.deepEqual([spotOf(text, 'A-3'), spotOf(text, 'A-9')], [{ section: 2, position: 0 }, null]);
});

test('pasted lines become rules without the marks of their list', () => {
  assert.deepEqual(linesOf('- One\r\n\n 2) Two\n• Three\n10. Four\n2 people'), ['One', 'Two', 'Three', 'Four', '2 people']);
  assert.deepEqual(addRules(policy(['A-1', 'A-2']), { section: 0, position: 1 }, [{ id: 'A-3', text: 'x' }]).body.sections[0].statements[1], rule('A-3', 'x'));
});

test('a draft is saved while a sentence is still empty', () => {
  const howTo = (title, location) => ({ title, location, version: null, checkedOn: '2026-12-25' });
  let text = addSection(policy(['A-1', 'A-2', 'A-3']), 1);

  text = changeRule(text, 'A-2', { text: ' ' });
  text = changeRule(text, 'A-1', { howTo: howTo('How', ' ') });
  text = changeRule(text, 'A-3', { howTo: howTo(' How ', 'wiki') });
  text = { ...text, title: ' ', answers: [{ questionId: 'q', place: 'A-2' }, { questionId: 'r', place: 'A-1' }] };

  const draft = toDraft(value(text));

  assert.deepEqual(ids(draft.text), [['A-1', 'A-3']], 'The empty rule and the empty section wait on the page');
  assert.deepEqual([draft.changeSummary, draft.text.title, draft.text.answers.map(({ place }) => place)], ['New', '[[Name]]', ['A-1']]);
  assert.deepEqual(draft.text.body.sections[0].statements.map((item) => item.howTo?.title ?? null), [null, 'How']);
  assert.equal(toDraft(value(changeSection(policy(['A-1']), 0, { title: '' }))).text.body.sections[0].title, '[[Section]]', 'A section with rules never disappears');
  assert.deepEqual([maySave(value(text)), maySave(value(text, { owner: { personId: null, name: ' ' } })), maySave(value({ ...text, body: { format: 'DOCUMENT', markdown: ' ' } }))], [true, false, false]);
});

test('empty places are found in the order of the page, with the words to replace', () => {
  const text = changeRule(changeSection(policy(['A-1']), 0, { why: 'For [[company]]' }), 'A-1', { text: 'Ask [[role]] or [[company]]' });

  assert.deepEqual(emptyPlacesOf(text), [
    { place: 'why/0', name: 'company', start: 4, end: 15 },
    { place: 'rule/A-1', name: 'role', start: 4, end: 12 },
    { place: 'rule/A-1', name: 'company', start: 16, end: 27 }
  ]);
});

test('letters in a row are one step back, and another sentence is the next one', () => {
  let history = startHistory('');

  history = push(history, 'a', 'one', 1_000);
  history = push(history, 'ab', 'one', 1_500);
  history = push(history, 'abc', 'two', 1_600);
  history = push(history, 'abcd', 'two', 9_000);
  assert.deepEqual(history.past, ['', 'ab', 'abc']);
  assert.equal(push(history, 'abcd', null, 9_100), history, 'Nothing has changed');

  const back = undo(undo(history));

  assert.deepEqual([back.present, redo(back).present, redo(redo(redo(back))).present], ['ab', 'abc', 'abcd']);
  assert.deepEqual(push(back, 'x', 'one', 9_200).future, [], 'A new sentence ends the way forward');
  assert.equal(undo(startHistory('x')).present, 'x');
});

test('the cursor goes to what a step back has changed', () => {
  const text = policy(['A-1', 'A-2']);

  assert.equal(changedPlace(text, changeRule(text, 'A-2', { text: 'new' })), 'rule/A-2');
  assert.equal(changedPlace(text, moveRule(text, 'A-2', -1)), 'rule/A-2');
  assert.equal(changedPlace(text, { ...text, audience: 'OWNERS' }), null);
});

/** The cursor as "|" or the chosen words between two of them. */
const at = (source) => {
  const start = source.indexOf('|');
  const rest = source.slice(start + 1);
  const end = rest.includes('|') ? rest.indexOf('|') : 0;

  return { text: source.replaceAll('|', ''), start, end: start + end };
};
const shown = ({ text, start, end }) => (start === end ? `${text.slice(0, start)}|${text.slice(start)}` : `${text.slice(0, start)}|${text.slice(start, end)}|${text.slice(end)}`);

test('the buttons of a text put marks and take them away', () => {
  const cases = [
    ['a |b| c', 'bold', 'a **|b|** c'],
    ['a **|b|** c', 'bold', 'a |b| c'],
    ['|', 'italic', '_|_'],
    ['a |b|', 'link', 'a [b](|https://|)'],
    ['one\ntw|o', 'heading', 'one\n## two|'],
    ['## tw|o', 'heading', 'two|'],
    ['|a\n- b|', 'numbers', '|1. a\n2. b|'],
    ['|- a\n- b|', 'list', '|a\nb|']
  ];

  for (const [before, kind, after] of cases) assert.equal(shown(mark(at(before), kind)), after, `${kind} on ${before}`);
});

test('a list goes on with the next line and ends with an empty one', () => {
  assert.equal(shown(continueList(at('- a|'))), '- a\n- |');
  assert.equal(shown(continueList(at('9. a|'))), '9. a\n10. |');
  assert.equal(shown(continueList(at('- a\n- |'))), '- a\n\n|', 'The next words are no part of the list');
  assert.deepEqual([continueList(at('text|')), continueList(at('- |a|'))], [null, null]);
});
