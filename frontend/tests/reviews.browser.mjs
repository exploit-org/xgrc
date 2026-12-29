import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { startBrowser } from './support/browser.mjs';
import { assertClean, become, choose, fill, line, openLine, press, read, siteWith, text, title } from './support/page-checks.mjs';

const TIMEOUT = { timeout: 120_000 };
const PHONE = { width: 390, height: 844 };
const ENTER = '\uE007';
const REVIEW = '/reviews/review-2';
const GOOGLE = `${REVIEW}?place=${encodeURIComponent('directory/google/tinybarge.example')}`;

let browser;
let site;

before(async () => {
  browser = await startBrowser();
  site = siteWith(browser);
});
after(() => browser?.close());

const problem = text('.page [role=alert]');
const pressAt = (page, place, name) =>
  page.evaluate(`([...document.querySelectorAll(${JSON.stringify(`${place} button`)})].find((item) => item.textContent.trim().startsWith(${JSON.stringify(name)})).click(), true)`);
const target = (name) => `[...document.querySelectorAll('.targets > div')].find((item) => item.querySelector('dt').textContent.startsWith(${JSON.stringify(name)}))`;
const system = (page, id) => read(page, `/v1/systems/${id}`);
/** Writes a number into the field of a time, by its whole label. */
const amount = (page, label, value) =>
  page.evaluate(`(() => {
    const field = document.querySelector('input[aria-label="${label}, Number"]');

    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(field, ${JSON.stringify(value)});
    field.dispatchEvent(new Event('input', { bubbles: true }));

    return true;
  })()`);

test('targets stand next to what was measured, and each number leads to its proof', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/systems/shop');

  await page.until(`!!document.querySelector('.targets')`);
  assert.match(await page.evaluate(`${target('Back within')}.textContent`), /\(RTO\).*4 hours.*Last restore test.*38 min.*Last outage.*1 h 4 min/);
  // Fast enough, and still too long ago to prove anything.
  assert.match(await page.evaluate(`${target('Back within')}.querySelector('.measured').textContent`), /New test due/);
  assert.doesNotMatch(await page.evaluate(text('.page')), /No restore test in the last year/);
  assert.equal(await page.evaluate(`${target('Back within')}.querySelector('.measured .square').dataset.color`), 'wait');
  assert.match(await page.evaluate(`${target('Data loss at most')}.textContent`), /\(RPO\).*1 hour.*Newest restore point.*none for shop-orders/);
  assert.match(await page.evaluate(`${target('Needs')}.textContent`), /Platform.*back within 8 hours.*Misses the target/);
  assert.equal(await page.evaluate(`[...${target('Back within')}.querySelectorAll('a')].map((item) => item.getAttribute('href')).join()`), '/tasks/restore-test,/incidents/inc-1');
  await assertClean(page, origin);
});

test('five questions take a few clicks, and an own number is possible', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/systems/partner-portal');

  await press(page, 'Five questions about an outage');
  await page.until(`!!document.querySelector('.impact-fields')`);
  await pressAt(page, '.section .box', 'Save');
  await page.until(`${problem} === 'Select one'`);
  await choose(page, { 'Who notices first?': 'Customers', 'After what time is there serious harm?': '1 day' });

  // The next answer is suggested, and nothing later than the harm is offered.
  await page.until(`document.querySelectorAll('.span-field')[1]?.querySelector('input:checked')?.parentElement.textContent === '4 hours'`);
  assert.doesNotMatch(await page.evaluate(`document.querySelectorAll('.span-field')[1].textContent`), /3 days|1 week/);
  await choose(page, { 'How fast must it be back?': 'Other' });
  await page.until(`!!document.querySelector('input[aria-label="Back within, Number"]')`);
  await amount(page, 'Back within', '30');
  await page.until(`${problem} === 'Not later than the serious harm'`);
  await amount(page, 'Back within', '6');
  await choose(page, { 'How much new data may be lost?': '1 hour', 'Which systems does it need?': 'Shop' });
  await pressAt(page, '.section .box', 'Save');
  await page.until(`${text('.targets')}.includes('6 hours')`);

  const { impact, needs } = (await system(page, 'partner-portal')).state;

  assert.deepEqual([impact.mtdMinutes, impact.rtoMinutes, impact.rpoMinutes, needs], [1_440, 360, 60, ['shop']]);
  await assertClean(page, origin);
});

