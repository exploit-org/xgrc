import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { pathOfTarget } from '../src/util/target.ts';
import { startBrowser } from './support/browser.mjs';
import { assertClean, become, fill, go, press, siteWith, text } from './support/page-checks.mjs';
import { EXAMPLE_TARGETS, TARGET_KINDS } from './support/targets.mjs';

const TIMEOUT = { timeout: 120_000 };
const RESTORE = '/controls/continuity.restore';
const REVIEW = '/controls/access.review';

let browser;
let site;

before(async () => {
  browser = await startBrowser();
  site = siteWith(browser);
});
after(() => browser?.close());

const TARGETS = TARGET_KINDS.map((kind) => ({ kind, id: EXAMPLE_TARGETS[kind] }));
const EXPECTED = [...new Set(TARGETS.map(pathOfTarget).filter(Boolean))].toSorted();
const step = text('.next-step');
const button = (name) => `[...document.querySelectorAll('.next-step :is(a, button)')].find((item) => item.textContent.trim() === ${JSON.stringify(name)})`;

/** From here on, the answers about a control, the work of the company and the approvals name one thing of every kind. */
const nameEverything = (page) =>
  page.evaluate(`((send, targets) => {
    const owner = null;
    const step = (answer) => ({ ...answer.nextStep, kind: 'FIX_RECORDS', task: null, taskTemplate: null, itemCount: targets.length, items: targets.map((target) => ({ target, name: 'About ' + target.kind, action: 'Fix it', detail: null, fixes: [], care: null, owner, ownOwner: null, since: null, waiting: false })) });
    const items = targets.map((target) => ({ kind: 'SYSTEM', target, name: 'About ' + target.kind, reasons: [], why: 'Because', changes: [] }));
    const changes = {
      [${JSON.stringify(`/v1${RESTORE}`)}]: (answer) => ({ ...answer, nextStep: step(answer) }),
      '/v1/home': (answer) => ({ ...answer, work: { ...answer.work, todo: targets.map((target) => ({ id: target.kind, kind: 'CONTROL', title: 'About ' + target.kind, detail: 'x', why: null, place: null, count: 1, severity: null, broken: true, dueBy: null, dueAt: null, owner, waiting: null, action: { kind: 'OPEN', label: 'Open', target, call: null } })) } }),
      '/v1/proposals': (answer) => ({ ...answer, waiting: [{ ...answer.waiting[0], items }] })
    };

    window.fetch = async (path, init) => {
      const answer = await send(path, init);
      const change = changes[new URL(path, location.origin).pathname];

      return change && answer.ok ? new Response(JSON.stringify(change(await answer.json())), { status: 200, headers: { 'Content-Type': 'application/json' } }) : answer;
    };

    return true;
  })(window.fetch.bind(window), ${JSON.stringify(TARGETS)})`);

/** Where the names of one of these lists lead, after everything in it is shown. */
async function pathsIn(page, place) {
  const links = `[...document.querySelectorAll(${JSON.stringify(`${place} a`)})].filter((item) => item.textContent.startsWith('About ')).map((item) => item.getAttribute('href'))`;

  await page.until(`document.querySelector(${JSON.stringify(place)})?.textContent.includes('About ASSET')`);
  await page.evaluate(`([...document.querySelectorAll(${JSON.stringify(`${place} button.more`)})].forEach((item) => item.click()), true)`);
  await page.until(`${links}.length >= ${EXPECTED.length}`);

  return [...new Set(await page.evaluate(links))].toSorted();
}

test('the control, its short look, the first page and the approvals lead to everything that they name', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/');

  await become(page, 'mira', origin);
  await page.until(`!!document.querySelector('.nav-link')`);
  await nameEverything(page);

  for (const [path, place] of [[RESTORE, '.page'], ['/controls?peek=control:continuity.restore', '.peek'], ['/', '.page'], ['/approvals', '.page']]) {
    await go(page, path);
    assert.deepEqual(await pathsIn(page, place), EXPECTED, `On ${path}`);
  }
});

