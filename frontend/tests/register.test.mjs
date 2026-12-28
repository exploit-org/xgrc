import test from 'node:test';
import assert from 'node:assert/strict';
import { ExampleApi } from './support/example/ExampleApi.ts';

/** The example has to show and refuse the same things as the server, or a person tries something that does not exist. */
const NOW = Date.parse('2026-12-25T18:00:00Z');
const NONE = new URLSearchParams();
const BACKUPS = '/v1/findings/a-orders.aws.rds-backups';

function company(now = NOW) {
  const api = new ExampleApi('company', now);
  const send = (method) => (path, body, person) => api.request(method, path, NONE, body, person);

  return { api, get: (path, person) => api.request('GET', path, NONE, undefined, person), post: send('POST'), put: send('PUT'), remove: (path, person) => api.request('DELETE', path, NONE, undefined, person) };
}

test('the example has every state that a page must show', () => {
  const { get } = company();
  const { assets } = get('/v1/assets').body;
  const { systems } = get('/v1/systems').body;
  const states = new Set(assets.flatMap(({ controls }) => controls.map(({ status }) => status)));

  assert.ok(assets.some(({ sources }) => sources.length === 2), 'seen by two sources');
  assert.ok(assets.some(({ systemId, suggestion }) => systemId === null && suggestion), 'unsorted with a suggestion');
  assert.ok(assets.some(({ state }) => state === 'GONE'), 'gone');
  assert.ok(systems.some(({ assetCount }) => assetCount === 0), 'a system without assets');
  assert.ok(systems.some(({ owner }) => owner.personId && !owner.subject), 'an owner who has not answered');
  assert.ok(get('/v1/sources').body.some(({ silent, blindControls }) => silent && blindControls.length > 0), 'a silent source');
  assert.ok(get('/v1/findings').body.findings.some(({ state }) => state === 'EXCEPTION'), 'an exception');
  assert.ok(get('/v1/people').body.some(({ active, looksAfter }) => !active && looksAfter > 0), 'a person who has left');
  assert.deepEqual([...states].sort(), ['BROKEN', 'NOTHING_TO_CHECK', 'NOT_APPLICABLE', 'PROVEN', 'STALE', 'UNKNOWN']);
});

test('an old revision is refused with the code that the forms wait for', () => {
  const { put, get } = company();
  const { recordedBy: _b, recordedAt: _a, sequence: _s, ...change } = get('/v1/systems/map').body.state;

  assert.equal(put('/v1/systems/map', { ...change, owner: { personId: 'theo', name: 'Theo Brandt' } }).status, 200);
  assert.deepEqual([put('/v1/systems/map', change)].map(({ status, body }) => [status, body.code]), [[409, 'REVISION_OUTDATED']]);
  assert.equal(get('/v1/systems/map').body.state.owner.subject, null, 'Somebody else has to accept first');
});

test('an author does not approve the own policy', () => {
  const { post, get } = company();
  const path = '/v1/policy-approvals';
  const body = { policies: [{ policyId: 'change-and-development', revision: get('/v1/policies/change-and-development').body.draft.revision, selfApprovalReason: null, mustRead: false }] };

  assert.equal(post(path, body, 'dana').status, 403, 'The author has no right to approve anything');
  assert.equal(get('/v1/policies/change-and-development').body.draft.mayApprove, false);
  assert.deepEqual(get('/v1/policies/change-and-development').body.draft.blockedBy, ['Mira Okafor', 'Anna Kraus']);
  assert.deepEqual(post(path, body, 'anna').body.approval.policies.map(({ state }) => state), ['WAITING']);
});

