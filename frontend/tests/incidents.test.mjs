import test from 'node:test';
import assert from 'node:assert/strict';
import { isDeadline, startOf, toDeadline, toMinutes } from '../src/util/duty.ts';
import { formatSize, nameOf, needsLook } from '../src/util/file.ts';
import { addedTo, minutesLeft, partToEdit, timeProblemOf, usedSquares, withMoment } from '../src/util/incident.ts';
import { formatDuration, fromLocalInput, minutesBetween, toLocalInput } from '../src/util/moment.ts';
import { hasProof, toProofs } from '../src/util/proof.ts';
import { isWebAddress } from '../src/util/safe-link.ts';
import { ExampleApi } from './support/example/ExampleApi.ts';

const NOW = Date.parse('2026-12-27T03:00:00Z');
const at = (time) => `2026-12-26T${time}:00.000Z`;
const TIMES = { began: null, noticed: at('22:00'), contained: null, stopped: null, restored: null, dataLostSince: null };

test('a duration has at most two units, and a deadline of 72 hours stays in hours', () => {
  assert.deepEqual([0, 59, 60, 75, 72 * 60, 95 * 60 + 59, 96 * 60, 10 * 1_440 + 61].map(formatDuration), ['0 min', '59 min', '1 h', '1 h 15 min', '72 h', '95 h 59 min', '4 d', '10 d 1 h']);
});

test('a moment goes through the field of the person and comes back the same', () => {
  const moment = '2026-07-05T08:09:00.000Z';

  assert.equal(fromLocalInput(toLocalInput(moment)), moment);
  assert.equal(toLocalInput(null), '');
  assert.equal(fromLocalInput(''), null);
  assert.equal(fromLocalInput('2026-13-45T99:99'), null);
  assert.equal(minutesBetween(at('22:00'), at('23:30')), 90);
});

test('the times of an incident keep their order', () => {
  const problem = (name, value, times = TIMES) => timeProblemOf(times, name, value, NOW);

  assert.equal(problem('began', at('21:00')), null);
  assert.equal(problem('began', null), null);
  assert.deepEqual(problem('began', at('22:01')), { kind: 'order', earlier: 'began', later: 'noticed' });
  assert.deepEqual(problem('noticed', at('20:00'), { ...TIMES, began: at('21:00') }), { kind: 'order', earlier: 'began', later: 'noticed' });
  assert.deepEqual(problem('contained', '2026-12-27T03:01:00.000Z'), { kind: 'future' });

  // An automatic block can come before anybody notices anything.
  assert.equal(problem('contained', at('21:30')), null);
  assert.deepEqual(problem('restored', at('20:00'), { ...TIMES, stopped: at('21:00') }), { kind: 'order', earlier: 'stopped', later: 'restored' });
});

test('data is lost up to the outage, or up to the moment when somebody noticed', () => {
  const lost = (value, times) => timeProblemOf(times, 'dataLostSince', value, NOW);

  assert.equal(lost(at('21:30'), TIMES), null);
  assert.deepEqual(lost(at('22:30'), TIMES), { kind: 'order', earlier: 'dataLostSince', later: 'noticed' });
  assert.deepEqual(lost(at('21:30'), { ...TIMES, stopped: at('21:00') }), { kind: 'order', earlier: 'dataLostSince', later: 'stopped' });
});

test('without an outage nothing works again', () => {
  const down = { ...TIMES, stopped: at('21:00'), restored: at('23:00') };

  assert.equal(withMoment(down, 'stopped', null).restored, null);
  assert.equal(withMoment(down, 'began', null).restored, at('23:00'));
});

test('a clock shows how much is used, and stays full after its end', () => {
  const duty = (hours) => ({ deadline: new Date(NOW + hours * 3_600_000).toISOString(), minutes: 72 * 60, state: 'RUNNING' });

  assert.equal(minutesLeft(duty(1), NOW), 60);
  assert.equal(minutesLeft(duty(-2), NOW), -120);
  assert.equal(minutesLeft({ deadline: null }, NOW), null);
  assert.deepEqual([72, 66, 36, 1, -5].map((hours) => usedSquares(duty(hours), NOW).used), [0, 1, 6, 12, 12]);
  assert.equal(usedSquares({ deadline: null, minutes: null, state: 'RUNNING' }, NOW), null);
});