test('behind each of these addresses is a real page', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/');

  for (const path of EXPECTED) {
    await page.navigate(origin + path);
    await page.until(`!!document.querySelector('.page h1')`);
    assert.doesNotMatch(await page.evaluate(text('.page h1')), /not found/i, path);
    await assertClean(page, origin);
  }
});

test('a control about recovery takes the restore test right there', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, RESTORE);

  // Whoever runs security sees who does it. Only that person writes down the result.
  await page.until(`/Backup restore test, overdue since .*, Mira Okafor/.test(${step})`);
  assert.equal(await page.evaluate(`!!${button('Record the restore test')}`), false);
  await become(page, 'mira', origin, RESTORE);
  await page.until(`!!${button('Record the restore test')}`);
  assert.match(await page.evaluate(step), /Platform/);
  assert.equal(await page.evaluate(`[...document.querySelectorAll('.next-step .line a')].some((item) => item.getAttribute('href') === '/systems/platform')`), true);
  await press(page, 'Record the restore test');
  await page.until(`[...document.querySelectorAll('.next-step .restores label')].some((item) => item.textContent.startsWith('Platform'))`);
  await page.evaluate(`([...document.querySelectorAll('.restores label')].find((item) => item.textContent.startsWith('Platform')).querySelector('input').click(), true)`);
  await page.until(`!!document.querySelector('input[aria-label="Lost data, Platform, Number"]')`);

  for (const [name, value] of [['Time until it worked', '2'], ['Lost data', '0']])
    await page.evaluate(`((field) => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(field, '${value}');
      field.dispatchEvent(new Event('input', { bubbles: true }));

      return true;
    })(document.querySelector('input[aria-label="${name}, Platform, Number"]'))`);

  await fill(page, { Result: 'Restored into an empty account', 'Or a link': 'https://runbook.example/restore' });
  await page.evaluate(`(document.querySelector('.next-step form').requestSubmit(), true)`);
  await page.until(`!document.querySelector('.next-step form') && !${step}.includes('Platform')`);
  await assertClean(page, origin);
});

test('without an access review the control starts one, and only for whoever may', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, REVIEW, 'quiet');

  await page.until(`!!${button('Start review')}`);
  assert.equal(await page.evaluate(`document.querySelectorAll('.next-step .button-main').length`), 1);
  await go(page, '/controls?peek=control:access.review');
  await page.until(`!!document.querySelector('.peek .next-step')`);
  await press(page, 'Start review');
  await page.until(`location.pathname === '/reviews/new'`);
  await become(page, 'anna', origin, REVIEW);
  await page.until(`!!${button('Open')}`);
  assert.equal(await page.evaluate(`${button('Open')}.getAttribute('href')`), '/people?tab=reviews');
  assert.equal(await page.evaluate(`!!${button('Start review')}`), false);
  await assertClean(page, origin);
});

test('an account that is still open leads to its review', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, REVIEW);

  await page.until(`${step}.includes('Jonas Lind')`);
  assert.equal(await page.evaluate(`!!${button('Start review')}`), false);
  assert.deepEqual(await page.evaluate(`[...document.querySelectorAll('.next-step .line a')].map((item) => item.getAttribute('href'))`), ['/reviews/review-1', '/reviews/review-1']);
  await assertClean(page, origin);
});

test('a review that is still open has a name and leads to its page', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, REVIEW, 'large');

  await page.until(`!!document.querySelector('.next-step .line a')`);
  assert.equal(await page.evaluate(text('.next-step .line a')), 'Access review');
  assert.equal(await page.evaluate(`document.querySelector('.next-step .line a').getAttribute('href')`), '/reviews/review-1');
  assert.equal(await page.evaluate(`document.querySelector('.next-step .line .avatar')`), null);
  await assertClean(page, origin);
});
