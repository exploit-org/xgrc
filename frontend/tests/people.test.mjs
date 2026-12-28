import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { byDanger, closedSignIns, isIn, joinDirection, matchesPerson, partsOfPeople, placesOf, sharedNames } from '../src/util/account.ts';
import { findItems } from '../src/util/filters.ts';
import { addressed, certainFirst, namesakeHint, personNamed } from '../src/util/person.ts';
import { changesToShow, lacksReason, takerOf } from '../src/util/proposal.ts';
import { text } from '../src/text/text.ts';
import { ExampleApi } from './support/example/ExampleApi.ts';

const NOW = Date.parse('2026-12-25T18:00:00Z');
const NAMES = { GOOGLE: 'Google', GITHUB: 'GitHub', GITLAB: 'GitLab', AWS: 'AWS', GOOGLE_CLOUD: 'Google Cloud', ORACLE_CLOUD: 'Oracle Cloud', KEYCLOAK: 'Keycloak', ENTRA: 'Microsoft', AWS_IDENTITY_CENTER: 'AWS sign-in' };
const account = (provider, change = {}) => ({ provider, place: 'one', state: 'ACTIVE', administrator: 'NO', secondFactor: 'ON', login: 'x', email: '', ...change });
const person = (id, name, change = {}) => ({ id, name, email: `${id}@x.example`, active: true, accounts: [], attention: [], sameAs: null, githubName: null, ...change });

const example = () => {
  const api = new ExampleApi('company', NOW);
  const send = (method, path, body, who = 'dana') => api.request(method, path, new URLSearchParams(), body, who);
  const read = (path, who) => send('GET', path, undefined, who).body;
  const confirm = () => send('POST', '/v1/proposals/decisions', { decisions: read('/v1/proposals', 'anna').waiting.filter(({ mayConfirm }) => mayConfirm).map(({ id }) => ({ id, confirmed: true, comment: null, ownReason: null })) }, 'anna');

  return { send, read, confirm };
};

test('who can still get in stands first, and calm people stand after everybody with a question', () => {
  const people = [
    person('weak', 'Bo', { attention: ['NO_SECOND_FACTOR'] }),
    person('calm', 'Al'),
    person('same', 'Cy', { sameAs: { personId: 'calm', name: 'Al', why: 'SAME_EMAIL' } }),
    person('admin', 'Di', { attention: ['NO_SECOND_FACTOR'], accounts: [account('GITHUB', { administrator: 'YES' })] }),
    person('looks', 'Ed', { attention: ['LOOKS_LEFT'] }),
    person('open', 'Fa', { active: false, attention: ['LEFT_BUT_OPEN'] }),
    person('gone', 'Gi', { active: false })
  ];
  const { urgent, others, left } = partsOfPeople(people);

  assert.deepEqual(urgent.map(({ id }) => id), ['open', 'looks', 'admin', 'same', 'weak']);
  assert.deepEqual([others, left].map((part) => part.map(({ id }) => id)), [['calm'], ['gone']]);
});

test('an entry that can be a program stands behind every person, wherever somebody is chosen', () => {
  const people = [person('sync', 'Backup', { uncertain: true }), person('zoe', 'Zoe Lang', { uncertain: false }), person('app', 'App', { uncertain: true }), person('ada', 'Ada Berg', { uncertain: false })];
  const idsOf = (list) => list.map(({ id }) => id);

  assert.deepEqual(idsOf(certainFirst(people)), ['zoe', 'ada', 'sync', 'app'], 'The order of the server stays inside of both parts');
  assert.deepEqual(idsOf(partsOfPeople(people).others), ['ada', 'zoe', 'app', 'sync']);
});

test('two entries of one person are one question, and joining them needs as few people as possible', () => {
  const same = (id, other, change) => person(id, id, { sameAs: { personId: other, name: other, why: 'SAME_EMAIL' }, ...change });
  const { urgent, others } = partsOfPeople([same('b', 'a'), same('a', 'b'), same('c', 'd', { attention: ['LOOKS_LEFT'] }), same('d', 'c')]);

  assert.deepEqual([urgent, others].map((part) => part.map(({ id }) => id)), [['c', 'a', 'd'], ['b']]);

  const entry = (looksAfter, count) => ({ looksAfter, accounts: Array.from({ length: count }, () => account('GOOGLE')) });
  const goes = (own, other) => (joinDirection(own, other).from === own ? 'own' : 'other');

  assert.deepEqual([goes(entry(0, 1), entry(0, 1)), goes(entry(1, 0), entry(0, 1)), goes(entry(0, 1), entry(0, 0)), goes(entry(0, 1), entry(1, 0)), goes(entry(0, 0), entry(0, 1))], ['own', 'other', 'other', 'own', 'own']);
});

