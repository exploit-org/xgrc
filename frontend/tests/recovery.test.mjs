import test from 'node:test';
import assert from 'node:assert/strict';
import { backChoices, isUntouched, mainGap, NO_ANSWERS, openQuestions, toDraft, toImpact, withHarm } from '../src/util/impact.ts';
import { byNeed, toRestores } from '../src/util/restore.ts';
import { firstOf, groupsOf, isReviewer, partsOf, sizeOf } from '../src/util/review.ts';
import { formatLoss, formatSpan, fromSpan, toSpan } from '../src/util/span.ts';
import { ExampleApi } from './support/example/ExampleApi.ts';

const HOUR = 60;
const DAY = 1_440;
const NOW = Date.parse('2026-12-27T03:00:00Z');
const NONE = new URLSearchParams();

test('a target is said in one unit, and an own number comes back the same', () => {
  assert.deepEqual([0, 15, 1, HOUR, 4 * HOUR, 90, DAY, 3 * DAY, 7 * DAY, 14 * DAY].map(formatSpan), ['nothing', '15 minutes', '1 minute', '1 hour', '4 hours', '90 minutes', '1 day', '3 days', '1 week', '2 weeks']);

  for (const minutes of [0, 15, 90, HOUR, DAY, 30 * DAY]) assert.equal(fromSpan(toSpan(minutes)), minutes);

  assert.deepEqual([{ amount: '', unit: 'hours' }, { amount: '1.5', unit: 'hours' }, { amount: '-1', unit: 'days' }, { amount: 'x', unit: 'days' }, { amount: '400', unit: 'days' }].map(fromSpan), [null, null, null, null, null]);
});

test('"back within" offers only what still helps, and follows the harm until a person chooses', () => {
  assert.deepEqual(backChoices(4 * HOUR), [15, HOUR, 4 * HOUR]);

  const day = withHarm(NO_ANSWERS, DAY);

  assert.equal(day.rtoMinutes, 4 * HOUR);
  assert.equal(withHarm(day, HOUR).rtoMinutes, 15);
  assert.equal(withHarm(day, 3 * DAY).rtoMinutes, DAY, 'A suggestion that nobody touched moves too');
  assert.equal(withHarm({ ...day, rtoMinutes: HOUR }, 3 * DAY).rtoMinutes, HOUR, 'An own answer stays');
  assert.equal(withHarm({ ...day, rtoMinutes: DAY }, 4 * HOUR).rtoMinutes, HOUR, 'Unless it is too late now');
});

test('halfway answers are not saved, and nothing at all is no mistake', () => {
  const full = { noticedBy: 'CUSTOMERS', reason: null, mtdMinutes: DAY, rtoMinutes: HOUR, rpoMinutes: HOUR, rebuildable: false };

  assert.deepEqual(openQuestions(NO_ANSWERS), ['noticedBy', 'mtdMinutes', 'rtoMinutes', 'rpoMinutes']);
  assert.deepEqual(openQuestions({ ...full, rtoMinutes: 2 * DAY }), ['rtoMinutes']);
  assert.deepEqual(openQuestions({ ...full, rpoMinutes: null }), ['rpoMinutes']);
  assert.deepEqual(openQuestions({ ...full, rpoMinutes: null, rebuildable: true }), []);
  assert.equal(toImpact(NO_ANSWERS), null);
  assert.equal(toImpact({ ...full, rebuildable: true }).rpoMinutes, null);
  assert.equal(isUntouched(toDraft(null)), true);
  assert.equal(isUntouched({ ...NO_ANSWERS, reason: 'MONEY' }), false);
});

test('a list names a missed target before anything that is only old', () => {
  assert.equal(mainGap({ recoveryGaps: ['OUTDATED', 'TOO_SLOW'] }), 'TOO_SLOW');
  assert.equal(mainGap({ recoveryGaps: ['NOT_ANSWERED'] }), 'NOT_ANSWERED');
  assert.equal(mainGap({ recoveryGaps: [] }), null);
});