test('an owner reads and changes only what is theirs, and never sees a requirement', () => {
  const { get, post, put } = company();
  const own = get('/v1/systems', 'theo').body;

  assert.deepEqual(own.systems.map(({ id }) => id), ['shop', 'site'], 'A system counts only after the person has agreed');
  assert.ok(get('/v1/assets', 'theo').body.assets.every(({ systemId }) => [null, 'shop', 'site'].includes(systemId)));
  assert.equal(get(BACKUPS, 'theo').body.requirements, null);
  assert.ok(get(BACKUPS).body.requirements.length > 0);
  for (const path of ['/v1/home', '/v1/requirements/soc2', '/v1/controls', '/v1/risks', '/v1/systems/platform', '/v1/assets/a-account']) assert.equal(get(path, 'theo').status, 403, path);
  assert.ok(get('/v1/people', 'theo').body.every(({ email, roles }) => email === null && roles.length === 0));
  assert.equal(post('/v1/systems/platform/assets', { revision: 1, assetIds: ['a-export'], keepAdding: false }, 'theo').status, 403);
  assert.equal(post('/v1/systems/shop/assets', { revision: 1, assetIds: ['a-export'], keepAdding: false }, 'theo').status, 200);
  assert.equal(put('/v1/systems/shop', {}, 'theo').status, 403, 'Only the people who run security change a system');
  for (const path of ['/v1/assets', '/v1/my-work']) assert.equal(get(path, 'sofia').status, path === '/v1/my-work' ? 200 : 403, path);
});

const EXCEPTION = { reason: 'We replace it', until: '2027-02-01' };
const yes = (id, part = {}) => ({ decisions: [{ id, confirmed: true, comment: null, ownReason: null, ...part }] });
const DECISIONS = '/v1/proposals/decisions';

test('an exception counts only after a second person has said yes', () => {
  const { get, post, remove } = company();
  const first = post(`${BACKUPS}/exception`, EXCEPTION, 'theo');

  assert.equal(first.status, 202);
  assert.deepEqual([get(BACKUPS).body.finding.state, get(BACKUPS).body.waiting.id], ['PROPOSED', first.body.proposal]);
  assert.equal(get('/v1/controls').body.find(({ id }) => id === 'operations.backups').status, 'BROKEN');
  assert.equal(remove(`/v1/proposals/${first.body.proposal}`, 'dana').status, 403, 'Only the author takes it back');
  assert.equal(remove(`/v1/proposals/${first.body.proposal}`, 'theo').status, 204);
  assert.equal(get(BACKUPS).body.finding.state, 'OPEN');

  const { proposal } = post(`${BACKUPS}/exception`, EXCEPTION, 'theo').body;

  for (const person of ['theo', 'dana']) assert.deepEqual(post(DECISIONS, yes(proposal), person).body.map(({ code }) => code), ['ACCESS_DENIED'], person);
  assert.deepEqual(post(DECISIONS, yes(proposal), 'anna').body.map(({ done }) => done), [true]);
  assert.deepEqual(post(DECISIONS, yes(proposal), 'mira').body.map(({ code }) => code), ['PROPOSAL_NOT_FOUND'], 'Nobody confirms it twice');

  const { finding, exception } = get(BACKUPS).body;

  assert.deepEqual([finding.state, exception.recordedBy.name, exception.confirmedBy], ['EXCEPTION', 'Theo Brandt', 'Anna Kraus']);
});

/** The answers about an outage without who gave them, as a change sends them. */
function asInput({ impact, ...state }) {
  if (!impact) return { ...state, ...('needs' in state && { impact: null }) };

  const { answeredBy: _by, answeredAt: _at, current: _current, ...answers } = impact;

  return { ...state, impact: answers };
}

