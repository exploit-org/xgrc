import test from 'node:test';
import assert from 'node:assert/strict';
import { API } from '../src/constant/api.ts';
import { laptopsOf, problemsOf, stateOfComputer, stateOfLaptop } from '../src/util/computer.ts';
import { addClass, isLowerClass, moveClass, placesOf, removeClass, weakenedClasses } from '../src/util/data-class.ts';
import { applyFilters, choicesOf, hasWords } from '../src/util/filters.ts';
import { emptyPlan, planOf, problemsOfPlan, toDecision } from '../src/util/risk-plan.ts';
import { ExampleApi } from './support/example/ExampleApi.ts';

const NOW = Date.parse('2026-12-25T18:00:00Z');
const TODAY = '2026-12-25';
const large = new ExampleApi('large', NOW);
const get = (path, query = {}) => large.request('GET', path, new URLSearchParams(query)).body;

test('a search finds words in any order and without their accents', () => {
  assert.deepEqual(['okafor mira', 'zoe', '', 'mira x'].map((query) => hasWords(['Mira', null, 'Okafor', 'Zoë'], query)), [true, true, true, false]);
});

test('filters work together, and an unknown one leaves everything', () => {
  const filters = [{ id: 'color', matches: (item, choice) => item.color === choice }, { id: 'big', matches: (item) => item.big }];
  const items = [{ color: 'red', big: true }, { color: 'red', big: false }, { color: 'blue', big: true }];

  assert.deepEqual([{}, { color: 'red' }, { color: 'red', big: 'yes' }, { other: 'x', color: '' }].map((chosen) => applyFilters(items, filters, chosen).length), [3, 2, 1, 3]);
  assert.deepEqual(choicesOf([{ id: 'b', name: 'B' }, null, { id: 'a', name: 'A' }, { id: 'b', name: 'B' }], (item) => item).map(({ id }) => id), ['a', 'b']);
});

test('each decision about a risk asks only for what it needs', () => {
  const method = get(API.method);
  const [low, high] = [{ likelihood: 0, impact: 0 }, { likelihood: 2, impact: 2 }];
  const ask = (change, situation = {}) => problemsOfPlan({ ...emptyPlan(TODAY, []), ...change }, { method, level: high, today: TODAY, decides: true, alone: false, ...situation });

  assert.deepEqual(ask({ treatment: 'MITIGATE' }), { dueBy: 'required', residual: 'choose' });
  assert.deepEqual(ask({ treatment: 'MITIGATE', residual: high }, { level: low }), { residual: 'notHigher' }, 'A small risk needs no day');
  assert.deepEqual(['2026-12-25', '2027-12-26', '2027-12-25'].map((dueBy) => ask({ treatment: 'MITIGATE', residual: low, dueBy }).dueBy), ['dateFuture', 'dateYear', undefined]);
  assert.deepEqual(ask({ treatment: 'AVOID' }), { avoidance: 'required', dueBy: 'required' });
  assert.deepEqual(ask({ treatment: 'TRANSFER', residual: low }), { to: 'required' });
  assert.deepEqual(ask({ treatment: 'ACCEPT' }), { accept: 'required' });
  assert.deepEqual(ask({ treatment: 'ACCEPT' }, { alone: true }), { accept: 'required', exception: 'required' });
  assert.deepEqual(ask({ treatment: 'ACCEPT' }, { decides: false }), { accept: 'onlyDecider' });
  assert.deepEqual(ask({ treatment: 'ACCEPT' }, { level: low, decides: false }), { reason: 'required' });
});

test('a decision keeps nothing of the one before', () => {
  const method = get(API.method);
  const level = { likelihood: 2, impact: 2 };
  const plan = { ...emptyPlan(TODAY, [{ controlId: 'access.mfa', key: true }]), reason: 'Old', dueBy: '2027-02-01', to: 'Insurance', reference: ' CY-1 ', avoidance: ' Cards ', residual: { likelihood: 0, impact: 1 } };
  const decide = (treatment, change = {}) => {
    const { protections: _protections, ...decision } = toDecision({ ...plan, treatment, ...change }, level, method);

    return decision;
  };
  const nothing = { reason: null, acceptance: null, dueBy: null, doneOn: null, transfer: null, avoidance: null };

  assert.deepEqual(decide('MITIGATE'), { ...nothing, treatment: 'MITIGATE', residual: plan.residual, dueBy: '2027-02-01' });
  assert.deepEqual(decide('TRANSFER'), { ...nothing, treatment: 'TRANSFER', residual: plan.residual, transfer: { to: 'Insurance', vendorId: null, reference: 'CY-1' } });
  assert.deepEqual(decide('TRANSFER', { vendorId: 'aws' }).transfer, { to: null, vendorId: 'aws', reference: 'CY-1' });
  assert.deepEqual(decide('AVOID'), { ...nothing, treatment: 'AVOID', residual: { likelihood: 0, impact: 2 }, dueBy: '2027-02-01', avoidance: 'Cards' });
  assert.deepEqual(decide('ACCEPT').residual, level, 'Accepting makes nothing smaller');
  assert.equal(decide('ACCEPT').acceptance.until, '2027-12-25');

  const accepted = planOf({ treatment: 'ACCEPT', reason: 'Fine', protections: [], dueBy: null, acceptance: null, transfer: null, avoidance: null, residual: level }, TODAY);

  assert.deepEqual([accepted.reason, accepted.residual], ['Fine', { likelihood: null, impact: null }], 'Nobody has said what would remain');
});

