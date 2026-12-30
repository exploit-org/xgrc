import test from 'node:test';
import assert from 'node:assert/strict';
import { dueState, colorOfItem, decisionsIn } from '../src/util/due.ts';
import { otherSide } from '../src/util/area.ts';
import { stateOf } from '../src/util/policy.ts';
import { isQuestion } from '../src/util/proposal.ts';
import { formatNearDay } from '../src/util/time.ts';
import { text } from '../src/text/text.ts';
import { ExampleApi } from './support/example/ExampleApi.ts';

const NOW = Date.parse('2026-12-27T09:00:00Z');
const NONE = new URLSearchParams();
const OWNERS = { technology: 'theo', people: 'ines', contracts: 'emma', security: 'dana', decisions: 'anna' };

/** A company with a clock of its own, so that half a minute passes at once. */
function company(scenario = 'company') {
  let now = NOW;
  const api = new ExampleApi(scenario, () => now);
  const send = (method) => (path, body, person = 'dana') => api.request(method, path, NONE, body, person);

  return { get: (path, person) => send('GET')(path, undefined, person), post: send('POST'), put: send('PUT'), del: (path, person) => send('DELETE')(path, undefined, person), wait: (seconds) => void (now += seconds * 1000) };
}

function start(company, owners = OWNERS) {
  return company.post('/v1/start', { areas: company.get('/v1/start').body.areas.map(({ id, revision }) => ({ areaId: id, revision, personId: owners[id] })) });
}

test('one step of the start gives the areas, the dates and the drafts, and the same person never has both sides', () => {
  const own = company('start');

  assert.equal(own.get('/v1/me').body.startNeeded, true);
  assert.equal(own.get('/v1/me', 'anna').body.startNeeded, false, 'Only the lead starts');
  assert.equal(start(own, { ...OWNERS, decisions: 'dana' }).status, 400);
  assert.equal(own.get('/v1/tasks').body.length, 0, 'Nothing of a refused start stays');

  const { status, body } = start(own);

  assert.equal(status, 200);
  assert.deepEqual([body.tasks, body.policies], [22, 10]);
  assert.equal(own.get('/v1/me').body.startNeeded, false);
  assert.deepEqual(own.post('/v1/tasks/usual', {}).body.items, [], 'It can be repeated');

  const weeks = Map.groupBy(own.get('/v1/tasks').body, ({ dueBy }) => dueBy);

  assert.ok([...weeks.values()].every((tasks) => tasks.length <= 3));
});

test('an area is somebody’s at once, they see it until they have opened the owners, and a refusal is a to-do of the lead', () => {
  const own = company('start');

  start(own);
  assert.equal(own.get('/v1/areas').body[0].seen, false);
  own.get('/v1/me', 'theo');
  assert.deepEqual(own.get('/v1/my-work', 'theo').body.work.newAreas, [{ id: 'technology', name: 'Technology' }]);
  assert.equal(own.get('/v1/areas').body[0].seen, true);
  own.post('/v1/areas/opened', undefined, 'theo');
  assert.deepEqual(own.get('/v1/my-work', 'theo').body.work.newAreas, [], 'Until they open the page of the owners');
  assert.equal(own.post('/v1/areas/people/refusal', { reason: 'x' }, 'theo').status, 403);
  own.post('/v1/areas/technology/refusal', { reason: 'I only write the app' }, 'theo');

  const [first] = own.get('/v1/home').body.work.todo;

  assert.deepEqual([first.title, first.detail, first.action.target], ['Choose an owner for Technology', 'Theo Brandt: I only write the app', { kind: 'AREA', id: 'technology' }]);
  assert.equal(own.get('/v1/me').body.startNeeded, false, 'It is no new start');
});

test('whoever rated a system and gets it through the area is asked about once, and a change of the owner is no such question', () => {
  const { get, post, put } = company();
  const give = (id, owner) => {
    const { state: { sequence: _sequence, recordedBy: _by, recordedAt: _at, ...state } } = get(`/v1/systems/${id}`).body;

    return put(`/v1/systems/${id}`, { ...state, owner, confirmImpact: false });
  };
  const ratings = () => get('/v1/proposals').body.waiting.filter(({ items }) => items.some(({ reasons }) => reasons.includes('OWN_ANSWERS')));
  const area = (personId) => put('/v1/areas/technology', { revision: get('/v1/areas').body.find(({ id }) => id === 'technology').revision, personId });

  assert.equal(give('shop', { personId: 'dana', name: 'Dana Weiss' }).status, 202);
  assert.deepEqual(ratings().map(isQuestion), [false]);

  for (const id of ['shop', 'map']) assert.equal(give(id, null).status, 200);

  assert.equal(area('dana').status, 200);

  const [asked] = ratings().filter(isQuestion);

  assert.deepEqual(asked.items.map(({ name }) => name), ['Shop', 'Truck map']);
  assert.ok(get('/v1/my-work', 'anna').body.work.todo.some(({ title, action }) => title === 'Confirm how important 2 systems are' && action.kind === 'OPEN'));
  assert.equal(post('/v1/proposals/decisions', { decisions: [{ id: asked.id, confirmed: true, comment: null, ownReason: null }] }, 'anna').body[0].done, true);
  area('theo');
  area('dana');
  assert.deepEqual(ratings().filter(isQuestion), [], 'Somebody has looked at it');
});