test('only an open account without a second factor counts as one, and silence is not the same', () => {
  const weak = (change) => isIn(person('a', 'A', { accounts: [account('GITHUB', change)] }), 'factor');

  assert.deepEqual([weak({ secondFactor: 'OFF' }), weak({ secondFactor: 'UNKNOWN' }), weak({ secondFactor: 'ELSEWHERE' }), weak({ secondFactor: 'OFF', state: 'SUSPENDED' })], [true, false, false, false]);
  assert.equal(isIn(person('a', 'A', { accounts: [account('GITHUB', { administrator: 'YES', state: 'GONE' })] }), 'administrators'), false);
});

test('a closed account says that somebody left only where people sign in', () => {
  const closed = { state: 'SUSPENDED' };

  assert.deepEqual(closedSignIns([account('GITHUB', closed), account('AWS', closed), account('GOOGLE'), account('ENTRA', closed), account('KEYCLOAK', { state: 'GONE' })]).map(({ provider }) => provider), ['ENTRA', 'KEYCLOAK']);
});

test('two companies in one service are told apart, and one is not repeated', () => {
  assert.deepEqual(placesOf([account('GOOGLE'), account('GOOGLE'), account('GITHUB')], NAMES), ['Google', 'GitHub']);
  assert.deepEqual(placesOf([account('GOOGLE'), account('GOOGLE', { place: 'two' })], NAMES), ['Google (one)', 'Google (two)']);
});

test('a person is found by any part of the name, the address or an account, also without accents', () => {
  const zoe = person('zoe', 'Zoë Müller', { accounts: [account('GITHUB', { login: 'night-owl' })] });

  assert.deepEqual(['zoe', 'mul zo', 'zoe@x', 'OWL', ' '].map((query) => matchesPerson(zoe, query)), [true, true, true, true, true]);
  assert.equal(matchesPerson(zoe, 'zoe smith'), false);
  assert.deepEqual(findItems([{ id: 'kim', name: 'Al Stone', detail: 'kim@x.example' }, { id: 'b', name: 'Lee Kim Park' }], 'KIM par').map(({ id }) => id), ['b'], 'Every word counts');
  assert.deepEqual(findItems([{ id: 'kim', name: 'Al Stone', detail: 'kim@x.example' }, { id: 'b', name: 'Lee Kim Park' }], 'kim').map(({ id }) => id), ['b', 'kim'], 'A name stands before an address');
});

test('two people of one name are never mixed up', () => {
  const people = [person('a', 'Bo Kim'), person('b', 'Bo Kim'), person('c', 'Cy'), person('d', 'Dee', { active: false })];
  const withoutEmail = people.map((item) => ({ ...item, email: null }));

  assert.deepEqual([...sharedNames(people)], ['Bo Kim']);
  assert.equal(personNamed('Bo Kim', people), null);
  assert.deepEqual([namesakeHint('bo kim', null, people), namesakeHint('Bo Kim', 'a', people), namesakeHint('Cy', 'c', people)], ['two', null, null]);
  assert.deepEqual([namesakeHint('Bo Kim', null, withoutEmail), namesakeHint('Bo Kim', 'a', withoutEmail)], ['twoWithoutEmail', 'twoWithoutEmail']);
  assert.deepEqual([addressed('Bo Kim', 'b', people), addressed('Cy', 'c', people)], ['Bo Kim, b@x.example', 'Cy']);
});

test('an unknown account that can do everything stands first', () => {
  const stray = (login, administrator, suggestion) => ({ account: account('AWS', { login, administrator }), suggestion });

  assert.deepEqual([stray('plain', 'UNKNOWN', null), stray('known', 'NO', {}), stray('root', 'YES', null)].toSorted(byDanger).map((item) => item.account.login), ['root', 'known', 'plain']);
});