/** Every change that makes protection weaker or changes what it is measured by, and a similar one that does not. */
test('only what weakens protection or changes its measure waits', () => {
  const { get, post, put } = company();
  const state = (path) => {
    const { recordedBy: _b, recordedAt: _a, sequence: _s, method: _m, owner, ...value } = asInput(get(path).body.state);

    return { ...value, owner: { personId: owner.personId, name: owner.name } };
  };
  const task = get('/v1/tasks/laptop-check').body.task;
  const taskChange = { revision: task.revision, title: task.title, owner: { personId: 'dana', name: 'Dana Weiss' }, intervalMonths: task.intervalMonths, dueBy: task.dueBy, closed: false, reason: 'We are few' };
  const shop = state('/v1/systems/shop');
  const risk = state('/v1/risks/stolen-sign-in');
  const reasonsAfter = ({ status, body }) => (status === 202 ? get('/v1/proposals').body.waiting.find(({ id }) => id === body.proposal).items.flatMap(({ reasons }) => reasons) : status);

  assert.deepEqual(reasonsAfter(put('/v1/systems/shop', { ...shop, override: { importance: 'BASIC', reason: 'Small' } })), ['IMPORTANCE_LOWERED']);
  assert.deepEqual(reasonsAfter(put('/v1/systems/shop', { ...shop, audited: false, notAuditedReason: 'New' })), ['LEFT_OUT_OF_AUDIT']);
  assert.deepEqual(reasonsAfter(put('/v1/systems/shop', { ...shop, impact: { ...shop.impact, rtoMinutes: 1_440 }, reason: 'We are few' })), ['TARGET_LOWERED']);
  assert.equal(reasonsAfter(put('/v1/systems/platform', { ...state('/v1/systems/platform'), impact: { ...state('/v1/systems/platform').impact, rtoMinutes: 60 } })), 200, 'Faster needs nobody else');
  assert.deepEqual(reasonsAfter(put('/v1/systems/shop', { ...shop, closed: true, reason: 'We sold it' })), ['SYSTEM_CLOSED']);
  assert.deepEqual(reasonsAfter(put('/v1/tasks/laptop-check', { ...taskChange, intervalMonths: 12 })), ['TASK_LESS_OFTEN']);
  assert.deepEqual(reasonsAfter(put('/v1/tasks/laptop-check', { ...taskChange, dueBy: '2027-12-01' })), ['TASK_POSTPONED']);
  assert.deepEqual(reasonsAfter(put('/v1/tasks/laptop-check', { ...taskChange, closed: true })), ['TASK_STOPPED']);
  assert.deepEqual(reasonsAfter(put('/v1/risks/stolen-sign-in', { ...risk, level: { likelihood: 0, impact: 1 }, residual: { likelihood: 0, impact: 1 }, changeReason: 'We are few' })), ['RISK_LOWERED']);
  assert.deepEqual(reasonsAfter(put('/v1/assets/a-api/record', { revision: 0, separate: false, retired: true, note: 'Gone' })), ['ASSET_RETIRED']);
  assert.deepEqual(reasonsAfter(post('/v1/systems/site/assets', { revision: 1, assetIds: ['a-orders'], keepAdding: false, reason: 'It moved' })), ['ASSET_LESS_STRICT']);
  assert.deepEqual(reasonsAfter(post('/v1/systems', { name: 'Own', purpose: null, owner: { personId: 'dana', name: 'Dana Weiss' }, data: [], impact: null, needs: [], override: null, vendors: [], audited: true, notAuditedReason: null, assetIds: [], keepAdding: false })), ['OWN_ANSWERS']);
  assert.equal(get('/v1/systems/own').status, 404, 'Until then there is no such system');

  assert.equal(reasonsAfter(put('/v1/tasks/laptop-check', { ...taskChange, intervalMonths: 1 })), 200);
  assert.equal(reasonsAfter(put('/v1/systems/shop', { ...shop, purpose: 'Takes orders' })), 200);
  assert.equal(reasonsAfter(put('/v1/systems/site', { ...state('/v1/systems/site'), audited: true, notAuditedReason: null })), 200);
});