test('the timeline says only what was added, and both sides of a real change', () => {
  assert.equal(addedTo(null, 'High'), 'High');
  assert.equal(addedTo('Authority', 'Authority, Customers'), 'Customers');
  assert.equal(addedTo('Low', 'High'), null);
  assert.equal(addedTo('Shop', 'Shopping'), null);
  assert.equal(addedTo('High', null), null);
});

test('every missing thing leads to a field', () => {
  const duties = [{ id: 'authority', decision: {} }, { id: 'customer', decision: null }];

  assert.deepEqual(
    ['CONTAINED', 'RESTORED', 'CAUSE', 'LESSONS', 'CORRECTIONS', 'PERSONAL_DATA', 'NOTIFICATIONS'].map((missing) => partToEdit(missing, duties)),
    ['contained', 'restored', 'cause', 'cause', 'correction', 'personalData', 'duty/customer']
  );
});

test('a deadline is written the way a law says it', () => {
  assert.deepEqual([null, 72 * 60, 30 * 1_440, 90].map(toDeadline), [{ unit: 'soon', amount: '' }, { unit: 'hours', amount: '72' }, { unit: 'days', amount: '30' }, { unit: 'hours', amount: '1.5' }]);

  for (const minutes of [null, 90, 1_440, 72 * 60, 30 * 1_440]) assert.equal(toMinutes(toDeadline(minutes)), minutes);

  assert.deepEqual([{ unit: 'soon', amount: '' }, { unit: 'hours', amount: '0' }, { unit: 'days', amount: 'x' }, { unit: 'days', amount: '2' }].map(isDeadline), [true, false, false, true]);
});

test('the time starts with what the duty is about', () => {
  assert.deepEqual([startOf('AWARE', true), startOf('AWARE', false), startOf('NOTICED', true)], ['PERSONAL', 'AWARE', 'NOTICED']);
});

test('a pasted picture gets a name of its own, and somebody looks at everything that no program can read', () => {
  assert.equal(nameOf({ name: 'image.png', type: 'image/png' }, NOW), 'Screenshot 2026-12-27 03.00.00.png');
  assert.equal(nameOf({ name: 'console.png', type: 'image/png' }, NOW), 'console.png');
  assert.deepEqual(['image/png', 'application/pdf', 'text/plain', ''].map((type) => needsLook({ type })), [true, true, false, false]);
  assert.deepEqual([12, 2_048, 1_572_864].map(formatSize), ['12 B', '2 KB', '1.5 MB']);
});

test('a proof is one file or one place, and only an address on the web becomes a link', () => {
  assert.deepEqual(toProofs({ files: [{ hash: 'a' }, { hash: 'b' }], link: ' Drive ' }), [{ location: null, fileHash: 'a' }, { location: null, fileHash: 'b' }, { location: 'Drive', fileHash: null }]);
  assert.equal(hasProof({ files: [], link: '  ' }), false);
  assert.deepEqual(['https://example.com/a', 'http://intranet/a', 'javascript:alert(1)', 'data:text/html,x', 'Company drive', 'file:///etc/passwd'].map(isWebAddress), [true, true, false, false, false, false]);
});

test('the large example has forty incidents, and one deadline has passed', () => {
  const { incidents, numbers } = new ExampleApi('large', NOW).request('GET', '/v1/incidents', new URLSearchParams()).body;

  assert.equal(incidents.length, 40);
  assert.equal(incidents.filter(({ overdue }) => overdue).length, 1);
  assert.ok(numbers.closed >= 10);
  assert.equal(new ExampleApi('quiet', NOW).request('GET', '/v1/incidents', new URLSearchParams()).body.total, 0);
  assert.equal(new ExampleApi('company', NOW).request('GET', '/v1/incidents', new URLSearchParams()).body.numbers, null);
});