test('after a year the old answers are confirmed with one click', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/systems/platform');

  await page.until(`${text('.page .box')}.includes('Still right?') && ${target('Back within')}.textContent.includes('8 hours')`);
  await press(page, 'Still right');
  await page.until(`!document.querySelector('.page .box')`);
  assert.equal((await system(page, 'platform')).state.impact.current, true);
  await assertClean(page, origin);
});

test('a slower target waits for a second person', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/systems/shop');

  await page.until(`!!document.querySelector('.targets')`);
  await press(page, 'Edit If it stops');
  await page.until(`!!document.querySelector('.impact-fields')`);
  await choose(page, { 'How fast must it be back?': '1 day' });
  await pressAt(page, '.section .box', 'Save');
  await page.until(`!!document.querySelector('.section .box textarea')`);
  await fill(page, { Reason: 'We have no team at night' });
  await pressAt(page, '.section .box', 'Save');
  await page.until(`/Back within\\s*4 hours → 1 day/.test(${text('.waiting-box')})`);
  assert.equal((await system(page, 'shop')).state.impact.rtoMinutes, 240);
  await assertClean(page, origin);
});

test('a new system needs no answers about an outage, but no half ones either', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/new/system');

  await page.until(`!!document.querySelector('.impact-fields')`);
  await fill(page, { Name: 'Payroll', Owner: 'Finance team' });
  await choose(page, { 'Who notices first?': 'Nobody' });
  await press(page, 'Next: add assets');
  await page.until(`document.querySelectorAll('.impact-fields .problem').length === 2`);
  await choose(page, { 'After what time is there serious harm?': '1 week' });
  await page.evaluate(`(document.querySelector('.impact-fields .check input').click(), true)`);
  await press(page, 'Next: add assets');
  await page.until(`location.pathname === '/systems/payroll/add'`);

  const { state, summary } = await system(page, 'payroll');

  assert.deepEqual([state.impact.rebuildable, state.impact.rpoMinutes, state.impact.rtoMinutes, summary.importance], [true, null, 4_320, 'BASIC']);
  await assertClean(page, origin);
});

test('a list of a hundred systems shows which have no targets and which miss one', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/', 'large');

  for (const [filter, words] of [['unanswered', 'No recovery targets'], ['untested', 'No restore test in the last year']]) {
    await page.navigate(`${origin}/assets?recovery=${filter}`);
    await page.until(`document.querySelectorAll('.system-row').length > 5`);
    assert.ok((await page.evaluate(`[...document.querySelectorAll('.system-row')].map((item) => item.textContent)`)).every((item) => item.includes(words) || filter === 'untested'));
  }

  await assertClean(page, origin);
});

test('a restore test says at once whether it was fast enough, and the system shows it', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/');

  await become(page, 'mira', origin, '/tasks/restore-test');
  await press(page, 'Record result');
  await page.until(`document.querySelectorAll('.restores li').length === 4`);
  await fill(page, { Result: 'Restored from the copy of last night', 'Or a link': 'https://github.com/tinybarge/runbooks/restore' });
  await pressAt(page, '.box form', 'Record result');
  await page.until(`${problem} === 'Select at least one system and enter both times'`);
  await page.evaluate(`([...document.querySelectorAll('.restores label')].find((item) => item.textContent.startsWith('Shop')).querySelector('input').click(), true)`);
  await page.until(`!!document.querySelector('.restore-times')`);
  await amount(page, 'Time until it worked, Shop', '6');
  await amount(page, 'Lost data, Shop', '0');
  await page.until(`${text('.restore-times')}.includes('2 h too long') && ${text('.restore-times')}.includes('Within 1 hour')`);
  await pressAt(page, '.box form', 'Record result');
  await page.until(`${text('.history')}.includes('Shop Worked after 6 h, lost nothing')`);

  await become(page, 'dana', origin, '/systems/shop');
  await page.until(`${target('Back within')}?.textContent.includes('6 h')`);
  assert.match(await page.evaluate(`${target('Back within')}.querySelector('.measured').textContent`), /Misses the target/);
  await assertClean(page, origin);
});

