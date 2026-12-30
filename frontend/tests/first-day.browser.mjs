import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { startBrowser } from './support/browser.mjs';
import { assertClean, become, card, go, press, read, send, siteWith, text, title } from './support/page-checks.mjs';

/** What somebody meets between the first source and the first repair. */
const TIMEOUT = { timeout: 120_000 };
const PHONE = { width: 375, height: 812 };
const DESKTOP = { width: 1280, height: 900 };
const BUCKET = '/findings/a-uploads.aws.s3-public-access-blocked';
const FITS = `[document.documentElement, ...document.querySelectorAll('.page')].filter((item) => item.scrollWidth > item.clientWidth + 1).map((item) => item.className || 'window')`;
const GROUP = 'xgrc-approvers';

let browser;
let site;

before(async () => {
  browser = await startBrowser();
  site = siteWith(browser);
});
after(() => browser?.close());

/** From here on, the answer of this address is a changed one. */
const answerWith = (page, path, change) =>
  page.evaluate(`((ask) => {
    window.fetch = async (path, init) => {
      const answer = await ask(path, init);

      if (new URL(path, location.origin).pathname !== ${JSON.stringify(path)} || !answer.ok) return answer;

      return new Response(JSON.stringify((${change})(await answer.json())), { status: 200, headers: { 'Content-Type': 'application/json' } });
    };

    return true;
  })(window.fetch.bind(window))`);

test('several new sources go to the second person with one click, and no code is on the page', TIMEOUT, async (t) => {
  for (const size of [DESKTOP, PHONE]) {
    const { page, origin } = await site(t, '/', 'company', size);

    await become(page, 'kaan', origin, '/sources');
    for (const [sourceId, kind] of [['cloud-two', 'aws'], ['code-two', 'github']]) assert.equal(await send(page, 'POST', '/v1/invitations', { sourceId, kind }), 201);
    await page.until(`fetch('/v1/sources').then((answer) => answer.json()).then((all) => all.filter(({ state }) => state === 'WAITING').length === 2)`);
    await page.navigate(`${origin}/sources`);
    await page.until(`${text('.page')}.includes('Use evidence from 2 sources?')`);
    assert.match(await page.evaluate(text('.admissions')), /cloud-two.*Reads AWS account \d{12} \(global services, eu-west-1\)\..*code-two.*Reads GitHub organization tinybarge\./);
    assert.doesNotMatch(await page.evaluate(text('.page')), /VIEW_NOT_CONFIGURED|AccessDenied|\/global/);
    assert.equal(await page.evaluate(`document.querySelectorAll('.admissions .button').length`), 2, 'Each of them alone is possible too');
    assert.deepEqual(await page.evaluate(FITS), []);
    await press(page, 'Send all 2 for approval');
    await page.until(`!${text('.page')}.includes('Use evidence from')`);
    assert.deepEqual((await read(page, '/v1/sources')).filter(({ id }) => id.endsWith('-two')).map(({ state }) => state), ['PROPOSED', 'PROPOSED']);

    await become(page, 'anna', origin, '/approvals');
    await page.until(`!!${card('cloud-two')}`);
    assert.match(await page.evaluate(`${card('cloud-two')}.textContent`), /New sourceAWS cloud-two/);
    assert.doesNotMatch(await page.evaluate(`${card('cloud-two')}.textContent`), /critical/);
    assert.match(await page.evaluate(text('.page .sentence')), /3 new sources/);
    await assertClean(page, origin);
  }
});

test('the first item always has the main button, also under the mouse, and long details stay two lines', TIMEOUT, async (t) => {
  for (const size of [DESKTOP, PHONE]) {
    const { page, origin } = await site(t, '/controls', 'company', size);
    const names = Array.from({ length: 60 }, (_, number) => `Policy number ${number}`).join(', ');

    await page.until(title('Controls'));
    await answerWith(page, '/v1/home', `(answer) => {
      const [first, ...more] = answer.work.todo.filter(({ action }) => action.kind === 'OPEN').map((item) => ({ ...item, detail: ${JSON.stringify(names)} }));
      const wait = { reason: 'SECOND_PERSON', names: [], until: null, missingRole: { role: 'APPROVER', group: '${GROUP}' } };

      return { ...answer, work: { ...answer.work, todo: [{ ...first, why: null }, ...more], waiting: [{ ...first, id: 'waits', title: 'Something waits', waiting: wait }] } };
    }`);
    await go(page, '/');
    // The page first shows what it read before.
    await page.until(`!!document.querySelector('.first-item a.button') && ${text('.first-item')}.includes('Policy number 1')`);

    const paint = `getComputedStyle(document.querySelector('.first-item a.button')).backgroundColor`;
    const coral = await page.evaluate(`((probe) => { probe.className = 'button-main'; document.body.append(probe); const color = getComputedStyle(probe).backgroundColor; probe.remove(); return color; })(document.createElement('i'))`);

    assert.equal(await page.evaluate(paint), coral);
    // A link is never "enabled", so its color under the mouse needs a rule of its own.
    assert.equal(await page.evaluate(`[...document.styleSheets].flatMap((sheet) => [...sheet.cssRules]).some((rule) => rule.selectorText?.includes('a.button-main:hover'))`), true);
    assert.ok((await page.evaluate(text('.first-item p:not(.first-item-due)'))).endsWith('…'));
    assert.deepEqual(await page.evaluate(`[...document.querySelectorAll('.page .line-detail')].filter((item) => item.clientHeight > 2 * parseFloat(getComputedStyle(item).lineHeight) + 1).map((item) => item.textContent.slice(0, 40))`), []);
    assert.equal(await page.evaluate(`${text('.page')}.includes('Nobody in ${GROUP} yet')`), true);
    assert.deepEqual(await page.evaluate(FITS), []);
    await assertClean(page, origin);
  }
});

