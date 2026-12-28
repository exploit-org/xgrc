import test from 'node:test';
import assert from 'node:assert/strict';
import { text } from '../src/text/text.ts';
import { guessColumns, looksLikeHeader, NO_VALUES, readDay, readRows } from '../src/util/paste.ts';
import { parseTable } from '../src/util/table-text.ts';

test('a table from Excel keeps quotes, line breaks and empty cells', () => {
  assert.deepEqual(parseTable('Name\tNote\r\nSlack\t"two\nlines"\r\n\r\n"a ""b"""\t'), [
    ['Name', 'Note'],
    ['Slack', 'two\nlines'],
    ['a "b"', '']
  ]);
  assert.deepEqual(parseTable('a; b, c; d'), [['a', 'b, c', 'd']]);
  assert.deepEqual(parseTable('  \n'), []);
});

test('columns are found by their names in both languages, or taken in order', () => {
  const columns = (header, kind) => {
    const { serial, model, holder, issuedOn, name, purpose, owner } = guessColumns(header, kind, header.length);

    return kind === 'computer' ? [model, serial, holder, issuedOn] : [name, purpose, owner];
  };

  assert.deepEqual(columns(['User', 'Serial', 'Model', 'Issued'], 'computer'), [2, 1, 0, 3]);
  assert.deepEqual(columns(['Кто отвечает', 'Название', 'Для чего'], 'vendor'), [1, 2, 0]);
  assert.deepEqual(columns(['Vendor', 'Country'], 'vendor'), [0, null, null]);

  const { model, serial, holder, issuedOn } = guessColumns(null, 'computer', 3);

  assert.deepEqual([model, serial, holder, issuedOn], [0, 1, 2, null]);
  assert.equal(looksLikeHeader(['Model', 'Serial number'], 'computer'), true);
  assert.equal(looksLikeHeader(['MacBook Pro 14', 'C02X1', 'Theo'], 'computer'), false);
  assert.equal(looksLikeHeader(['Slack', 'service for chat', 'Dana'], 'vendor'), false, 'One word in the data is no header');
});

test('a day that means two things in two countries is not guessed', () => {
  assert.deepEqual(['2026-03-12', '12.3.2026', '1.12.2025'].map(readDay), ['2026-03-12', '2026-03-12', '2025-12-01']);
  for (const value of ['03/12/2026', '12.13.2026', '2026-02-30', 'March', '']) assert.equal(readDay(value), null, value);
});

test('a row with a problem says which one', () => {
  const read = (rows, kind, columns, known) => readRows(rows, { kind, columns: { ...guessColumns(null, kind, 0), ...columns }, forAll: { ...NO_VALUES, issuedOn: '2026-01-02', owner: 'Dana' }, known, isPerson: (name) => ['Theo', 'Dana'].includes(name), words: text.paste }).map(({ problems }) => problems);

  assert.deepEqual(read([['Air', 'A1', 'Theo'], ['Air', 'a1', 'Dana'], ['Air', '', 'Dana'], ['Air', 'B2', '']], 'computer', { model: 0, serial: 1, holder: 2 }, []), [[], ['Duplicate row'], ['Missing: Serial number'], []]);
  assert.deepEqual(read([['Air', 'A1', 'Theo', '3/4/2026']], 'computer', { model: 0, serial: 1, holder: 2, issuedOn: 3 }, []), [['Use the format 2026-03-12 instead of "3/4/2026"']]);
  assert.deepEqual(read([['Air', 'A1', 'Bo']], 'computer', { model: 0, serial: 1, holder: 2 }, []), [['"Bo" is not in the list of people']], 'Only a known person has a laptop');
  assert.deepEqual(read([['Stripe', 'money'], ['x'.repeat(201), 'long']], 'vendor', { name: 0, purpose: 1 }, ['stripe']), [['Already exists'], ['Too long: Name']]);
});