test('the second person reads which accounts move and to whom', () => {
  const accounts = (from, to) => ({ field: 'accounts', from, to });
  const item = (name, reasons, change) => ({ kind: 'PERSON', target: { kind: 'PERSON', id: name }, name, reasons, why: null, changes: [change] });
  const items = [item('E. Rossi', ['ACCOUNT_RELEASED'], accounts('a, b, c', 'a, c')), item('Elena', [], accounts('x', 'x, b'))];

  assert.deepEqual(items.flatMap(changesToShow), [accounts('b', null), accounts(null, 'b')]);
  assert.equal(takerOf(items), 'Elena');
  assert.equal(takerOf(items.slice(0, 1)), null);
  assert.equal(takerOf([{ ...items[0], reasons: [] }, ...items]), 'Elena', 'Whoever loses an account never gets it');
  assert.equal(lacksReason({ kind: 'ACCOUNT', why: null, reasons: ['ACCOUNT_NOT_PERSONAL'], changes: [] }), false);
  assert.equal(lacksReason(items[0]), true);
});

test('the example lets one person do only what cannot hide an open account', () => {
  const { send, read, confirm } = example();
  const nobody = { personId: null, purpose: null, responsibleId: null };

  assert.equal(send('PUT', '/v1/accounts/github-emma-codes', { ...nobody, personId: 'emma' }).status, 200);
  assert.equal(send('PUT', '/v1/people/yusuf', { leftOn: '2026-12-20', engineer: false, githubName: null }).status, 200);
  assert.deepEqual(read('/v1/people/yusuf').summary.attention, ['LEFT_BUT_OPEN']);
  assert.equal(send('PUT', '/v1/people/yusuf', { leftOn: '2027-01-20', engineer: false, githubName: null }).status, 400);

  for (const [method, path, body] of [
    ['PUT', '/v1/people/jonas', { leftOn: null, engineer: false, githubName: null }],
    ['PUT', '/v1/accounts/github-tbrandt', nobody],
    ['POST', '/v1/people/elena-maps/joining', { into: 'elena' }]
  ]) {
    assert.equal(send(method, path, body).body.code, 'REASON_REQUIRED', path);
    assert.equal(send(method, path, { ...body, reason: 'Because' }).status, 202, path);
  }

  assert.equal(send('PUT', '/v1/accounts/keycloak-svc-import', { ...nobody, purpose: 'Imports orders', responsibleId: 'theo' }).status, 202, 'A purpose is a reason');
  assert.equal(send('POST', '/v1/people/hana/staying', { reason: 'We moved to Google' }).status, 202);
  assert.equal(send('POST', '/v1/people/emma/staying', { reason: 'x' }).status, 409);
  assert.equal(send('POST', '/v1/people/marta/erasure', { reason: 'Marta asked for it' }).status, 202);
  assert.equal(send('POST', '/v1/people/dana/erasure', { reason: 'x' }).status, 409);
  assert.equal(read('/v1/people/hana').waiting.author, 'Dana Weiss');
  assert.deepEqual(read('/v1/people/hana').summary.attention, ['LEFT_BUT_OPEN', 'LOOKS_LEFT'], 'Nothing changes before the answer');

  assert.ok(confirm().body.every(({ done }) => done));
  assert.deepEqual(read('/v1/people/hana').summary.attention, []);
  assert.deepEqual([read('/v1/people/marta').summary.name, read('/v1/people/marta').summary.email, read('/v1/people/marta').summary.erased], ['#957b519c', null, true]);
  assert.equal(send('GET', '/v1/people/elena-maps').status, 404);
  assert.equal(read('/v1/people/elena').summary.accounts.length, 2);
  assert.ok(read('/v1/accounts').strays.some(({ account: { login } }) => login === 'tbrandt'));
});

test('whoever says that two people are not one does it alone, and only about this pair', () => {
  const { send, read } = example();

  assert.equal(send('POST', '/v1/people/elena/difference', { other: 'elena-maps' }).status, 200);
  assert.deepEqual(['elena', 'elena-maps'].map((id) => read(`/v1/people/${id}`).summary.sameAs), [null, null]);
  assert.equal(send('POST', '/v1/people/elena/difference', { other: 'nobody' }).status, 404);
  assert.equal(send('POST', '/v1/people/elena/difference', { other: 'elena-maps' }, 'anna').status, 403);
});

test('somebody who only chooses a colleague sees no address, no account and nothing that is wrong', () => {
  for (const item of example().read('/v1/people', 'theo')) assert.deepEqual([item.email, item.accounts, item.attention, item.sameAs], [null, [], [], null]);
});