test('nothing weaker waits without a reason, and the second person reads the reason', () => {
  const { get, put, post } = company();
  const { revision, title, intervalMonths, dueBy } = get('/v1/tasks/laptop-check').body.task;
  const task = { revision, title, owner: { personId: 'dana', name: 'Dana Weiss' }, intervalMonths, dueBy, closed: false };
  const { recordedBy: _b, recordedAt: _a, sequence: _s, owner, ...site } = asInput(get('/v1/systems/site').body.state);
  const system = { ...site, owner: { personId: owner.personId, name: owner.name } };
  const { risksToRateAgain: _r, waiting: _w, classes, ...rest } = get('/v1/method').body;
  const method = { ...rest, classes: classes.map(({ id, name, importance }) => ({ id, name, importance })), replacedClasses: [] };
  const whyOf = ({ body }) => get('/v1/proposals').body.waiting.find(({ id }) => id === body.proposal).items[0].why;

  for (const [path, change] of [
    ['/v1/tasks/laptop-check', { ...task, intervalMonths: 12 }],
    ['/v1/tasks/laptop-check', { ...task, dueBy: '2027-12-01' }],
    ['/v1/tasks/laptop-check', { ...task, closed: true }],
    ['/v1/systems/site', { ...system, closed: true }],
    ['/v1/systems/site', { ...system, impact: { ...system.impact, mtdMinutes: 43_200 } }],
    ['/v1/method', { ...method, acceptable: 0 }]
  ]) {
    for (const reason of [undefined, null, ' ']) assert.equal(put(path, { ...change, reason }).body.code, 'REASON_REQUIRED', path);
    assert.equal(whyOf(put(path, { ...change, reason: 'We are few' })), 'We are few', path);
  }

  assert.equal(put('/v1/tasks/laptop-check', { ...task, intervalMonths: 1, reason: null }).status, 200, 'A stricter change needs none');
  assert.equal(post('/v1/systems/site/assets', { revision: 1, assetIds: ['a-orders'], keepAdding: false }).body.code, 'REASON_REQUIRED');
  assert.equal(post('/v1/systems/platform/assets', { revision: 1, assetIds: ['a-orders'], keepAdding: false }).status, 200, 'As strict as before');

  const { method: _m, ...risk } = withoutBookkeeping(get('/v1/risks/stolen-sign-in').body.state);

  assert.equal(put('/v1/risks/stolen-sign-in', { ...risk, closed: true }).body.code, 'REASON_REQUIRED');
  assert.equal(whyOf(put('/v1/risks/stolen-sign-in', { ...risk, closed: true, changeReason: 'No accounts left' })), 'No accounts left');
  assert.equal(put('/v1/risks/lost-database', { ...withoutBookkeeping(get('/v1/risks/lost-database').body.state), closed: true }).status, 200, 'It is not above the limit');
  assert.equal(whyOf(put('/v1/systems/shop', { ...system, ...withoutBookkeeping(get('/v1/systems/shop').body.state), override: { importance: 'BASIC', reason: 'Small' } })), 'Small', 'A reason in the record is enough');
});

function withoutBookkeeping({ recordedBy: _b, recordedAt: _a, sequence: _s, owner, ...state }) {
  return { ...state, owner: { personId: owner.personId, name: owner.name } };
}

test('a proposal is outdated after another change, and a newer one takes its place', () => {
  const { get, put, post } = company();
  const read = () => get('/v1/tasks/laptop-check').body.task;
  const save = (part) => {
    const { revision, title, intervalMonths, dueBy } = read();

    return put('/v1/tasks/laptop-check', { revision, title, owner: { personId: 'dana', name: 'Dana Weiss' }, intervalMonths, dueBy, closed: false, reason: 'We are few', ...part });
  };
  const about = () => get('/v1/proposals').body.waiting.filter(({ items }) => items[0].target.id === 'laptop-check');
  const first = save({ intervalMonths: 6 }).body.proposal;
  const second = save({ intervalMonths: 12 }).body.proposal;

  assert.deepEqual(about().map(({ id }) => id), [second]);
  assert.notEqual(first, second);
  save({ intervalMonths: 1 });
  assert.deepEqual(about().map(({ outdated }) => outdated), [true]);
  assert.deepEqual(post(DECISIONS, yes(second), 'anna').body.map(({ code }) => code), ['PROPOSAL_OUTDATED']);
  assert.equal(read().intervalMonths, 1, 'The stricter answer stays');
});

test('one person alone confirms with a reason that everybody can read', () => {
  const api = new ExampleApi('empty', NOW);
  const { body: method } = api.request('GET', '/v1/method', NONE);
  const { risksToRateAgain: _r, waiting: _w, ...change } = method;
  const { status, body } = api.request('PUT', '/v1/method', NONE, { ...change, decider: { personId: 'dana', name: 'Dana Weiss' }, reason: 'First method' });
  const [proposal] = api.request('GET', '/v1/proposals', NONE).body.waiting;
  const answer = (part) => api.request('POST', DECISIONS, NONE, yes(body.proposal, part)).body[0].code;

  assert.equal(status, 202);
  assert.deepEqual([proposal.mayConfirm, proposal.ownOnly], [true, true]);
  assert.equal(answer({}), 'SELF_APPROVAL_REASON_REQUIRED');
  assert.equal(answer({ ownReason: 'I am alone here' }), null);
  assert.equal(api.request('GET', '/v1/method', NONE).body.decider.personId, 'dana');
  assert.deepEqual(api.request('GET', '/v1/access', NONE).body.ownConfirmations.map(({ person, reason }) => [person, reason]), [['Dana Weiss', 'I am alone here']]);
});

