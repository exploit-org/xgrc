import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fieldsOf, valueOfField } from '../src/util/rules.ts';

const field = (name, before, after) => ({ field: name, before, after, weaker: false });

test('of something new, everything is shown that is not in the heading', () => {
  const fields = [field('TITLE', null, 'a'), field('ACTION', null, 'b'), field('CARE', null, 'c'), field('LABEL', null, 'd'), field('REMEDIATION', null, 'e'), field('EXPRESSION', null, '!late')];

  assert.deepEqual(fieldsOf({ change: 'ADDED', fields }).map(({ field: name }) => name), ['ACTION', 'CARE', 'LABEL', 'REMEDIATION', 'EXPRESSION']);
  assert.deepEqual(fieldsOf({ change: 'CHANGED', fields }), fields);
});

test('values of the API get words, and unknown ones stay as they are', () => {
  assert.equal(valueOfField('MAX_AGE', 'PT48H'), '2 days');
  assert.equal(valueOfField('SEVERITY', 'HIGH'), 'High');
  assert.equal(valueOfField('WHEN_EMPTY', 'PROVES'), 'passes');
  assert.equal(valueOfField('CARE', null), 'nothing');
  assert.equal(valueOfField('SEVERITY', 'toString'), 'toString');
});
