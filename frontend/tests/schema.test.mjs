import test from 'node:test';
import assert from 'node:assert/strict';
import { array, boolean, integer, nullable, object, oneOf, record, scalar, SchemaError, string } from '../src/util/schema.ts';

test('a schema accepts its own type and names the place of a wrong value', () => {
  const schema = object({ id: string, items: array(object({ count: integer })) }, { note: string });

  assert.deepEqual(schema.decode({ id: 'a', items: [{ count: 1 }] }), { id: 'a', items: [{ count: 1 }] });
  assert.deepEqual(schema.decode({ id: 'a', items: [], note: 'n' }), { id: 'a', items: [], note: 'n' });
  assert.throws(() => schema.decode({ id: 'a', items: [{ count: '1' }] }), { name: 'SchemaError', path: '$.items[0].count' });
  assert.throws(() => schema.decode({ items: [] }), { path: '$.id' });
  assert.throws(() => schema.decode({ id: 'a', items: [], note: null }), { path: '$.note' });
});

test('wrong kinds of values are rejected', () => {
  for (const [schema, value] of [
    [string, 1],
    [integer, 1.5],
    [integer, Number.MAX_SAFE_INTEGER + 1],
    [boolean, 'true'],
    [scalar, null],
    [scalar, {}],
    [oneOf(['A', 'B']), 'C'],
    [oneOf(['A']), 'toString'],
    [nullable(string), undefined],
    [array(string), { 0: 'a' }],
    [record(string), ['a']],
    [object({}), null],
    [object({}), []]
  ]) {
    assert.throws(() => schema.decode(value), SchemaError);
  }
});

test('unknown fields and inherited names never reach the page', () => {
  const schema = object({ id: string });

  assert.deepEqual(schema.decode({ id: 'a', secret: 'b' }), { id: 'a' });
  assert.throws(() => object({ toString: string }).decode({}), SchemaError);

  const decoded = record(string).decode(JSON.parse('{"__proto__": "x", "a": "b"}'));

  assert.equal(Object.getPrototypeOf(decoded), Object.prototype);
  assert.equal(decoded.a, 'b');
});
