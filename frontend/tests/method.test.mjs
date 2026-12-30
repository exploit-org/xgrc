import test from 'node:test';
import assert from 'node:assert/strict';
import { API } from '../src/constant/api.ts';
import { RequestFailure } from '../src/model/failure.ts';
import { amend } from '../src/service/amend.ts';
import { api } from '../src/service/application.ts';
import { toRiskChange } from '../src/service/risks.ts';
import { commonStart, groupSuggestions } from '../src/util/asset.ts';
import { rename, resize, setCell } from '../src/util/matrix.ts';
import { changesToShow, inOrder, isWeaker, lacksReason, mayBeChosen } from '../src/util/proposal.ts';
import { asSentence } from '../src/util/sentence.ts';
import { ratesLike } from '../src/util/rating.ts';
import { draftOf, missingTemplates, stateOf } from '../src/util/policy.ts';
import { fillPlaces, placesOf } from '../src/util/policy-places.ts';
import { personNamed } from '../src/util/person.ts';
import { changesBetween } from '../src/util/policy-changes.ts';
import { isOnlyPromised, rankOf, raterOf, withLevel } from '../src/util/rating.ts';
import { sessionsOf, worstState } from '../src/util/session.ts';
import { COLOR_OF, countAll, squaresOf } from '../src/util/square.ts';
import { formatAgo } from '../src/util/time.ts';
import { ExampleApi } from './support/example/ExampleApi.ts';

const NOW = Date.parse('2026-12-25T18:00:00Z');
const read = (path) => new ExampleApi('company', NOW).request('GET', path, new URLSearchParams()).body;

test('only something that works is green, and nothing to check is never a success', () => {
  assert.deepEqual(COLOR_OF, { PROVEN: 'ok', BROKEN: 'bad', STALE: 'wait', UNKNOWN: 'none', NOTHING_TO_CHECK: 'empty', NOT_APPLICABLE: 'empty' });

  const counts = { works: 1, fails: 1, stale: 1, unknown: 1, nothing: 2 };

  assert.deepEqual(squaresOf(counts), ['bad', 'wait', 'none', 'ok', 'empty', 'empty']);
  assert.equal(countAll(counts), 4);
});

test('assets with the same idea of the server are asked about once', () => {
  const asset = (id, suggestion) => ({ id, name: id, suggestion });
  const shop = { systemId: 'shop', systemName: 'Shop', reason: 'name', similar: 1 };
  const fresh = { systemId: null, systemName: 'Mail', reason: 'mail-', similar: 0 };

  assert.deepEqual(groupSuggestions([asset('a', fresh), asset('b', shop), asset('c', shop), asset('d', null)]).map(({ key, assets }) => [key, assets.length]), [['shop', 2], ['mail-', 1]]);
});

test('a common beginning ends at a dash, so it does not catch the assets of others', () => {
  assert.equal(commonStart(['shop-orders', 'shop-old']), 'shop-');
  assert.equal(commonStart(['tinybarge/shop-api', 'tinybarge/shop-web']), 'tinybarge/shop-');
  assert.equal(commonStart(['orders', 'old']), '');
  assert.equal(commonStart(['shop-orders', 'edge-1']), '');
  assert.equal(commonStart([]), '');
});

test('a risk without a main protection stays as high as it is', () => {
  const method = read(API.method);

  assert.equal(rankOf(method, { likelihood: 2, impact: 1 }), 2);
  assert.equal(rankOf(method, { likelihood: null, impact: 1 }), null);
  assert.equal(isOnlyPromised([{ controlId: 'task.security-training', key: false }]), true);
  assert.equal(isOnlyPromised([{ controlId: 'access.mfa', key: true }]), false);
});