test('another final decision waits for an approver who did not ask for it, also when they get it', () => {
  const { get, put } = company();
  const { revision } = get('/v1/areas').body.find(({ id }) => id === 'decisions');

  assert.equal(put('/v1/areas/decisions', { revision, personId: 'mira' }).status, 202);
  assert.deepEqual(get('/v1/proposals').body.waiting.find(({ items }) => items[0].kind === 'AREA').confirmers.toSorted(), ['Anna Kraus', 'Mira Okafor']);
  assert.equal(get('/v1/areas').body.find(({ id }) => id === 'decisions').owner.name, 'Anna Kraus');
});

test('an approval changes nothing for half a minute, then publishes, and a changed draft says why it did not', () => {
  const own = company('start');

  start(own);

  const ready = own.get('/v1/policies', 'anna').body.filter(({ draftState }) => draftState === 'WAITING_FOR_APPROVAL');
  const wish = ({ id, draftRevision }) => ({ policyId: id, revision: draftRevision, selfApprovalReason: null, mustRead: null });
  const { approval, refused } = own.post('/v1/policy-approvals', { policies: [wish(ready[0]), { ...wish(ready[1]), revision: 99 }] }, 'anna').body;

  assert.deepEqual([approval.secondsLeft, refused.map(({ code }) => code)], [30, ['REVISION_OUTDATED']]);
  own.wait(12);
  assert.equal(own.get('/v1/policy-approvals', 'anna').body[0].secondsLeft, 18);
  assert.equal(own.get(`/v1/policies/${ready[0].id}`).body.current, null);
  assert.equal(own.del(`/v1/policy-approvals/${approval.id}`, 'mira').status, 403);
  own.wait(18);
  assert.equal(own.get(`/v1/policies/${ready[0].id}`).body.current.approver.name, 'Anna Kraus');
  assert.deepEqual(own.get('/v1/policy-approvals', 'anna').body, []);

  own.post('/v1/policy-approvals', { policies: [wish(ready[1])] }, 'anna');
  own.post(`/v1/policies/${ready[1].id}/draft/return`, { revision: ready[1].draftRevision, comment: 'Wait' }, 'mira');
  own.wait(31);
  assert.deepEqual(own.get('/v1/policy-approvals', 'anna').body[0].policies.map(({ state, code }) => [state, code]), [['FAILED', 'REVISION_OUTDATED']]);
});

test('red fails now, amber waits, and nothing in the list of things to do is ever green', () => {
  assert.deepEqual([colorOfItem({ broken: true, waiting: null }), colorOfItem({ broken: true, waiting: { reason: 'NEXT_READING' } }), colorOfItem({ broken: false, waiting: null })], ['bad', 'wait', 'wait']);
  assert.deepEqual(['2026-12-26', '2026-12-27', '2026-12-28'].map((day) => dueState(day, NOW)), ['overdue', 'today', 'later']);
  assert.deepEqual([formatNearDay('2027-01-03', NOW), formatNearDay('2028-01-03', NOW)], ['3 Jan', '3 Jan 2028']);
  assert.deepEqual(decisionsIn({ todo: [{ kind: 'RISK', broken: false }, { kind: 'RISK', broken: true }, { kind: 'FINDING', broken: false }] }), [{ kind: 'RISK', broken: false }]);
});

test('an approved draft is not in effect, and blanks come before the approval', () => {
  const policy = { state: 'DRAFT', draftState: 'EDITING', openQuestions: 0, blanks: 2 };

  assert.equal(stateOf(policy), 'blanks');
  assert.equal(stateOf({ ...policy, blanks: 0, draftState: 'WAITING_FOR_APPROVAL' }), 'waiting');
  assert.equal(stateOf({ ...policy, blanks: 0, draftState: 'APPROVED' }), 'approved');
  assert.deepEqual([otherSide('security'), otherSide('decisions'), otherSide('people')], ['decisions', 'security', null]);
});

test('no text says that somebody gets a message, because nobody does', () => {
  const words = JSON.stringify([text.owners, text.start, text.home, text.policyApproval].map((part) => Object.values(part).map((value) => (typeof value === 'function' ? value.toString() : value))));

  assert.doesNotMatch(words, /message|remind|notif|e-?mail/i);
});