test('an auditor reads only after the lead has opened the access, and only until that day', () => {
  let now = NOW;
  const { get, put, post } = company(() => now);

  for (const path of ['/v1/home', '/v1/handbook', '/v1/my-work', '/v1/sources']) assert.equal(get(path, 'lena').body.code, 'ACCESS_NOT_OPEN', path);
  assert.deepEqual(get('/v1/me', 'lena').body.accessContacts, ['Dana Weiss']);
  assert.equal(put('/v1/access/auditors/lena', { until: '2027-01-10' }, 'anna').status, 403);
  assert.equal(put('/v1/access/auditors/lena', { until: '2027-01-10' }).status, 200);
  assert.equal(get('/v1/controls', 'lena').status, 200);
  assert.equal(post('/v1/people', { name: 'X', email: 'x@y' }, 'lena').status, 403);
  assert.equal(get('/v1/policies/change-and-development', 'lena').body.draft, null, 'A draft is not decided yet');
  now += 20 * 86_400_000;
  assert.equal(get('/v1/controls', 'lena').body.code, 'ACCESS_NOT_OPEN');
});

test('whoever has left gets only the answer about themself, with whom to ask', () => {
  const { get, put } = company();
  const { roles, areas, isOwner, accessEnded, accessContacts } = get('/v1/me', 'jonas').body;

  assert.deepEqual([roles, areas, isOwner, accessEnded, accessContacts], [[], [], false, true, ['Dana Weiss']]);
  assert.deepEqual([get('/v1/my-work', 'jonas').body.code, put('/v1/method', {}, 'jonas').body.code], ['ACCESS_ENDED', 'ACCESS_ENDED']);
  assert.equal(get('/v1/me', 'theo').body.accessEnded, false);
});

test('a finding is fixed only after the source has looked again, and leaves every list', () => {
  let now = NOW;
  const { get, post } = company(() => now);

  assert.equal(post(`${BACKUPS}/done`, undefined, 'theo').body.finding.state, 'CHECKING');
  assert.equal(get(BACKUPS).status, 200);
  now += 5_000;

  const { finding, fixed, fixes, failedItems, mayAct } = get(BACKUPS).body;

  assert.deepEqual([finding.state, fixed.sourceId, fixed.kind, fixed.gone, fixes, failedItems, mayAct], ['FIXED', 'aws-production', 'aws', false, [], [], false]);
  assert.ok(Date.parse(fixed.seenAt) <= now);
  assert.equal(get('/v1/findings').body.findings.some(({ id }) => id === finding.id), false);
});

test('an approver changes nothing except the risks that they decide', () => {
  const { get, post, put } = company();
  const risk = get('/v1/risks/stolen-sign-in', 'anna').body;
  const { method: _m, recordedBy: _b, recordedAt: _a, sequence: _s, ...change } = risk.state;

  assert.equal(post('/v1/people', { name: 'X', email: 'x@y' }, 'anna').status, 403);
  const acceptance = { reason: 'Until February', until: '2027-02-01', exceptionReason: null };
  const ACCEPTED = { treatment: 'ACCEPT', dueBy: null };
  const accept = (part) => put('/v1/risks/stolen-sign-in', { ...change, acceptance, ...part }, 'anna');

  assert.equal(accept({}).status, 400, 'Something that gets smaller is not accepted');
  assert.equal(put('/v1/risks/stolen-sign-in', { ...change, ...ACCEPTED, acceptance, residual: change.level }, 'dana').status, 403, 'The lead rates it and does not accept it');
  assert.equal(accept({ ...ACCEPTED, residual: change.level }).body.summary.state, 'ACCEPTED');
});