test('a new rating takes along what must fit to it', () => {
  const method = read(API.method);
  const [low, medium, high] = [{ likelihood: 0, impact: 0 }, { likelihood: 1, impact: 1 }, { likelihood: 2, impact: 2 }];
  const acceptance = { reason: 'Fine', until: '2027-01-01', exceptionReason: null };
  const after = (before, level) => withLevel(before, level, method);

  assert.deepEqual(after({ treatment: 'MITIGATE', residual: low, acceptance: null }, high), { level: high, treatment: 'MITIGATE', residual: low, acceptance: null });
  assert.deepEqual(after({ treatment: 'MITIGATE', residual: medium, acceptance: null }, low).residual, low, 'After the repair it is never higher than before');
  assert.deepEqual(after({ treatment: 'ACCEPT', residual: high, acceptance }, medium), { level: medium, treatment: 'ACCEPT', residual: medium, acceptance: null });
  assert.deepEqual(after({ treatment: 'ACCEPT', residual: medium, acceptance: null }, high), { level: high, treatment: 'MITIGATE', residual: high, acceptance: null }, 'Nobody has accepted a high risk yet');
  assert.deepEqual(after({ treatment: 'ACCEPT', residual: { likelihood: 1, impact: 2 }, acceptance }, high).acceptance, acceptance);
});

test('saving one value of a risk sends every other value back unchanged', () => {
  const rated = read('/v1/risks/stolen-sign-in');

  assert.notDeepEqual(rated.state.level, rated.state.residual, 'Equal ratings would hide a mixed-up one');
  assert.deepEqual([toRiskChange(rated).level, toRiskChange(rated).residual], [rated.state.level, rated.state.residual]);

  const risk = read('/v1/risks/cloud-region-outage');
  const change = toRiskChange(risk);

  for (const field of ['revision', 'level', 'residual', 'treatment', 'reason', 'systems', 'protections', 'statements', 'money', 'closed', 'dueBy', 'doneOn', 'avoidance']) assert.deepEqual(change[field], risk.state[field], field);
  assert.deepEqual(change.acceptance, { reason: risk.state.acceptance.reason, until: risk.state.acceptance.until, exceptionReason: null });
  assert.deepEqual(change.owner, { personId: 'mira', name: 'Mira Okafor' });
});

test('two people can change different values at once, and nobody overwrites the same value unseen', async (t) => {
  const outdated = () => new RequestFailure('conflict', 'Outdated', undefined, 'REVISION_OUTDATED');
  const sent = [];
  let latest = { revision: 2, name: 'Shop', purpose: 'New purpose' };

  t.mock.method(api, 'read', async () => latest);
  t.mock.method(api, 'change', async (_method, _path, _schema, body) => {
    sent.push(body);

    if (body.revision !== latest.revision) throw outdated();

    return body;
  });

  const current = { revision: 1, name: 'Shop', purpose: 'Old purpose' };
  const edit = (change) => amend({ path: '/x', schema: {}, current, change, toChange: (detail) => detail });

  assert.deepEqual(await edit({ name: 'Store' }), { revision: 2, name: 'Store', purpose: 'New purpose' });
  assert.equal(sent.length, 2);

  latest = { revision: 2, name: 'Market', purpose: 'Old purpose' };
  await assert.rejects(edit({ name: 'Store' }), { code: 'REVISION_OUTDATED' });
  assert.equal(sent.length, 3, 'The second try never happens');
});

test('own levels keep the table complete, and no cell points to a level that is gone', () => {
  const levels = { likelihoods: ['a', 'b'], impacts: ['x', 'y'], levels: ['1', '2', '3'], matrix: [[0, 1], [1, 2]], acceptable: 1 };

  assert.deepEqual(resize(levels, 'likelihoods', 3).matrix, [[0, 1], [1, 2], [1, 2]]);
  assert.deepEqual(resize(levels, 'impacts', 3).matrix, [[0, 1, 1], [1, 2, 2]]);
  assert.deepEqual(resize(levels, 'impacts', 3).impacts, ['x', 'y', '']);

  const fewer = resize(levels, 'levels', 2);

  assert.deepEqual([fewer.matrix, fewer.acceptable], [[[0, 1], [1, 1]], 0], 'The highest level is never acceptable');
  assert.deepEqual(setCell(levels, 1, 0, 2).matrix, [[0, 1], [2, 2]]);
  assert.deepEqual(rename(levels, 'levels', 2, 'High').levels, ['1', '2', 'High']);
});