test('a restore test needs both times of every chosen system', () => {
  const both = { systemId: 'shop', recoveryMinutes: 38, lossMinutes: 0 };

  assert.equal(toRestores([]), null);
  assert.equal(toRestores([both, { systemId: 'map', recoveryMinutes: 5, lossMinutes: null }]), null);
  assert.deepEqual(toRestores([both]), [both]);
  assert.deepEqual([{ testedAt: '2026-01-01' }, { testedAt: null }].toSorted(byNeed).map(({ testedAt }) => testedAt), [null, '2026-01-01']);
});

test('an account with several flags stands once, under the most dangerous one', () => {
  const account = (id, ...flags) => ({ id, flags });
  const groups = groupsOf([account('a', 'IDLE', 'LEFT'), account('b', 'NEW'), account('c', 'ADMINISTRATOR', 'NEW'), account('d')]);

  assert.deepEqual(groups.map(({ flag, accounts }) => [flag, accounts.map(({ id }) => id)]), [['LEFT', ['a']], ['ADMINISTRATOR', ['c']], ['NEW', ['b']], [null, ['d']]]);
  assert.deepEqual([{ personId: 'dana', subject: null }, { personId: 'theo', subject: 'sub-dana' }, { personId: null, subject: 'sub-dana' }].map((reviewer) => isReviewer(reviewer, { personId: 'dana', subject: 'sub-dana' })), [true, false, true]);
  assert.deepEqual(partsOf([1, 2, 3, 4], (item) => item > 1, (item) => item === 2), { mine: [3, 4, 2], others: [1] });
});

/** What the page relies on. The server has its own, stricter tests. */
test('nobody decides about themselves, and a flagged account does not stay without a reason', () => {
  const api = new ExampleApi('company', NOW);
  const decide = (body, person = 'dana') => api.request('POST', '/v1/access-reviews/review-2/decisions', NONE, { provider: 'directory/google', place: 'tinybarge.example', decisions: [], keepRest: null, ...body }, person);
  const one = (accountId, keep, reason = null) => decide({ decisions: [{ accountId, keep, reason }] });
  const place = () => api.request('GET', '/v1/access-reviews/review-2', NONE).body.places.find(({ provider }) => provider === 'directory/google');

  assert.equal(one('google-dana-tinybarge-example', true, 'I need it').status, 400);
  assert.equal(one('google-mira-tinybarge-example', true).status, 400);
  assert.equal(one('google-mira-tinybarge-example', true, 'Runs the cloud').status, 200);
  assert.equal(decide({ keepRest: place().plainLeft + 1 }).body.code, 'REVIEW_CHANGED');
  assert.equal(decide({ keepRest: place().plainLeft }).status, 200);
  assert.equal(place().plainLeft, 0);
  assert.ok(place().flaggedLeft > 0, 'Those with a flag are still open');
  assert.equal(decide({ keepRest: 0 }, 'sofia').status, 403);
});

test('no lost data is a word, and any other loss is a time', () => {
  assert.deepEqual([0, 5, 90].map(formatLoss), ['nothing', '5 min', '1 h 30 min']);
});

test('the progress of a review counts accounts and systems, and leaves out what it has none of', () => {
  const review = { state: 'OPEN', accounts: 5000, decided: 12, others: 2, othersDone: 1 };

  assert.equal(sizeOf(review), '12 of 5,000 decided, 1 of 2 systems checked');
  assert.equal(sizeOf({ ...review, accounts: 0, decided: 0 }), '1 of 2 systems checked');
  assert.equal(sizeOf({ ...review, others: 0, othersDone: 0 }), '12 of 5,000 decided');
  assert.equal(sizeOf({ ...review, state: 'CLOSED', others: 1 }), '5,000 accounts, 1 system');
});

test('a long list of accounts is cut, but never for the last few', () => {
  assert.deepEqual([12, 27, 30, 31, 5000].map((count) => Math.min(count, firstOf(count))), [12, 27, 30, 25, 25]);
});