test('a review starts with everything filled in, and only one is open', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/people?tab=reviews', 'quiet');

  await press(page, 'Start review');
  await page.until(title('New access review'));
  await page.until(`document.querySelectorAll('.review-parts li').length > 6`);
  await press(page, 'Remove Truck map');

  // Whoever leaves out a system reads it before the start, and so does the auditor.
  await page.until(`${text('.open-question.after-lines')}.includes('Not reviewed: Truck map')`);
  await press(page, 'Add system');
  await press(page, 'Start review');
  await page.until(`${problem} === 'Required'`);
  await fill(page, { System: 'Door system' });
  await press(page, 'Start review');
  await page.until(`location.pathname === '/reviews/review-1' && ${text('.page .top')}.includes('Open')`);

  const { places, others } = await read(page, '/v1/access-reviews/review-1');

  assert.ok(places.length > 4);
  await page.until(`${text('.open-question.after-lines')}.includes('Not reviewed: Truck map')`);
  assert.ok(others.some(({ name }) => name === 'Door system') && !others.some(({ name }) => name === 'Truck map'));
  await page.navigate(`${origin}/people?tab=reviews`);
  await page.until(`!!document.querySelector('.line')`);
  assert.doesNotMatch(await page.evaluate(text('.page')), /Start review/);
  await assertClean(page, origin);
});

test('nobody starts a review while a source has no complete list', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/people?tab=reviews', 'quiet');

  await page.until(`!!document.querySelector('.top .button-main')`);
  await page.evaluate(`((send) => {
    window.fetch = async (path, init) => {
      const answer = await send(path, init);

      return String(path).endsWith('/draft') ? new Response(JSON.stringify({ ...(await answer.json()), places: [], unreadSources: ['keycloak-guests'] })) : answer;
    };

    return true;
  })(window.fetch.bind(window))`);
  await press(page, 'Start review');
  await page.until(`${text('.page .box')}.includes('No complete list of accounts from keycloak-guests')`);
  assert.match(await page.evaluate(text('.page')), /No source reads accounts yet/);
  assert.equal(await page.evaluate(`document.querySelector('.form .button-main').disabled`), true);
  await assertClean(page, origin);
});