test('a document with open questions is not in effect for an auditor', () => {
  const policy = { state: 'IN_EFFECT', draftState: null, openQuestions: 0 };

  assert.equal(stateOf(policy), 'inEffect');
  assert.equal(stateOf({ ...policy, openQuestions: 2 }), 'questions');
  assert.equal(stateOf({ ...policy, draftState: 'WAITING_FOR_APPROVAL', openQuestions: 2 }), 'waiting');
  assert.equal(stateOf({ ...policy, state: 'REVIEW_OVERDUE' }), 'late');
  assert.equal(stateOf({ ...policy, state: 'RETIRED', draftState: 'EDITING' }), 'retired');
});

test('a template is offered until a policy has one of its topics', () => {
  const template = (id, topics, first = false) => ({ id, first, text: { topics } });
  const templates = [template('late', ['c']), template('access', ['a', 'b']), template('first', ['d'], true)];

  assert.deepEqual(missingTemplates(templates, [{ state: 'IN_EFFECT', topics: ['b'] }]).map(({ id }) => id), ['first', 'late']);
  assert.equal(missingTemplates(templates, [{ state: 'RETIRED', topics: ['b'] }]).length, 3);
});

test('the next version starts from the text in effect, and a draft continues', () => {
  const policy = read('/v1/policies/access-control');
  const fresh = draftOf(policy, NOW);

  assert.deepEqual([fresh.revision, fresh.changeSummary, fresh.effectiveFrom, fresh.reviewBy], [0, '', '2026-12-25', '2027-12-25']);
  assert.equal(fresh.text, policy.versions[0].text);
  assert.equal(draftOf(read('/v1/policies/change-and-development'), NOW).changeSummary, 'A security scan before every release');
});

test('a template keeps its reasons and an empty place that nobody has answered', () => {
  const text = { title: 'Access', purpose: null, scope: '[[company]]', body: { format: 'RULES', sections: [{ title: 'A', why: 'Because of [[role]]', statements: [{ id: 'AC-1', text: '[[role]] and [[company]]', controls: [], howTo: null }] }] } };
  const filled = fillPlaces(text, { company: 'Tinybarge', role: ' ' });

  assert.deepEqual(placesOf(text), ['company', 'role']);
  assert.deepEqual([filled.purpose, filled.scope, filled.body.sections[0].why, filled.body.sections[0].statements[0].text], [null, 'Tinybarge', 'Because of [[role]]', '[[role]] and Tinybarge']);
});

test('new instructions and another reason are changes that somebody has to approve', () => {
  const { text } = read('/v1/policies/access-control').versions[0];
  const next = structuredClone(text);

  next.body.sections[0].why = 'Another reason';
  next.body.sections[0].statements[0].howTo = { title: 'How', location: 'https://wiki', version: null, checkedOn: '2026-12-25' };
  assert.deepEqual(changesBetween(text, next).map(({ where }) => where), [text.body.sections[0].title, text.body.sections[0].statements[0].id]);
});

test('a name becomes a person only when it is clear who is meant', () => {
  const person = (id, name, active = true) => ({ id, name, email: `${id}@x.example`, active });
  const people = [person('a', 'Ann Lee'), person('b', 'Bo Kim'), person('c', 'Bo Kim'), person('d', 'Cy Ray', false)];

  assert.deepEqual(['ann lee ', 'A@x.example', 'Bo Kim', 'Cy Ray', 'Office team', ''].map((name) => personNamed(name, people)?.id ?? null), ['a', 'a', null, null, null, null]);
});

test('something critical, own or outdated is never confirmed together with others', () => {
  const proposal = { mayConfirm: true, ownOnly: false, outdated: false, important: false };

  assert.equal(mayBeChosen(proposal), true);
  for (const part of [{ mayConfirm: false }, { ownOnly: true }, { outdated: true }, { important: true }]) assert.equal(mayBeChosen({ ...proposal, ...part }), false, JSON.stringify(part));
});

test('a proposal shows every value once', () => {
  const change = (field, from, to) => ({ field, from, to });
  const show = (kind, why, ...changes) => changesToShow({ kind, why, changes }).map(({ field, to }) => [field, to]);

  assert.deepEqual(show('SYSTEM', 'Small', change('importance', 'Critical', 'Important: Small'), change('audited', 'true', 'false')), [['importance', 'Important'], ['audited', 'false']]);
  assert.deepEqual(show('CONTROL_DECISION', 'In March', change('kind', null, 'EXCEPTION'), change('until', null, '2027-01-01'), change('reason', null, 'In March'), change('closed', null, 'false')), []);
  assert.deepEqual(show('SYSTEM', null, change('closed', 'false', 'true')), [['closed', 'true']]);
});