test('while nobody has the role of an approver, the page names the group that gives it', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/controls', 'company', DESKTOP);
  const sentence = `Nobody with the role Approver has signed in yet. Add somebody to the group ${GROUP} in the company sign-in`;
  const missingRole = `{ role: 'APPROVER', group: '${GROUP}' }`;

  await page.until(title('Controls'));
  await answerWith(page, '/v1/proposals', `(answer) => ({ ...answer, waiting: answer.waiting.map((item) => ({ ...item, confirmers: [], mayConfirm: false, missingRole: ${missingRole} })) })`);
  await go(page, '/approvals');
  await page.until(`${text('.page .proposal')}.includes(${JSON.stringify(sentence)})`);
  assert.equal(await page.evaluate(`${text('.page')}.includes('No approver assigned')`), false);

  await answerWith(page, '/v1/policies/change-and-development', `(answer) => ({ ...answer, draft: { ...answer.draft, blockedBy: [], mayApprove: false, missingRole: ${missingRole} } })`);
  await go(page, '/policies/change-and-development');
  await page.until(`${text('.box')}.includes(${JSON.stringify(sentence)})`);
  await assertClean(page, origin);
});

test('whoever comes back after the command sees which source saw the repair, and something removed is not green', TIMEOUT, async (t) => {
  for (const size of [DESKTOP, PHONE])
    for (const gone of [false, true]) {
      const { page, origin } = await site(t, '/controls', 'company', size);

      await page.until(title('Controls'));
      await answerWith(page, `/v1${BUCKET}`, `(answer) => ({ ...answer, finding: { ...answer.finding, state: 'FIXED', since: new Date(Date.now() - 7_500_000).toISOString() }, fixes: [], failedItems: [], fixesFor: null, waiting: null, exception: null, mayAct: false, moreTime: null, fixed: { seenAt: new Date(Date.now() - 300_000).toISOString(), sourceId: 'aws-production', kind: 'aws', kindName: 'AWS', gone: ${gone} } })`);
      await go(page, BUCKET);
      await page.until(`!!document.querySelector('.fixed-box') && !!document.querySelector('.first-item')`);

      const said = await page.evaluate(text('.fixed-box'));

      assert.match(said, gone ? /No longer exists.*AWS \(aws-production\) saw 5 minutes ago that it was removed, not repaired\./ : /Fixed.*AWS \(aws-production\) saw it 5 minutes ago\./);
      assert.match(said, /Open for 2 h, due /);
      assert.equal(await page.evaluate(`document.querySelector('.fixed-box .square').dataset.color`), gone ? 'empty' : 'ok', 'Only a repair that a source saw is green');
      assert.match(await page.evaluate(text('.page .lead')), /AWS, eu-west-1, 482915067733/);
      assert.equal(await page.evaluate(`!!document.querySelector('.finding-answers, .fixes, .failed-items')`), false);
      assert.deepEqual(await page.evaluate(FITS), []);
      await assertClean(page, origin);
    }
});

test('an approval shows how many policies wait for their time, and the names only on demand', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/controls', 'company', DESKTOP);

  await become(page, 'anna', origin, '/controls');
  await page.until(title('Controls'));
  await answerWith(page, '/v1/policies', `(answer) => answer.map((policy) => ({ ...policy, draftState: policy.draftState === null ? null : 'APPROVED' }))`);
  await go(page, '/policies?tab=approve');
  await page.until(`/\\d+ polic(?:y|ies) approved, not in effect yet/.test(${text('.box')})`);
  assert.equal(await page.evaluate(`document.querySelector('.box details').open`), false);
  await assertClean(page, origin);
});