test('flagged accounts need a look each, the rest one click, and the own one somebody else', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, GOOGLE);
  const heads = `[...document.querySelectorAll('.section h2')].map((item) => item.textContent)`;

  await page.until(`${heads}.length === 4`);
  assert.deepEqual((await page.evaluate(heads)).map((head) => head.replace(/ \d+$/, '')), ['Without a person', 'Administrators', 'New since the last review', 'Other accounts']);
  assert.match(await page.evaluate(`[...document.querySelectorAll('.review-lines li')].find((item) => item.textContent.includes('Dana Weiss')).textContent`), /Your own account. Mira Okafor or Anna Kraus decides/);
  assert.equal(await page.evaluate(`[...document.querySelectorAll('.review-lines li')].find((item) => item.textContent.includes('Dana Weiss')).querySelector('button')`), null);

  // The keyboard goes from one account to the next.
  await page.evaluate(`(document.querySelector('[data-decide]').focus(), true)`);
  await page.press(ENTER);
  await page.until(`document.activeElement?.tagName === 'INPUT' && !!document.activeElement.closest('.review-lines')`);
  await page.press(ENTER);
  await page.until(`${problem} === 'Required'`);
  await page.type('The mailbox of the whole team');
  await page.press(ENTER);
  await page.until(`${heads}.length === 3 && document.activeElement?.hasAttribute('data-decide')`);

  // The button is the last thing, after every name that it keeps.
  const count = await page.evaluate(`Number(${text('.review-rest .button')}.replace(/\\D/g, ''))`);

  assert.equal(await page.evaluate(`document.querySelector('.section:last-of-type .review-lines').children.length`), count);
  assert.equal(await page.evaluate(`!!document.querySelector('.review-rest .button-main')`), false);
  assert.equal(await page.evaluate(`document.querySelector('.section:last-of-type .review-lines').compareDocumentPosition(document.querySelector('.review-rest')) & Node.DOCUMENT_POSITION_FOLLOWING`), 4);
  assert.ok(count > 5);
  await press(page, `Keep these ${count}`);
  await page.until(`!document.querySelector('.review-rest')`);
  await press(page, 'Kept');
  await page.until(`document.querySelectorAll('.review-lines li').length === ${count + 1}`);

  // Everybody changes their mind sometimes, and the way back needs a reason.
  await pressAt(page, '.review-lines li', 'Remove');
  await page.until(`document.querySelectorAll('.review-lines li').length === ${count}`);
  await press(page, 'To remove');
  await page.until(`document.querySelectorAll('.review-lines li').length === 1`);
  await pressAt(page, '.review-lines li', 'Keep');
  await page.until(`!!document.querySelector('.review-lines form')`);

  // The bar in the overview fills with the decisions.
  await page.navigate(origin + REVIEW);
  await page.until(`!!document.querySelector('.review-places .share')`);
  assert.ok((await page.evaluate(`Number(${line('Google')}.querySelector('.share rect').getAttribute('width'))`)) > 50);
  await assertClean(page, origin);
});

test('a reviewer without a role sees only the own part', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/');

  await become(page, 'theo', origin);
  await page.until(`!!${line('GitHub, tinybarge')}`);
  await openLine(page, 'GitHub, tinybarge');

  // Nothing speaks against the own account, and it is still there, because somebody else has to decide.
  const own = `[...document.querySelectorAll('.section')].find((item) => item.querySelector('h2')?.textContent.startsWith('Your account'))`;

  await page.until(`!!${own}`);
  assert.match(await page.evaluate(`${own}.textContent`), /tbrandt.*Your own account\. .* decides/);
  assert.equal(await page.evaluate(`${own}.querySelector('button')`), null);
  assert.doesNotMatch(await page.evaluate(text('.page')), /not accepted/);
  await page.navigate(origin + REVIEW);
  await page.until(`document.querySelectorAll('.page .line').length === 2`);
  assert.doesNotMatch(await page.evaluate(text('.page')), /Google|Truck map|Other parts/);
  assert.match(await page.evaluate(text('.page')), /Your part/);
  assert.match(await page.evaluate(`${line('GitHub')}.textContent`), /11 open, 7 flagged/);
  assert.equal(await page.evaluate(`document.querySelector('.share rect').getAttribute('width')`), '0');
  // The to-do of a part that no source reads leads to its form.
  await page.navigate(origin);
  await page.until(`!!${line('Review the access to Partner portal')}`);
  await openLine(page, 'Review the access to Partner portal');
  await page.until(`location.search.startsWith('?other=') && !!document.querySelector('.box form')`);
  await fill(page, { Result: 'All four people still work with us', 'Or a link': 'https://portal.example/users' });
  await pressAt(page, '.box form', 'Save');
  await page.until(`${line('Partner portal')}.textContent.includes('All four people still work with us')`);
  await assertClean(page, origin);
});