const CLASSES = [
  { id: 'public', name: 'Public', importance: 'BASIC', kinds: 1, systems: 1, vendors: 0 },
  { id: 'internal', name: 'Internal', importance: 'IMPORTANT', kinds: 2, systems: 3, vendors: 1 },
  { id: 'secret', name: 'Secret', importance: 'CRITICAL', kinds: 4, systems: 2, vendors: 2 }
];
const classes = { classes: CLASSES.map(({ id, name, importance }) => ({ id, name, importance })), replacedClasses: [] };

test('a removed class hands its data on, also when the next one goes too', () => {
  const once = removeClass(classes, 2, 'internal');
  const twice = removeClass(once, 1, 'public');

  assert.deepEqual(once.replacedClasses, [{ id: 'secret', by: 'internal' }]);
  assert.deepEqual([twice.classes.map(({ id }) => id), twice.replacedClasses], [['public'], [{ id: 'secret', by: 'public' }, { id: 'internal', by: 'public' }]]);
  assert.deepEqual(removeClass(addClass(classes), 3, null), classes, 'A new one was never used');
  assert.deepEqual(moveClass(classes, 2, 0).classes.map(({ id }) => id), ['secret', 'public', 'internal']);
});

test('the page says which classes would ask for less', () => {
  const weaker = (value) => weakenedClasses(CLASSES, value).map(({ id }) => id);

  assert.deepEqual([classes, removeClass(classes, 2, 'internal'), removeClass(classes, 0, 'internal')].map(weaker), [[], ['secret'], []]);
  assert.deepEqual(weaker({ ...classes, classes: classes.classes.map((item) => ({ ...item, importance: 'BASIC' })) }), ['internal', 'secret']);
  assert.deepEqual([isLowerClass(CLASSES, 'secret', 'public'), isLowerClass(CLASSES, 'public', 'public'), isLowerClass(CLASSES, 'public', 'secret')], [true, false, false]);
  assert.deepEqual(placesOf({ systems: [{ name: 'A' }, { name: 'B' }], vendors: [{ name: 'C' }] }, 2, (count) => `${count} more`), ['A', 'B', '1 more']);
});

test('a computer is free only when it was never given away or has come back wiped', () => {
  const holder = { personId: 'a', name: 'A' };
  const state = (change) => stateOfComputer({ holder, returnedOn: null, wipedOn: null, holderWorksHere: true, ...change });

  assert.deepEqual([state({}), state({ holderWorksHere: false }), state({ holder: null, returnedOn: TODAY }), state({ holder: null, returnedOn: TODAY, wipedOn: TODAY }), state({ holder: null })], ['assigned', 'holderLeft', 'toWipe', 'available', 'available']);
});

test('a laptop that is recorded and read is one laptop, and nobody hides behind the other list', () => {
  const holder = { personId: 'a', name: 'A' };
  const record = { id: 'pc-1', holder, returnedOn: null, wipedOn: null, holderWorksHere: true };
  const read = { id: 'r1', computerId: null, person: holder, personWorksHere: true, assigned: true, named: true, readings: [{ diskEncryption: 'on', screenLock: 'unknown', osAccepted: 'unknown', silent: false }] };
  const state = (records, change) => stateOfLaptop(laptopsOf(records, [{ ...read, ...change }]).at(-1));

  assert.deepEqual(laptopsOf([record], [{ ...read, computerId: 'pc-1' }, { ...read, id: 'r2' }]).map((item) => [item.id, item.record !== null, item.read !== null]), [['pc-1', true, true], ['r2', false, true]]);
  assert.deepEqual([state([], {}), state([], { personWorksHere: false }), state([], { person: null, assigned: false }), state([], { person: null, assigned: null })], ['assigned', 'holderLeft', 'nobody', 'unclear']);
  assert.equal(state([record], { computerId: 'pc-1', personWorksHere: false }), 'holderLeft', 'the tool still names somebody who left');
  assert.equal(state([{ ...record, holder: null, returnedOn: TODAY }], { computerId: 'pc-1' }), 'toWipe');
  assert.equal(state([{ ...record, holder: null, returnedOn: TODAY }], { computerId: 'pc-1', personWorksHere: false }), 'holderLeft', 'somebody who left used it after the return');
  assert.equal(state([{ ...record, holder: null }], { computerId: 'pc-1', person: null, assigned: false }), 'nobody', 'somebody unknown uses a laptop from the stock');
  assert.deepEqual(problemsOf({ read }), [], 'what the tool does not tell is no problem to repair');
  assert.deepEqual(problemsOf({ read: { ...read, readings: [{ diskEncryption: 'off', screenLock: 'off', osAccepted: 'no', silent: true }] } }), ['disk', 'lock', 'system', 'contact']);
});

test('the large company is as large as promised', () => {
  const counts = { systems: get(API.systems).systems.length, assets: get(API.assets).total, risks: get(API.risks).length, people: get(API.people).length, vendors: get(API.vendors).length, frameworks: get(API.frameworks).length, policies: get(API.policies).length };

  assert.deepEqual({ ...counts, people: counts.people >= 480 }, { systems: 100, assets: 5_000, risks: 300, people: true, vendors: 40, frameworks: 15, policies: 40 });
  assert.equal(get(API.assets, { limit: '500', offset: '4900' }).assets.length, 100);
});