test('only an old entry without a reason says that it has none', () => {
  const item = (kind, reason, why = null) => ({ kind, reasons: reason ? [reason] : [], why, changes: [] });

  assert.deepEqual([item('TASK', 'TASK_STOPPED'), item('METHOD', 'METHOD_CHANGED'), item('SYSTEM', 'SYSTEM_CLOSED')].map(lacksReason), [true, true, true]);
  assert.deepEqual([item('SOURCE_ADMISSION', 'SOURCE_ADMITTED'), item('POLICY_REVIEW', 'POLICY_EXTENDED'), item('TASK', 'TASK_STOPPED', 'We are few'), item('SYSTEM')].map(lacksReason), [false, false, false, false]);
});

test('what gets weaker stands before what only comes along', () => {
  const item = (name, ...reasons) => ({ name, reasons });

  assert.deepEqual(inOrder([item('Shop'), item('Blog', 'ASSET_LESS_STRICT'), item('Site')]).map(({ name }) => name), ['Blog', 'Shop', 'Site']);
});

test('a proposal is called weaker as soon as one of its changes is', () => {
  const items = (...reasons) => ({ items: reasons.map((reason) => ({ reasons: [reason], changes: [] })) });

  assert.deepEqual([items('METHOD_CHANGED'), items('SOURCE_ADMITTED'), items('TASK_STOPPED'), items('SCOPE_CHANGED', 'ASSET_RETIRED'), items('SOURCE_REMOVED')].map(isWeaker), [false, false, true, true, true]);
});

test('whoever gave the present rating is known, also when only the creation gave it', () => {
  const step = (by, ...fields) => ({ by, changes: fields.map((field) => ({ field })) });

  assert.equal(raterOf([step('Cy', 'owner'), step('Bo', 'level'), step('Ann')]), 'Bo');
  assert.equal(raterOf([step('Cy', 'owner'), step('Ann')]), 'Ann');
  assert.equal(raterOf([]), null);
});

test('a sentence gets one full stop', () => {
  assert.deepEqual(['Not used since Jan.', 'Done'].map(asSentence), ['Not used since Jan.', 'Done.']);
});

test('things for one meeting stand together with what nobody has planned', () => {
  const sessions = sessionsOf(read('/v1/task-templates'), read('/v1/tasks'));
  const counts = Object.fromEntries(sessions.map(({ id, tasks, missing }) => [id, [tasks.length, missing.length]]));

  assert.deepEqual(counts['quarterly-check'], [6, 0]);
  assert.deepEqual(counts['engineering-drill'], [2, 6]);
  assert.equal(worstState([{ state: 'DONE' }, { state: 'OVERDUE' }]), 'OVERDUE');
  assert.equal(worstState([]), null);
});

test('age is said the way people say it', () => {
  const ago = (hours) => formatAgo(new Date(NOW - hours * 3_600_000).toISOString(), NOW);

  assert.deepEqual([ago(0.5), ago(2), ago(74)], ['30 minutes ago', '2 hours ago', '3 days ago']);
  assert.equal(ago(24 * 60), '26 Oct 2026');
  assert.deepEqual([ago(0), ago(0.01), ago(-1)], ['just now', 'just now', 'just now'], 'The clock of the server can be ahead');
  assert.equal(ago(1 / 59), '1 minute ago');
});

test('only other choices or another table ask for a new rating', () => {
  const method = { likelihoods: ['Rare', 'Often'], impacts: ['Small', 'Big'], levels: ['Low', 'High'], matrix: [[0, 0], [0, 1]], decider: null };

  assert.ok(ratesLike(method, { ...method, levels: ['Green', 'Red'], decider: { name: 'Anna' } }));
  assert.ok(!ratesLike(method, { ...method, impacts: ['Small', 'Huge'] }));
  assert.ok(!ratesLike(method, { ...method, likelihoods: ['Rare', 'Always'] }));
  assert.ok(!ratesLike(method, { ...method, matrix: [[0, 1], [0, 1]] }));
});