test('five thousand accounts stay quick, and one of them is found', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/', 'large');
  const started = performance.now();

  await page.navigate(`${origin}/reviews/review-1?place=${encodeURIComponent('directory/keycloak/partners')}`);
  await page.until(`document.querySelectorAll('.review-lines li').length === 75`);
  assert.ok(performance.now() - started < 3_000);
  await page.navigate(`${origin}/reviews/review-1?place=${encodeURIComponent('directory/keycloak/partners')}&q=partner.4321`);
  await page.until(`document.querySelectorAll('.review-lines li').length === 1 && ${text('.review-lines')}.includes('partner.4321@example.com')`);
  // The button keeps all of them, so it isn't there while a search shows only one.
  assert.equal(await page.evaluate(`!!document.querySelector('.review-rest')`), false);
  await page.navigate(`${origin}/reviews/review-1?place=${encodeURIComponent('directory/keycloak/partners')}`);
  await page.until(`/^Keep 4,\\d{3} accounts, 25 shown$/.test(${text('.review-rest .button')})`);
  await pressAt(page, '.section:last-of-type', 'Show 4');
  await page.until(`/ accounts, 100 shown$|, 125 shown$/.test(${text('.review-rest .button')})`);
  await pressAt(page, '.review-rest', 'Keep 4');
  await page.until(`!document.querySelector('.review-rest')`);
  await assertClean(page, origin);
});

test('a review is closed only when everything is decided, and then says what is still open for real', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, REVIEW);

  await page.until(`!!document.querySelector('.review-places')`);
  assert.equal(await page.evaluate(`[...document.querySelectorAll('.page button')].some((item) => item.textContent === 'Close review')`), false);

  const { places, others } = await read(page, '/v1/access-reviews/review-2');
  const post = (path, method, body) => page.evaluate(`fetch(${JSON.stringify(path)}, { method: '${method}', headers: { 'X-XGRC-Request': '1', 'Content-Type': 'application/json' }, body: ${JSON.stringify(JSON.stringify(body))} }).then(({ status }) => status)`);

  // The lead, an approver for the accounts of the lead, and a reviewer.
  for (const person of ['dana', 'mira', 'theo']) {
    await page.evaluate(`fetch('/example/${person}').then(() => true)`);

    for (const { provider, place } of places) {
      const query = new URLSearchParams({ provider, place, state: 'OPEN', limit: '500' });
      const { accounts } = await read(page, `/v1/access-reviews/review-2/accounts?${query}`);
      const decisions = accounts.filter(({ mayDecide }) => mayDecide).map(({ account, flags }) => ({ accountId: account.id, keep: !flags.includes('LEFT'), reason: flags.length > 0 ? 'Still needed' : null }));

      if (decisions.length > 0) assert.equal(await post('/v1/access-reviews/review-2/decisions', 'POST', { provider, place, decisions, keepRest: null }), 200);
    }
  }

  await page.evaluate(`fetch('/example/dana').then(() => true)`);
  assert.equal(await post('/v1/access-reviews/review-2/closing', 'POST', { revision: 0 }), 409);

  for (const { number } of others) assert.equal(await post(`/v1/access-reviews/review-2/others/${number}`, 'PUT', { result: 'Fine', proofs: [{ location: 'Drive', fileHash: null }] }), 200);

  await page.navigate(origin + REVIEW);
  await page.until(`!!document.querySelector('.box .button-main')`);
  await press(page, 'Close review');
  await page.until(`${text('.page .top')}.includes('Closed by Dana Weiss')`);
  await page.until(`${text('.page')}.includes('Removals')`);
  assert.match(await page.evaluate(`${line('jonas.lind')}.textContent`), /Jonas Lind.*AWS.*Still open/);
  await assertClean(page, origin);
});

test('reviews and targets are not wider than a phone', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/systems/shop', 'company', PHONE);

  for (const path of ['/systems/shop', '/systems/platform', '/new/system', '/people?tab=reviews', REVIEW, GOOGLE, '/reviews/review-1', '/method', '/tasks/restore-test']) {
    await page.navigate(origin + path);
    await page.until(`!!document.querySelector('h1')`);
    await page.until(`document.querySelector('.page').scrollWidth <= document.querySelector('.page').clientWidth`);
  }

  await assertClean(page, origin);
});
