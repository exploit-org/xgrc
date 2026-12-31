import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { SETUPS } from '../src/constant/collector.ts';
import { startBrowser } from './support/browser.mjs';
import { assertClean, become, card, change, choose, confirmAll, DESKTOP, fact, fill, giveReason, go, halfAMinute, leaveFor, line, offer, menu, NO_PEEK, openLine, peek, pick, press, pressIn, read, send, siteWith, text, title } from './support/page-checks.mjs';

/** Some tests have a `pick` of their own. */
const pickItem = pick;
const TIMEOUT = { timeout: 120_000 };
const FITS = `[document.documentElement, ...document.querySelectorAll('.page')].filter((item) => item.scrollWidth > item.clientWidth + 1).map((item) => item.className || 'window')`;
const [ENTER, ESCAPE, DOWN, UP] = ['\uE007', '\uE00C', '\uE015', '\uE013'];
const NARROW = { width: 1073, height: 800 };
const PHONE = { width: 390, height: 844 };
const DAY_MS = 86_400_000;
/** The method as somebody sends it back. */
const methodOf = async (page) => {
  const { risksToRateAgain: _r, waiting: _w, classes, ...method } = await read(page, '/v1/method');

  return { ...method, classes: classes.map(({ id, name, importance }) => ({ id, name, importance })), replacedClasses: [] };
};
const BACKUPS = '/findings/a-orders.aws.rds-backups';

let browser;
let site;

before(async () => {
  browser = await startBrowser();
  site = siteWith(browser);
});
after(() => browser?.close());

test('a short look stands next to the list, always leads to the page, and works from the keyboard', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/assets');
  const focused = `document.activeElement.dataset.row`;

  await page.until(`document.querySelectorAll('.system-row').length === 6 && !document.querySelector('.line')`);
  await page.evaluate(`(document.querySelector('.system-row .unfold[aria-label="Assets Shop"]').click(), true)`);
  await page.until(`!!document.querySelector('[data-row="asset/a-orders"]')`);
  await page.evaluate(`(document.querySelector('[data-row="asset/a-orders"]').focus(), true)`);
  await page.press(DOWN);
  assert.equal(await page.evaluate(focused), 'asset/a-uploads');
  await page.press(ENTER);
  await page.until(`${peek('shop-uploads')} && document.activeElement.className === 'peek'`);
  assert.equal(await page.evaluate(`document.querySelector('.line[data-selected] [data-row]').dataset.row`), 'asset/a-uploads');
  await page.press(UP);
  await page.until(peek('shop-orders'));
  await page.press(ESCAPE);
  await page.until(`${NO_PEEK} && ${focused} === 'asset/a-orders'`);

  await openLine(page, 'edge-1');
  await page.until(peek('edge-1'));
  await page.evaluate(`(document.querySelector('.peek-open a').click(), true)`);
  await page.until(`${title('edge-1')} && ${NO_PEEK} && location.pathname === '/assets/a-edge'`);
  await page.evaluate(`(history.back(), true)`);
  await page.until(`${title('Assets')} && ${peek('edge-1')}`);
  await page.evaluate(`(history.back(), true)`);
  await page.until(`${title('Assets')} && ${NO_PEEK}`);
  await assertClean(page, origin);
});

test('without room for two, a row opens the page, and so does a link to a short look', TIMEOUT, async (t) => {
  for (const size of [NARROW, PHONE]) {
    const { page, origin } = await site(t, '/risks', 'company', size);

    await page.until(`!!${line('A database is deleted')}`);
    await openLine(page, 'A database is deleted');
    await page.until(`location.pathname === '/risks/lost-database' && ${title('A database is deleted or damaged')}`);
    await go(page, '/assets?peek=asset:a-edge');
    await page.until(`location.pathname === '/assets/a-edge' && ${title('edge-1')}`);
    assert.equal(await page.evaluate(NO_PEEK), true);
    await assertClean(page, origin);
  }
});

test('going back shows the list where the person left it', TIMEOUT, async (t) => {
  const { page } = await site(t, '/controls', 'company', NARROW);
  const scroll = `document.getElementById('page').scrollTop`;

  await page.until(`document.querySelectorAll('.line').length > 50`);
  await page.evaluate(`(document.getElementById('page').scrollTo(0, 1500), true)`);
  await page.evaluate(`new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true))))`);
  await page.evaluate(`(document.querySelectorAll('[data-row]')[45].click(), true)`);
  await page.until(`location.pathname.startsWith('/controls/') && !!document.querySelector('.crumbs') && ${scroll} === 0`);
  await page.evaluate(`(history.back(), true)`);
  await page.until(`document.querySelectorAll('.line').length > 50 && ${scroll} === 1500`);
});

test('a new system leads straight to what belongs to it, and says what will move', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/new/system');

  await page.until(`document.querySelectorAll('.checks input').length > 5`);
  await fill(page, { Name: 'Mail', 'Owner': 'Theo Brandt' });
  await page.evaluate(`([...document.querySelectorAll('.checks label')].find((item) => item.textContent.startsWith('Customer data')).click(), true)`);
  await press(page, 'Next: add assets');
  await page.until(`${title('Add assets to Mail')} && document.querySelectorAll('.choose li').length === 2`);
  await press(page, 'All');
  await page.until(`document.querySelectorAll('.choose li').length > 10`);

  const order = await page.evaluate(`[...document.querySelectorAll('.choose .line-end')].map((item) => item.textContent)`);

  assert.deepEqual(order.slice(0, 2), ['no system', 'no system']);
  assert.match(order[2], /^moves from .+$/);

  const pick = (name) => page.evaluate(`([...document.querySelectorAll('.choose label')].find((item) => item.textContent.startsWith(${JSON.stringify(name)})).click(), true)`);

  await pick('shop-orders');
  await pick('shop-export-old');
  await page.until(`${text('.choose-end')}.includes('1 asset moves from another system') && ${text('.choose-end .check')}.includes('starts with shop-')`);
  await page.evaluate(`(document.querySelector('.choose-end .check').click(), true)`);
  await press(page, 'Add 2');
  await page.until(`location.pathname === '/systems/mail' && ${text('.page')}.includes('name starts with shop-')`);

  const { assets } = await read(page, '/v1/assets');

  assert.deepEqual(assets.filter(({ systemId }) => systemId === 'mail').map(({ name }) => name).sort(), ['shop-export-old', 'shop-orders']);
  await assertClean(page, origin);
});

test('a suggestion says why, and one click puts the asset there', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/assets?tab=unsorted');

  await page.until(`${text('.box[data-tone=ask]')}.includes('Suggested system: Shop (The name starts with "shop-"')`);
  await press(page, 'Add to Shop');
  await page.until(`!${text('.page')}.includes('shop-export-old')`);
  assert.equal((await read(page, '/v1/assets/a-export')).summary.systemId, 'shop');

  await go(page, '/assets/a-hackathon');
  await page.until(title('hackathon-2024'));
  await press(page, 'Move');
  await page.until(`!!document.querySelector('.box .picker')`);
  await pick(page, 'System', 'Platform');
  await page.evaluate(`(document.querySelector('.box .button-main').click(), true)`);
  await page.until(`${fact('System')}.textContent.includes('Platform')`);
  await assertClean(page, origin);
});

test('less importance waits for a second person, and until the answer the stricter one holds', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/systems/shop');
  const importance = `${fact('Importance')}.textContent`;

  await page.until(`${fact('Importance')} && ${importance}.includes('Critical, holds Customer data')`);
  await change(page, 'Importance');
  await choose(page, { 'Importance': 'Important' });
  await press(page, 'Save');
  await page.until(`${text('.page .problem')} === 'Required'`);
  await fill(page, { 'Reason for a lower importance': 'Few customers use it' });
  await press(page, 'Save');
  await page.until(`${text('.toast')}.includes('Waiting for approval by Mira Okafor or Anna Kraus')`);
  await page.until(`${text('.waiting-box')}.includes('Critical → Important')`);
  assert.match(await page.evaluate(importance), /Critical, holds/);

  await become(page, 'anna', origin, '/systems/shop');
  await page.until(`${text('.waiting-box')}.includes('Dana Weiss') && ${text('.waiting-box')}.includes('Few customers use it')`);
  await pressIn(page, 'Few customers', 'Approve');
  await page.until(`!document.querySelector('.waiting-box') && ${importance}.includes('Important, Set by Dana Weiss: Few customers use it. Calculated: Critical.')`);
  assert.match(await page.evaluate(text('.history')), /Dana Weiss\. approved by Anna Kraus/);

  // To make it stricter again, one person is enough.
  await become(page, 'dana', origin, '/systems/shop');
  await page.until(`!!${fact('Importance')}`);
  await press(page, 'Undo');
  await page.until(`${importance}.includes('Critical, holds')`);
  await assertClean(page, origin);
});

test('a task that is done less often asks why, a stricter one does not, and the second person reads the answer', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/tasks/laptop-check');
  const asks = `[...document.querySelectorAll('.fact .field label')].some((item) => item.textContent === 'Reason')`;
  const save = `document.querySelector('.fact .button-main').click()`;

  await page.until(`!!${fact('Frequency')}`);
  await change(page, 'Frequency');
  await page.until(`!!document.querySelector('.fact .box fieldset')`);
  assert.equal(await page.evaluate(asks), false);
  await choose(page, { 'Frequency': 'Yearly' });
  await page.until(asks);
  await choose(page, { 'Frequency': 'Monthly' });
  await page.until(`!(${asks})`);
  await choose(page, { 'Frequency': 'Yearly' });
  await page.until(asks);
  await page.evaluate(`(${save}, true)`);
  await page.until(`${text('.fact .problem')} === 'Required'`);
  await fill(page, { 'Reason': 'We have three laptops' });
  await page.evaluate(`(${save}, true)`);
  await page.until(`${text('.waiting-box blockquote')} === 'We have three laptops'`);

  await change(page, 'Next due');
  await fill(page, { 'Next due': new Date(Date.now() + 200 * DAY_MS).toISOString().slice(0, 10) });
  await page.until(asks);
  await press(page, 'Cancel');
  assert.equal(await page.evaluate(`[...document.querySelectorAll('.page details .field label')].some((item) => item.textContent === 'Reason')`), true, 'To stop it always needs a reason');

  await become(page, 'anna', origin, '/approvals');
  await page.until(`!!${card('Laptop compliance check')}`);
  assert.equal(await page.evaluate(`${card('Laptop compliance check')}.querySelector('blockquote').textContent`), 'We have three laptops');
  assert.equal(await page.evaluate(`${text('.page')}.includes('No reason given')`), false);
  await assertClean(page, origin);
});

test('when only the server knows that a system gets less important, the form asks why and keeps the answer', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/systems/site');
  const chosen = `document.querySelector('.section .box .span-field input:checked')?.value`;

  await page.until(`!!document.querySelector('.targets')`);
  await press(page, 'Edit If it stops');
  await page.until(`!!document.querySelector('.impact-fields')`);
  await choose(page, { 'After what time is there serious harm?': '1 month' });
  await press(page, 'Save');
  await page.until(`[...document.querySelectorAll('.section .field label')].some((item) => item.textContent === 'Reason')`);
  assert.equal(await page.evaluate(chosen), '43200');
  await page.until(`document.activeElement.tagName === 'TEXTAREA' && !document.querySelector('.section .problem')`);
  assert.doesNotMatch(await page.evaluate(text('.page')), /The server rejected the change/);
  await fill(page, { 'Reason': 'We have a second page' });
  await press(page, 'Save');
  await page.until(`${text('.waiting-box blockquote')} === 'We have a second page'`);
  assert.equal((await read(page, '/v1/systems/site')).state.impact.mtdMinutes, 4_320);

  // More importance counts at once. Taking it back makes it less again.
  await page.navigate(`${origin}/systems/map`);
  await page.until(`!!${fact('Importance')}`);
  await change(page, 'Importance');
  await choose(page, { 'Importance': 'Critical' });
  await fill(page, { 'Reason': 'Trucks stand still without it' });
  await press(page, 'Save');
  await page.until(`${fact('Importance')}.textContent.includes('Critical, Set by Dana Weiss')`);
  await press(page, 'Undo');
  await page.until(`!!document.querySelector('.fact textarea')`);
  await fill(page, { 'Reason': 'They have a paper map now' });
  await press(page, 'Undo');
  await page.until(`${text('.waiting-box blockquote')} === 'They have a paper map now'`);
  await assertClean(page, origin);
});

test('closing a system asks why', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/systems/map');
  const close = `[...document.querySelectorAll('.page details')].at(-1)`;

  await page.until(`!!${fact('Importance')}`);
  await page.evaluate(`(${close}.open = true)`);
  await page.evaluate(`(${close}.querySelector('.button-main').click(), true)`);
  await page.until(`${close}.querySelector('.problem')?.textContent === 'Required'`);
  assert.equal((await read(page, '/v1/systems/map')).waiting, null);
  await fill(page, { 'Reason': 'We sold the trucks' });
  await page.evaluate(`(${close}.querySelector('.button-main').click(), true)`);
  await page.until(`${text('.waiting-box')}.includes('Retires the system') && ${text('.waiting-box blockquote')} === 'We sold the trucks'`);
  await assertClean(page, origin);
});

test('moving assets asks why only on the way to a less strict system, and keeps what was chosen', TIMEOUT, async (t) => {
  const sent = [];
  const { page, origin } = await site(t, '/systems/platform/add', 'company', DESKTOP, ({ method, url }) => method === 'POST' && sent.push(url));
  const pick = (name) => page.evaluate(`([...document.querySelectorAll('.choose label')].find((item) => item.textContent.startsWith(${JSON.stringify(name)})).click(), true)`);
  const chosen = `[...document.querySelectorAll('.choose input:checked')].map((item) => item.closest('label').textContent.slice(0, 11)).join()`;

  await page.until(`document.querySelectorAll('.choose li').length > 0`);
  await press(page, 'All');
  await page.until(`document.querySelectorAll('.choose li').length > 5`);
  await pick('shop-orders');
  await press(page, 'Add 1');
  await page.until(`location.pathname === '/systems/platform' && ${text('.toast')}.length > 0`);
  assert.equal((await read(page, '/v1/assets/a-orders')).summary.systemId, 'platform');

  await go(page, '/systems/site/add');
  await page.until(`${title('Add assets to Website')} && document.querySelectorAll('.choose li').length > 0`);
  await press(page, 'All');
  await page.until(`document.querySelectorAll('.choose li').length > 5`);
  await pick('shop-orders');
  await press(page, 'Add 1');
  await page.until(`document.activeElement.tagName === 'TEXTAREA' && ${chosen} === 'shop-orders'`);
  assert.equal(await page.evaluate(`document.querySelector('.page .problem') === null`), true);
  await press(page, 'Add 1');
  await page.until(`${text('.page .problem')} === 'Required'`);
  assert.deepEqual(sent, ['/v1/systems/platform/assets', '/v1/systems/site/assets'], 'An empty reason is not sent');
  await fill(page, { 'Reason': 'It has only public data now' });
  await press(page, 'Add 1');
  await page.until(`location.pathname === '/systems/site' && ${text('.waiting-box blockquote')} === 'It has only public data now'`);
  assert.equal((await read(page, '/v1/assets/a-orders')).summary.systemId, 'platform');

  // The same in the short way from the asset itself.
  await go(page, '/assets/a-uploads');
  await page.until(title('shop-uploads'));
  await press(page, 'Move');
  await page.until(`!!document.querySelector('.box .picker')`);
  await pickItem(page, 'System', 'Website');
  await page.evaluate(`(document.querySelector('.box .button-main').click(), true)`);
  await page.until(`!!document.querySelector('.box textarea') && document.querySelector('.box .picker input').value === 'Website'`);
  await fill(page, { 'Reason': 'Only pictures for everybody' });
  await page.evaluate(`(document.querySelector('.box .button-main').click(), true)`);
  await page.until(`fetch('/v1/proposals').then((answer) => answer.json()).then(({ waiting }) => waiting.some(({ items }) => items.some(({ why }) => why === 'Only pictures for everybody')))`);
  await assertClean(page, origin);
});

test('a lower rating and a closed high risk ask why, a higher rating does not', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/risks/stolen-sign-in');
  const asks = `!!document.querySelector('.fact .box textarea')`;

  await page.until(`!!${fact('Current risk')}`);
  await change(page, 'Current risk');
  await page.until(`document.querySelectorAll('.fact .box fieldset').length === 2`);
  assert.equal(await page.evaluate(asks), false);
  await choose(page, { 'Likelihood': 'Unlikely' });
  await page.until(asks);
  await fill(page, { 'Reason': 'Everybody has a key' });
  await page.evaluate(`(document.querySelector('.fact .box .button-main').click(), true)`);
  await page.until(`${text('.waiting-box blockquote')} === 'Everybody has a key' && ${text('.waiting-box')}.includes('Lower risk level')`);

  await go(page, '/risks/lost-database');
  await page.until(`${title('A database is deleted or damaged')} && !!${fact('Current risk')}`);
  assert.equal(await page.evaluate(`document.querySelector('.page details textarea') === null`), true, 'It is not above the limit');
  await change(page, 'Current risk');
  await page.until(`document.querySelectorAll('.fact .box fieldset').length === 2`);
  await choose(page, { 'Likelihood': 'Likely' });
  assert.equal(await page.evaluate(asks), false);
  await assertClean(page, origin);
});

test('a vendor that sees less asks why, and nothing empty reads like a no', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/vendors/payroll');

  await page.until(`${fact('Used since')}?.textContent.includes('not set')`);
  await change(page, 'Data');
  await page.until(`!!document.querySelector('.fact .box input:checked')`);
  await page.evaluate(`(document.querySelector('.fact .box input:checked').click(), true)`);
  await page.until(`!document.querySelector('.fact .box input:checked')`);
  await page.evaluate(`(document.querySelector('.fact .box .button-main').click(), true)`);
  await page.until(`document.activeElement.tagName === 'TEXTAREA' && !document.querySelector('.fact .box input:checked')`);
  await fill(page, { 'Reason': 'They see only numbers' });
  await page.evaluate(`(document.querySelector('.fact .box .button-main').click(), true)`);
  await page.until(`${text('.waiting-box blockquote')} === 'They see only numbers'`);
  await assertClean(page, origin);
});

test('every value that can be changed says so without a mouse', TIMEOUT, async (t) => {
  const { page } = await site(t, '/tasks/laptop-check');
  const seen = `[...document.querySelectorAll('.fact-value > button')].map((item) => [item.firstChild.textContent, getComputedStyle(item).opacity])`;

  await page.until(`!!${fact('Frequency')}`);
  assert.deepEqual(await page.evaluate(seen), [['Edit', '1'], ['Edit', '1'], ['Edit', '1']]);
});

test('leaving a vendor waits for a second person, and what is left to do there does not', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/vendors/figma');
  const leave = `[...document.querySelectorAll('.page details')].at(-1)`;
  const exit = async () => (await read(page, '/v1/vendors/figma')).state.exit;

  await page.until(`${leave}?.querySelector('summary').textContent === 'Offboard vendor'`);
  await page.evaluate(`(${leave}.open = true)`);
  await page.evaluate(`(${leave}.querySelector('.button-main').click(), true)`);
  await page.until(`${leave}.querySelector('.problem')?.textContent === 'Required'`);
  await fill(page, { 'Reason': 'We draw in another program now' });
  await page.evaluate(`(${leave}.querySelector('.button-main').click(), true)`);
  await page.until(`${text('.waiting-box')}.includes('Offboards the vendor') && ${text('.waiting-box blockquote')} === 'We draw in another program now'`);
  assert.equal(await exit(), null, 'Until the answer the vendor is watched');
  assert.equal(await page.evaluate(`${text('.page')}.includes('Offboard vendor')`), false, 'Nobody can ask twice');

  await become(page, 'anna', origin, '/approvals');
  await page.until(`${card('Figma')}?.textContent.includes('Lowers protection')`);
  await pressIn(page, 'Figma', 'Approve');
  await page.until(`!${card('Figma')}`);

  await become(page, 'dana', origin, '/vendors/figma');
  await page.until(`${text('.box')}.includes('Not used since') && ${text('.box')}.includes('Data not deleted')`);
  assert.doesNotMatch(await page.evaluate(text('.page')), /Due diligence/);
  await press(page, 'Mark data as deleted');
  await page.until(`${text('.box')}.includes('Data deleted')`);
  await press(page, 'Mark access as revoked');
  await page.until(`${text('.box')}.includes('Access revoked')`);
  assert.equal(await page.evaluate(`document.querySelector('.waiting-box') === null`), true);
  assert.deepEqual([(await exit()).accessRemoved, (await exit()).dataDeleted], [true, true]);
  await press(page, 'Use this vendor again');
  await page.until(`![...document.querySelectorAll('.page .box')].some((item) => item.textContent.includes('Not used since'))`);
  assert.equal(await exit(), null);
  await assertClean(page, origin);
});

test('a rule of the server is not called a change of somebody else', TIMEOUT, async (t) => {
  const { page } = await site(t, '/tasks/laptop-check');
  const refuse = (code) =>
    page.evaluate(`(() => {
      const send = window.fetch;

      window.fetch = (...request) => (request[1]?.method === 'PUT' ? Promise.resolve(new Response(JSON.stringify({ code: '${code}', details: 'Too many' }), { status: 409 })) : send(...request));

      return true;
    })()`);

  await page.until(`!!${fact('Frequency')}`);
  await refuse('TOO_MANY_PROPOSALS');
  await change(page, 'Frequency');
  await choose(page, { 'Frequency': 'Yearly' });
  await fill(page, { 'Reason': 'We are few' });
  await page.evaluate(`(document.querySelector('.fact .button-main').click(), true)`);
  await page.until(`${text('.fact .form > .problem')} === 'The server rejected the change. You have 100 pending changes. Withdraw some or wait for approval.'`);
  assert.equal(await page.evaluate(`document.querySelector('.fact textarea').value`), 'We are few');
});

test('a refusal needs a reason, and the author reads it', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/');

  await become(page, 'anna', origin, '/approvals');
  await page.until(`!!${card('shop-uploads')}`);
  assert.match(await page.evaluate(`${card('shop-uploads')}.textContent`), /Lowers protection, critical.*Stays broken until.*Partners load pictures/);
  await pressIn(page, 'shop-uploads', 'Reject');
  await page.evaluate(`(${card('shop-uploads')}.querySelector('.button-main').click(), true)`);
  await page.until(`${text('.proposal .problem')} === 'Required'`);
  await fill(page, { 'Reason': 'Put CloudFront in front of it this week' });
  await page.evaluate(`(${card('shop-uploads')}.querySelector('.button-main').click(), true)`);
  await page.until(`!${card('shop-uploads')} && ${line('shop-uploads')}?.textContent.includes('rejected by Anna Kraus')`);

  await become(page, 'theo', origin, '/approvals');
  await page.until(`${line('shop-uploads')}?.textContent.includes('Put CloudFront in front of it this week')`);
  assert.equal(await page.evaluate(`document.querySelector('.proposal') === null`), true, 'What others have proposed is not for an owner');
  assert.equal((await read(page, '/v1/findings')).code, 'ACCESS_DENIED');
  await assertClean(page, origin);
});

test('several changes are confirmed together only after all of them were on the screen once more', TIMEOUT, async (t) => {
  const answers = [];
  const { page, origin } = await site(t, '/', 'company', DESKTOP, ({ method, url }) => method === 'POST' && answers.push(url));
  const pick = (name) => page.evaluate(`(${card(name)}.querySelector('input[type=checkbox]').click(), true)`);

  await become(page, 'anna', origin, '/approvals');
  await page.until(`document.querySelectorAll('.proposal').length === 4`);
  assert.equal(await page.evaluate(`${card('shop-uploads')}.querySelector('input[type=checkbox]') === null`), true, 'Something critical is looked at alone');
  await pick('Access review');
  assert.equal(await page.evaluate(`document.querySelector('.chosen-bar') === null`), true);
  await pick('Office backup');
  await page.until(`${text('.chosen-bar')}.includes('2 selected')`);
  await press(page, 'Review selected');
  await page.until(`${text('.box h2')} === 'Approve 2 changes?'`);
  assert.match(await page.evaluate(text('.together')), /Quarterly → Every 6 months.*Yes → No.*Nobody uses it/);
  assert.deepEqual(answers, []);
  await press(page, 'Approve 2');
  await page.until(`document.querySelectorAll('.proposal').length === 2 && ${text('.toast')} === 'Approved'`);
  assert.deepEqual(answers, ['/v1/proposals/decisions']);
  assert.equal((await read(page, '/v1/tasks/access-review')).task.intervalMonths, 6);
  assert.equal((await read(page, '/v1/systems/office-backup')).state.audited, false);
  await assertClean(page, origin);
});

test('when one of several cannot be confirmed any more, the others count and the page says which one', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/');

  await become(page, 'anna', origin, '/approvals');
  await page.until(`document.querySelectorAll('.proposal').length === 4`);
  for (const name of ['Access review', 'Office backup']) await page.evaluate(`(${card(name)}.querySelector('input[type=checkbox]').click(), true)`);
  await page.until(`!!document.querySelector('.chosen-bar')`);
  await press(page, 'Review selected');

  // Meanwhile the lead makes the same task more frequent.
  await page.evaluate(`fetch('/example/dana').then(() => true)`);
  const { task } = await read(page, '/v1/tasks/access-review');
  assert.equal(await send(page, 'PUT', '/v1/tasks/access-review', { revision: task.revision, title: task.title, owner: { personId: 'theo', name: 'Theo Brandt' }, intervalMonths: 1, dueBy: task.dueBy, closed: false }), 200);
  await page.evaluate(`fetch('/example/anna').then(() => true)`);

  await press(page, 'Approve 2');
  await page.until(`/1 change was not approved:.*Access review: Outdated\. The item was changed in the meantime\. Reject it/.test(${text('.page > .problem')})`);
  assert.equal((await read(page, '/v1/tasks/access-review')).task.intervalMonths, 1);
  await page.until(`${card('Access review')}.textContent.includes('Outdated') && !${card('Office backup')}`);
  assert.deepEqual(await page.evaluate(`[...${card('Access review')}.querySelectorAll('button')].map((item) => item.textContent)`), ['Reject']);

  await become(page, 'dana', origin, '/approvals');
  await page.until(`${card('Access review')}?.textContent.includes('Withdraw it and request the change again')`);
  await pressIn(page, 'Access review', 'Withdraw');
  await page.until(`!${card('Access review')} && ${text('.toast')} === 'Withdrawn'`);
  await assertClean(page, origin);
});

test('nobody confirms a long change before all of it was on the screen', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/');
  const change = { ...(await methodOf(page)), decider: { personId: 'mira', name: 'Mira Okafor' }, importanceNames: ['A', 'B', 'C'], levels: ['L', 'M', 'H'], likelihoods: ['1', '2', '3'], impacts: ['4', '5', '6'], acceptable: 0, reason: 'New words' };
  const confirm = `[...${card('Risk method')}.querySelectorAll('button')].find((item) => item.textContent === 'Approve')`;

  assert.equal(await send(page, 'PUT', '/v1/method', change), 202);
  await become(page, 'anna', origin, '/approvals');
  await page.until(`!!${card('Risk method')}`);
  assert.equal(await page.evaluate(`${confirm}.disabled && ${card('Risk method')}.textContent.includes('Review all changes first')`), true);
  await page.evaluate(`(${card('Risk method')}.querySelector('.more').click(), true)`);
  await page.until(`!${confirm}.disabled`);
  await pressIn(page, 'Risk method', 'Approve');
  await page.until(`!${card('Risk method')}`);
  assert.equal((await read(page, '/v1/method')).decider.personId, 'mira');
});

test('an auditor without access sees one sentence, and after the lead has opened it everything but no button to change', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/');
  const until = new Date(Date.now() + 20 * DAY_MS).toISOString().slice(0, 10);

  const asked = await leaveFor(page, 'lena');

  for (const path of ['/', '/audit', '/people/theo']) {
    await page.navigate(origin + path);
    await page.until(`${title('No access yet')} && ${text('main')}.includes('Ask Dana Weiss to grant access.')`);
  }

  assert.deepEqual([...new Set(asked())], ['/v1/me']);
  assert.equal(await page.evaluate(`document.querySelector('.nav') === null`), true);

  await become(page, 'dana', origin, '/people?tab=access');
  await page.until(`${line('Lena Vogt')}?.textContent.includes('no access yet')`);
  await page.evaluate(`(${line('Lena Vogt')}.querySelector('button').click(), true)`);
  await fill(page, { 'Lena Vogt. Access until': until });
  await page.evaluate(`(document.querySelector('.page form .button-main').click(), true)`);
  await page.until(`${line('Lena Vogt')}.textContent.includes('granted by Dana Weiss')`);

  await become(page, 'lena', origin);
  await page.until(`${text('.lead')}.includes('Read access until') && ${menu} === 'Home,Assets,People,Risks,Incidents,Policies,Controls,Frameworks'`);

  for (const path of ['/systems/shop', '/risks/stolen-sign-in', '/policies/access-control', '/controls/access.mfa', '/frameworks/iso27001?tab=scope', '/method', '/sources', '/people?tab=access', '/approvals', '/requirements/soc2/CC6.1', '/frameworks/iso27001?tab=applicability', BACKUPS]) {
    await go(page, path);
    await page.until(`!document.querySelector('.skeleton') && ${text('.page')}.length > 60`);

    const buttons = await page.evaluate(`[...document.querySelectorAll('.page :is(.button, .fact button, input[type=checkbox]):not(:disabled)')].map((item) => item.textContent.trim())`);

    assert.deepEqual(buttons.filter((name) => !/^(?:Employee view|PDF|People|Access|Open the table|Open Company sign-in|Copy)$/.test(name)), [], path);
  }

  await assertClean(page, origin);
});

test('somebody with a second role learns on the first page that the role of the auditor does not count', TIMEOUT, async (t) => {
  const { page } = await site(t, '/');

  await page.until(`!!${line('Enable automated backups')}`);
  assert.doesNotMatch(await page.evaluate(text('.page')), /Auditor role/);
  await page.evaluate(`(() => {
    const send = window.fetch;

    window.fetch = async (...request) => {
      const answer = await send(...request);

      return request[0] === '/v1/me' ? new Response(JSON.stringify({ ...(await answer.json()), auditorRoleIgnored: true })) : answer;
    };

    return true;
  })()`);
  // Every change makes the page ask again who the person is.
  await go(page, '/systems/shop');
  await page.until(`!!${fact('Description')}`);
  await change(page, 'Description');
  await fill(page, { Description: 'Takes orders' });
  await press(page, 'Save');
  await page.until(`${fact('Description')}.textContent.includes('Takes orders')`);
  await go(page, '/');
  await page.until(`${text('.page .box')}.includes('Auditor role ignored')`);
});

test('an administrator sees sources and nothing else, and a new source counts only after a second person', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/');

  await become(page, 'kaan', origin);
  await page.until(`${title('Sources')} && ${menu}.startsWith('Sources,')`);

  for (const path of ['/assets', '/risks', '/controls', '/frameworks', '/people', '/systems/shop', '/method', '/policies', '/new/system']) {
    await go(page, path);
    await page.until(title('No access'));
  }

  await go(page, '/connect/github');
  await page.until(`document.querySelectorAll('.step').length === 3`);
  await press(page, 'Download invite.txt');
  await page.until(`${text('.steps')}.includes('must show this key of the server')`);
  await page.until(`${text('.steps')}.includes('Reads GitHub organization tinybarge')`);
  await press(page, 'Send for approval');
  await page.until(`${text('.waiting-box')}.includes('Waiting for Mira Okafor or Anna Kraus')`);

  const source = (await read(page, '/v1/sources')).at(-1);

  assert.equal(source.state, 'PROPOSED');

  await become(page, 'anna', origin, '/approvals');
  await page.until(`${card('AWS aws-backups')}?.textContent.includes('Reads AWS account')`);
  assert.match(await page.evaluate(`${card('AWS aws-backups')}.textContent`), /New sourceAWS aws-backupsIts evidence counts from now on\.Reads AWS account 915038201144 \(eu-west-1\) and AWS account 700214558102 \(global services, eu-west-1\)\.Incomplete:AWS account 700214558102 \(global services\)\. The list of all resources is not set up, so assets may be missing\. Set XGRC_AWS_VIEW_ARN/);
  await pressIn(page, `GitHub ${source.id}`, 'Approve');
  await page.until(`!${card(`GitHub ${source.id}`)}`);
  assert.equal((await read(page, '/v1/sources')).at(-1).state, 'COUNTS');
  await assertClean(page, origin);
});

test('nobody can approve a source before the page shows what it reads', TIMEOUT, async (t) => {
  let answer;
  const held = new Promise((resolve) => (answer = resolve));
  let isHeld = false;
  const { page, origin } = await site(t, '/', 'company', DESKTOP, ({ url }) => (isHeld && url === '/v1/sources' ? held : undefined));
  const approve = `[...(${card('AWS aws-backups')}?.querySelectorAll('button') ?? [])].find((item) => item.textContent.trim() === 'Approve')`;

  isHeld = true;
  await become(page, 'anna', origin, '/approvals');
  await page.until(`!!${approve}`);
  assert.equal(await page.evaluate(`${approve}.disabled`), true);
  assert.equal(await page.evaluate(`${card('AWS aws-backups')}.textContent.includes('Incomplete')`), false);

  answer();
  await page.until(`!${approve}.disabled`);
  assert.equal(await page.evaluate(`${card('AWS aws-backups')}.textContent.includes('Incomplete')`), true, 'The warning is there first');
  await assertClean(page, origin);
});

test('an application is connected from the screen, and its sign-in changes the settings and not the program', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/');

  await become(page, 'kaan', origin, '/connect');
  await page.until(`[...document.querySelectorAll('[data-kind="applications"] .choice')].map((tile) => tile.textContent).join() === 'Your own application'`);
  assert.doesNotMatch(await page.evaluate(text('.page')), /Docker|Terraform|Customer CRM/, 'Nobody can know there what these mean');
  // A second installation begins on the page of the application.
  await go(page, '/applications/crm');
  await page.until(`${text('.page')}.includes('+ Installation')`);
  await press(page, '+ Installation');
  await page.until(`location.pathname === '/connect/app.crm' && ${title('Connect Customer CRM')}`);
  // The first installation has this name already, and the second one gets files of its own.
  await page.until(`${text('.command')}.includes('/etc/xgrc-crm-2:/etc/xgrc')`);
  await fill(page, { 'Source name': 'crm-eu' });
  await page.until(`${text('.command')}.includes('--name xgrc-collector-crm-eu ')`);
  assert.match(await page.evaluate(text('.steps')), /create a client for a program[\s\S]*\/etc\/xgrc-crm-eu\/secret/);
  await choose(page, { 'Sign in to the application with': 'a token of the application' });
  await page.until(`${text('.steps')}.includes('Save it as /etc/xgrc-crm-eu/token')`);
  await press(page, 'Download invite.txt');
  await page.until(`${text('.steps')}.includes('Reads Customer CRM')`);
  assert.equal((await read(page, '/v1/sources')).at(-1).kind, 'crm');
  await assertClean(page, origin);
});

test('without an application, only the page for a new source offers one', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/connect', 'empty');

  await page.until(`[...document.querySelectorAll('[data-kind="applications"] .choice')].map((tile) => tile.textContent).join() === 'Your own application'`);

  for (const path of ['/', '/controls', '/frameworks', '/sources']) {
    await go(page, path);
    await page.until(`!!document.querySelector('.page h1')`);
    assert.doesNotMatch(await page.evaluate(text('.page')), /application/i, path);
  }

  await assertClean(page, origin);
});

test('an application that nobody knows brings its rules, and an approver reads them first', TIMEOUT, async (t) => {
  for (const size of [{ width: 1280, height: 900 }, { width: 375, height: 812 }]) {
    const { page, origin } = await site(t, '/', 'company', size);

    await become(page, 'kaan', origin, '/connect/app');
    await page.until(title('Connect your own application'));
    await fill(page, { 'Short name of the application': 'Back Office' });
    await page.until(`${text('.form')}.includes('Lowercase letters, digits and hyphens') && document.querySelector('.form .button-main').disabled`);
    await fill(page, { 'Short name of the application': 'back-office' });
    await press(page, 'Next');
    await page.until(`location.pathname === '/connect/app.back-office' && ${title('Connect back-office')}`);
    assert.deepEqual(await page.evaluate(`[...document.querySelectorAll('.step h2')].map((step) => step.textContent)`), ['Create an invitation', 'Run the collector', 'Approve the rules', 'Approve the source']);
    await press(page, 'Download invite.txt');
    await page.until(`document.querySelector('.step[aria-current] h2')?.textContent === 'Approve the rules'`);
    assert.match(await page.evaluate(text('.step[aria-current]')), /An approver has to read them\. Until then, XGRC takes no data/);

    await go(page, '/sources');
    await page.until(`${text('.page')}.includes('rules not approved')`);
    assert.doesNotMatch(await page.evaluate(text('.page')), /Use evidence from back-office/, 'There is nothing to ask for yet');

    await go(page, '/applications/back-office');
    await page.until(`${text('.rules')}.includes('Waiting for Mira Okafor or Anna Kraus')`);
    assert.equal(await page.evaluate(`document.querySelectorAll('.rules .button').length`), 0);

    await become(page, 'anna', origin, '/applications/back-office');
    await page.until(`${text('.rules .weight')} === 'New application'`);
    assert.match(await page.evaluate(text('.rules')), /New control: Exports of customer data are deleted in time[\s\S]*Commands and steps[\s\S]*It never runs them[\s\S]*In the CRM, open Data and then Exports/);
    assert.match(await page.evaluate(text('.rules')), /Valid for2 days/);
    assert.deepEqual(await page.evaluate(FITS), []);
    await press(page, 'Approve');
    await page.until(`!document.querySelector('.rules') && ${text('.page')}.includes('in use now')`);
    await assertClean(page, origin);
  }
});

test('a step opens the part of its guide, with commands to copy and links to other guides', TIMEOUT, async (t) => {
  for (const size of [{ width: 1280, height: 900 }, { width: 375, height: 812 }]) {
    const { page, origin } = await site(t, '/', 'company', size);

    await become(page, 'kaan', origin, '/connect/microsoft');
    await press(page, 'How to set this up');
    await page.until(`location.pathname + location.hash === '/guide/directory#microsoft-entra' && !!document.querySelector('.guide-text')`);
    await page.until(`Math.abs(document.querySelector('#microsoft-entra').getBoundingClientRect().top - document.querySelector('main').getBoundingClientRect().top) < 60`);
    assert.ok(await page.evaluate(`document.querySelectorAll('.guide-text table').length > 0 && document.querySelectorAll('.guide-text .command .button').length > 0`));
    assert.deepEqual(await page.evaluate(FITS), []);
    await page.evaluate(`([...document.querySelectorAll('.guide-text a')].find((link) => link.getAttribute('href').startsWith('/guide/installation')).click(), true)`);
    await page.until(`location.pathname === '/guide/installation' && document.querySelector('h1')?.textContent.length > 3`);

    await go(page, '/connect/azure');
    await page.until(`document.querySelector('a[download]')?.getAttribute('href') === '/guides/xgrc-collector-azure.zip'`);
    assert.doesNotMatch(await page.evaluate(text('.page')), /deploy|README/);
    await go(page, '/guide/nothing');
    await page.until(`!!document.querySelector('.page h1') && !document.querySelector('.guide-text')`);
    await assertClean(page, origin);
  }
});

test('the page of an application says what it has, how its controls are, and when it was read', TIMEOUT, async (t) => {
  for (const size of [{ width: 1280, height: 900 }, { width: 375, height: 812 }]) {
    const { page, origin } = await site(t, '/applications/crm', 'company', size);

    await page.until(`${text('.page')}.includes('Installations')`);
    assert.match(await page.evaluate(`[...document.querySelectorAll('.section')].find((item) => item.textContent.startsWith('Controls')).innerText`), /Exports of customer data are deleted in time\s+Nothing to check/);
    assert.match(await page.evaluate(`[...document.querySelectorAll('.section')].find((item) => item.textContent.startsWith('Installations')).innerText`), /crm\s+\d+ assets?\s+[\s\S]*ago/);
    assert.match(await page.evaluate(`${fact('What it has')}.textContent`), /Exports of customer data from the CRM/);
    assert.equal(await page.evaluate(`/[0-9a-f]{64}/.test(document.querySelector('.page').innerText)`), false, 'The digest is for an auditor, who opens it');
    assert.match(await page.evaluate(text('.page details')), /in use now[\s\S]*SHA-256 [0-9a-f]{64}/);
    assert.deepEqual(await page.evaluate(FITS), []);
    await assertClean(page, origin);
  }
});

test('a list that nobody can read shows on the source, on its application and as one item of work', TIMEOUT, async (t) => {
  for (const size of [{ width: 1280, height: 900 }, { width: 375, height: 812 }]) {
    const { page, origin } = await site(t, '/sources', 'company', size);
    const step = /People who work in the CRM \(Customer CRM crm\.tinybarge\.example\): The developer of the application has to correct the field secondFactor\. It must be on, off, or unknown/;

    await page.until(`${line('Customer CRM')}?.textContent.includes('incomplete, ')`);
    assert.equal(await page.evaluate(`${line('Customer CRM')}.querySelector('.square').dataset.color`), 'wait', 'It is not green');
    assert.match(await page.evaluate(text('.page')), step);

    await go(page, '/applications/crm');
    await page.until(`${text('.page')}.includes('Customer CRM crm does not read everything')`);
    assert.match(await page.evaluate(text('.page')), step);
    assert.match(await page.evaluate(`${fact('What it has')}.textContent`), /People who work in the CRM/);
    assert.deepEqual(await page.evaluate(FITS), []);

    await become(page, 'theo', origin);
    await page.until(`${text('.page')}.includes('Complete the data of Customer CRM crm')`);
    await assertClean(page, origin);
  }
});

/** The server removed its own file, or a new version refuses the approved rules. The answers of the example change on their way. */
const withoutRules = (page, state, problem) => page.evaluate(`(() => {
  const real = window.fetch;

  window.fetch = async (path, init) => {
    const answer = await real(path, init);

    if (!/^\\/v1\\/(?:sources|applications\\/crm)$/.test(String(path)) || !answer.ok) return answer;

    const content = await answer.json();
    const changed = Array.isArray(content)
      ? content.map((source) => (source.kind === 'crm' ? { ...source, rules: '${state}', gaps: [{ title: null, scope: null, problem: '${problem}', expected: null }] } : source))
      : { ...content, unusable: '${problem}' === 'RULES_UNUSABLE' ? 'The check crm.exports has a wrong expression' : null, offered: content.offered.map((version) => ({ ...version, state: '${state === 'WAITING' ? 'WAITING' : 'DECLINED'}' })) };

    return new Response(JSON.stringify(changed), { status: 200, headers: answer.headers });
  };

  return true;
})()`);

test('an application without rules is yellow, and one place says what to do', TIMEOUT, async (t) => {
  const boxes = `[...document.querySelectorAll('.page .box')].filter((box) => /Customer CRM|rules/.test(box.textContent)).map((box) => box.innerText).join('|')`;

  for (const [state, problem, end, onSources, onPage] of [
    ['WAITING', 'RULES_MISSING', 'rules not approved', /^New rules of Customer CRM\s+An approver has to read them\. Until then, XGRC takes no data\.[^|]*$/, /^Customer CRM crm does not read everything\s+Nobody has approved its rules[^|]*$/],
    ['DECLINED', 'RULES_MISSING', 'rules not approved', /^Customer CRM crm does not read everything\s+Nobody has approved its rules, so its data cannot be read\. An approver has to read the rules that it brings\s+Open rules[^|]*$/, /^Customer CRM crm does not read everything[^|]*$/],
    ['DECLINED', 'RULES_UNUSABLE', 'rules cannot be used', /^Customer CRM crm does not read everything\s+The approved rules cannot be used any more[^|]*$/, /^These rules no longer count[^|]*wrong expression[^|]*$/]
  ]) {
    const { page, origin } = await site(t, '/controls', 'company', { width: 375, height: 812 });

    await page.until(`!!document.querySelector('.page h1')`);
    await withoutRules(page, state, problem);
    await go(page, '/sources');
    await page.until(`${line('Customer CRM')}?.textContent.includes('${end}')`);
    assert.equal(await page.evaluate(`${line('Customer CRM')}.querySelector('.square').dataset.color`), 'wait');
    assert.match(await page.evaluate(boxes), onSources);
    await go(page, '/applications/crm');
    await page.until(`${text('.page')}.includes('Installations')`);
    assert.match(await page.evaluate(boxes), onPage);
    assert.deepEqual(await page.evaluate(FITS), []);
    await assertClean(page, origin);
  }
});

test('weaker rules stand first in red, with every command in full, and a no keeps the earlier ones', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/');

  await become(page, 'anna', origin, '/sources');
  await page.until(`${text('.page')}.includes('New rules of Customer CRM')`);
  await press(page, 'Review');
  await page.until(`location.pathname === '/applications/crm' && ${text('.rules .weight')} === '2 changes may lower protection'`);
  assert.deepEqual(await page.evaluate(`[...document.querySelectorAll('.rules-change')].map((change) => [change.hasAttribute('data-weaker'), change.querySelector('h3').textContent])`), [
    [true, 'Changed check: No export of customer data is past its date'],
    [true, 'Removed check: Every administrator of a customer has a second factor'],
    [false, 'New control: The CRM has a backup of each day']
  ]);
  const changed = await page.evaluate(text('.rules-change[data-weaker]'));

  assert.match(changed, /SeverityHigh → Low/);
  assert.match(changed, /RuleendsAt > observedAt → endsAt > observedAt \|\| !shared/);
  assert.match(changed, /Valid for2 days → 90 days/);
  assert.match(await page.evaluate(text('.rules-instructions')), /New command to fix: No export of customer data is past its date \(Command\)# Deletes the export and its copies\s*crm exports delete \$\{item\} --with-copies[\s\S]*Placeholders: item: name of the export/);
  assert.equal(await page.evaluate(`getComputedStyle(document.querySelector('.rules-instruction pre')).whiteSpaceCollapse + getComputedStyle(document.querySelector('.rules-instruction pre')).textWrapMode`), 'preservewrap', 'No end of a line is out of sight');

  const before = (await read(page, '/v1/applications/crm')).inUse.digest;

  await press(page, 'Reject');
  await page.until(`${text('.page')}.includes('Other versions')`);
  assert.equal((await read(page, '/v1/applications/crm')).inUse.digest, before);
  await page.evaluate(`(document.querySelector('.section details summary').click(), true)`);
  await press(page, 'Use this version');
  await page.until(`!document.querySelector('.rules')`);
  assert.notEqual((await read(page, '/v1/applications/crm')).inUse.digest, before);
  assert.match(await page.evaluate(text('.page')), /Approved rules[\s\S]*Approved by Anna Kraus[\s\S]*Rejected by Anna Kraus[\s\S]*Approved by Anna Kraus/);
  await assertClean(page, origin);
});

test('suggestions change nothing before a person marks them, and then they wait together', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/controls/crm.customer-admins-protected');
  const mark = (id, strength) => page.evaluate(`([...document.querySelectorAll('.link-suggestions li')].find((row) => row.textContent.startsWith('${id} ')).querySelectorAll('button')[${strength === 'required' ? 0 : 1}].click(), true)`);
  const row = (id) => `[...document.querySelectorAll('.link-suggestions li')].find((row) => row.textContent.startsWith('${id} '))?.textContent`;

  await page.until(`${text('.page')}.includes('Suggested requirements 3') && ${text('.facts')}.includes('Reported by the application')`);
  await page.until(`${text('.facts')}.includes('Not linked to any requirement')`);
  await press(page, 'Link');
  await page.until(`${text('.inline-form')}.includes('Select at least one')`);
  await mark('A.8.5', 'required');
  await mark('CC6.6', 'supporting');
  await mark('CC6.1', 'supporting');
  await mark('CC6.1', 'supporting');
  await fill(page, { Reason: 'Administrators of customers sign in there' });
  await press(page, 'Link');
  await page.until(`${row('A.8.5')}.includes('pending approval') && ${row('CC6.6')}.includes('pending approval') && ${row('CC6.1')}.includes('required')`);
  assert.deepEqual((await read(page, '/v1/controls/crm.customer-admins-protected')).requirements, []);

  await become(page, 'anna', origin, '/approvals');
  const waiting = (await read(page, '/v1/proposals')).waiting.find(({ items }) => items.some(({ name }) => name.includes('Administrators of customers')));
  assert.equal(waiting.items.length, 2);
  await page.until(`!!${card(waiting.items[0].name)}`);
  await pressIn(page, waiting.items[0].name, 'Approve');
  await become(page, 'dana', origin, '/controls/crm.customer-admins-protected');
  await page.until(`${text('.requirement-links')}.includes('A.8.5') && ${text('.requirement-links')}.includes('CC6.6')`);
  await go(page, '/requirements/iso27001/A.8.5');
  await page.until(`${text('.page')}.includes('(NIST SP 800-53)')`);
  await assertClean(page, origin);
});

test('a broken control names the source that did not answer in full, and its command can be copied', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/controls/access.mfa');
  const boxes = `[...document.querySelectorAll('.next-step > .box')].map((box) => box.textContent)`;

  await page.until(`${boxes}.length === 2`);

  const [, unread] = await page.evaluate(boxes);

  assert.match(unread, /^Not everything is checked.*keycloak incomplete data/);
  assert.doesNotMatch(unread, /aws-backups/, 'It does not count yet, so nothing of it is missing');

  await go(page, '/controls/data.no-public-exposure');
  await page.until(`!!document.querySelector('.box .command .button')`);
  assert.equal(await page.evaluate(`${boxes}.length`), 1);

  const [ground, ink] = await page.evaluate(`(({ backgroundColor, color }) => [backgroundColor, color])(getComputedStyle(document.querySelector('.box .command .button')))`);

  assert.equal(ink, 'rgb(255, 255, 255)');
  assert.notEqual(ground, 'rgb(255, 255, 255)', 'White on white says nothing');
  await assertClean(page, origin);
});

test('the auditor sees the label and no suggestion', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/');

  await become(page, 'oskar', origin, '/controls/crm.customer-admins-protected');
  await page.until(`${text('.facts')}.includes('Reported by the application')`);
  assert.doesNotMatch(await page.evaluate(text('.page')), /Suggested/);
  await go(page, '/controls/access.mfa');
  await page.until(`${title('Multi-factor authentication')}`);
  assert.doesNotMatch(await page.evaluate(text('.page')), /Reported by the application/);
  await go(page, '/sources');
  await page.until(`${line('crm')}?.textContent.includes('Customer CRM crm Reported by the application')`);
  await assertClean(page, origin);
});

test('a source that is turned off keeps counting until two people take it out', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/');

  await become(page, 'kaan', origin, '/sources');
  await page.until(`!!${line('edge-1')}`);
  await page.evaluate(`(document.querySelector('.page details').open = true, [...document.querySelectorAll('.technical')].find((item) => item.textContent.startsWith('edge-1')).querySelector('button').click(), true)`);
  await page.until(`${text('.page')}.includes('Its last evidence counts until')`);
  await page.evaluate(`([...document.querySelectorAll('.technical')].find((item) => item.textContent.startsWith('edge-1')).querySelector('.buttons button').click(), true)`);
  await page.until(`${line('edge-1')}.textContent.includes('turned off')`);
  await press(page, 'Remove source');
  await fill(page, { Reason: 'The server is gone' });
  await press(page, 'Remove source');
  await page.until(`${text('.page')}.includes('Its evidence and findings are removed')`);
  assert.equal((await read(page, '/v1/sources')).find(({ id }) => id === 'edge-1').state, 'REVOKED');
  await assertClean(page, origin);
});

test('one person alone confirms with a reason, and the page of access shows it', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/new/system', 'empty');

  await page.until(`document.querySelectorAll('.checks input').length > 5`);
  await fill(page, { Name: 'Shop', 'Owner': 'Dana Weiss' });
  await page.until(`${text('.form')}.includes('You rate and own this system, so it needs approval')`);
  await press(page, 'Next: add assets');
  await page.until(`location.pathname === '/approvals' && ${card('Shop')}?.textContent.includes('The owner rated the importance')`);
  assert.equal((await read(page, '/v1/systems')).systems.length, 0);
  await pressIn(page, 'Shop', 'Approve my own change');
  await giveReason(page, 'Reason for approving', 'There is only me');
  await page.until(`${line('Shop')}?.textContent.includes('self-approved: There is only me')`);
  await go(page, '/people?tab=access');
  await page.until(`${line('Shop')}?.textContent.includes('Dana Weiss: There is only me')`);
  assert.equal((await read(page, '/v1/systems')).systems.length, 1);
  await assertClean(page, origin);
});

test('when somebody else changed the same value, theirs shows and nothing is overwritten', TIMEOUT, async (t) => {
  const { page } = await site(t, '/systems/site');
  const { state } = await read(page, '/v1/systems/site');
  const { recordedBy: _b, recordedAt: _a, sequence: _s, ...current } = state;

  await page.until(`!!${fact('Description')}`);
  await change(page, 'Description');
  await fill(page, { 'Description': 'Mine' });
  assert.equal(await send(page, 'PUT', '/v1/systems/site', { ...current, owner: { personId: 'theo', name: 'Theo Brandt' }, purpose: 'Theirs' }), 200);
  await press(page, 'Save');
  await page.until(`${text('.page .problem')}.includes('Changed by somebody else') && ${fact('Description')}.textContent.includes('Theirs')`);
  assert.equal((await read(page, '/v1/systems/site')).state.purpose, 'Theirs');
});

test('"Done" never makes a finding green, only the next look of the source does', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, BACKUPS);

  await page.until(`!!document.querySelector('.finding-answers')`);
  assert.equal(await page.evaluate(`[...document.querySelectorAll('.page button')].some((item) => item.textContent === 'Mark as fixed')`), false, 'Only the owner says that it is fixed');
  await become(page, 'theo', origin, BACKUPS);

  await page.until(title('Enable automated backups: shop-orders'));
  await press(page, 'Mark as fixed');
  await page.until(`${text('.box')}.includes('Waiting for the next check')`);
  assert.equal(await page.evaluate(`document.querySelector('.square[data-color=ok]') === null`), true);
  await go(page, '/');
  await page.until(`${line('shop-orders')}?.textContent.includes('Next check')`);
  await go(page, BACKUPS);
  // The page asks every ten seconds.
  await page.evaluate(`new Promise((resolve) => setTimeout(() => resolve(true), 6_000))`);
  await page.until(`/^ ?Fixed.*AWS \\(aws-production\\) saw it just now/.test(${text('.fixed-box')})`);
  assert.equal(await page.evaluate(`!!document.querySelector('.fixed-box .square[data-color=ok]') && !document.querySelector('.finding-answers, .fixes')`), true);
  await assertClean(page, origin);
});

test('an owner asks for more time, and a second person decides', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/');

  await become(page, 'theo', origin, BACKUPS);
  await page.until(`!!document.querySelector('.finding-answers')`);
  assert.doesNotMatch(await page.evaluate(text('.page')), /A1\.2|A\.8\.13|Required by/);
  await press(page, 'More time');
  assert.match(await page.evaluate(text('.page .options')), /^Until1 week.*2 weeks.*1 month.*Other date$/, 'Something this dangerous gets no three months');
  await press(page, 'Send for approval');
  await page.until(`${text('.page form .problem')} === 'Required'`);
  await fill(page, { 'Reason': 'We replace it in March' });
  await choose(page, { Until: 'Other date' });
  await fill(page, { 'Other date': '2031-01-01' });
  await press(page, 'Send for approval');
  await page.until(`${text('.page form .problem')}.startsWith('Select a day from')`);
  await choose(page, { Until: '2 weeks' });
  await press(page, 'Send for approval');
  await page.until(`${text('.waiting-box')}.includes('You') && ${text('.waiting-box')}.includes('We replace it in March')`);
  assert.equal(await page.evaluate(`[...document.querySelectorAll('.page button')].some((item) => ['Mark as fixed', 'More time'].includes(item.textContent.trim()))`), false, 'It is answered already');

  await become(page, 'anna', origin, BACKUPS);
  await page.until(`!!${card('We replace it in March')}`);
  await pressIn(page, 'We replace it in March', 'Approve');
  await page.until(`${text('.box')}.includes('More time until') && ${text('.box')}.includes('Requested by Theo Brandt, approved by Anna Kraus')`);
  await assertClean(page, origin);
});

test('three people see three first pages, and an owner never reads the name of a standard', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/');

  await page.until(`!!${line('Enable automated backups')} && [...document.querySelectorAll('.section-top .link')].some((item) => /^\\d+ of \\d+ controls working$/.test(item.textContent))`);
  assert.equal(await page.evaluate(menu), 'Home,Assets,People,Risks,Incidents,Policies,Controls,Frameworks');

  await become(page, 'anna', origin);
  await page.until(`document.querySelectorAll('.area-lines .line').length === 5 && /SOC 2 Audit period ends in \\d+ (days|months)/.test(${text('.audits')})`);
  assert.equal(await page.evaluate(menu), 'Home,Approvals,People,Risks,Incidents,Policies,Controls,Frameworks');
  assert.deepEqual((await read(page, '/v1/home')).work.todo.map(({ kind }) => kind).filter((kind) => kind === 'PROPOSAL').length, 4);
  await page.until(`[...document.querySelectorAll('.nav-count')].map((item) => item.textContent).join() === '10,6'`);

  await become(page, 'theo', origin);
  assert.equal(await page.evaluate(menu), 'My work,My systems,Incidents,Policies');

  for (const path of ['/', '/systems', '/systems/shop', '/assets/a-orders', BACKUPS, '/tasks/access-review', '/sessions/quarterly-check', '/handbook/access-control']) {
    await go(page, path);
    await page.until(`!document.querySelector('.skeleton') && ${text('.page')}.length > 60`);
    assert.doesNotMatch(await page.evaluate('document.body.innerText'), /SOC ?2|ISO|CC\d\.\d|\bA\.\d+\.\d/, path);
    assert.equal(await page.evaluate(`document.querySelector('.failure') === null`), true, path);
  }

  await assertClean(page, origin);
});

test('a page that somebody may not see says so, and does not become another page', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/');

  for (const [person, paths] of [
    ['theo', ['/risks', '/risks/stolen-sign-in', '/controls', '/frameworks', '/requirements/soc2/CC6.1', '/people', '/systems/platform', '/new/system']],
    ['sofia', ['/work', '/assets', '/systems/shop']],
    ['anna', ['/new/vendor', '/policies/access-control/edit', '/connect/aws']],
    ['dana', ['/connect/aws']],
    ['anna', ['/new/risk']]
  ])
    for (const path of paths) {
      await become(page, person, origin, path);
      await page.until(title('No access'));
      assert.equal(await page.evaluate('location.pathname'), path);
    }

  await press(page, 'My page');
  await page.until(`location.pathname === '/' && !!document.querySelector('.first-item')`);
});

test('somebody who looks after nothing reads the rules, and is asked only when a version has to be read', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/');

  const asked = await leaveFor(page, 'sofia');

  await page.navigate(`${origin}/handbook/acceptable-use`);
  await page.until(`${text('.handbook')}.includes('Confirmed')`);
  assert.equal(await page.evaluate(`document.querySelector('.sign') === null`), true, 'This one is already confirmed');
  await page.navigate(`${origin}/handbook/access-control`);
  await page.until(`!!document.querySelector('.sign .button')`);
  await press(page, 'I have read this policy');
  await page.until(`document.querySelector('.sign') === null && document.querySelector('.handbook-link[aria-current=page] .square').dataset.color === 'ok'`);
  assert.deepEqual([...new Set(asked().filter((path) => !path.startsWith('/v1/handbook') && !['/v1/me', '/v1/my-work', '/v1/ai-entrance'].includes(path)))], []);
  await assertClean(page, origin);
});

test('a company that a source has found becomes a vendor, or is never asked about again', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/assets?tab=vendors');

  await page.until(`${text('.suggestions')}.includes('Vercel, GitHub App, can change code')`);
  await page.evaluate(`(document.querySelectorAll('.suggestions li')[1].querySelector('button').click(), true)`);
  await page.until(`!${text('.suggestions')}.includes('Linear')`);
  await page.evaluate(`(document.querySelector('.suggestions a').click(), true)`);
  await page.until(`location.pathname === '/new/vendor' && document.querySelector('.form input[type=text]')?.value === 'Vercel'`);
  assert.equal(await page.evaluate(`document.querySelector('.options input[value=yes]').checked`), true);
  await fill(page, { 'Purpose': 'Shows our website' });
  await press(page, 'Save and approve');
  await page.until(`location.pathname === '/vendors/vercel'`);
  await go(page, '/assets?tab=vendors');
  await page.until(`!!${line('Vercel')} && !document.querySelector('.suggestions')`);
  await assertClean(page, origin);
});

test('a table creates nothing before the preview is confirmed, and each problem stands at its row', TIMEOUT, async (t) => {
  const changes = [];
  const { page, origin } = await site(t, '/assets?tab=computers', 'company', DESKTOP, ({ method, url }) => method === 'POST' && changes.push(url));
  const colors = `[...document.querySelectorAll('.preview .square')].map((item) => item.dataset.color).join()`;

  await page.until(`document.querySelectorAll('.line').length === 10`);
  await press(page, 'Import table');
  await page.until(title('Import laptops'));
  await fill(page, { 'Paste rows': ['User\tSerial\tModel', 'Anna Kraus\tZ9\tMacBook Air', 'Theo Brandt\tC02X1\tMacBook Pro', '\tQ7\tThinkPad', 'Sofia Reyes\tZ8\tMacBook Air', 'Somebody\tZ7\tMacBook Air'].join('\n') });
  await page.until(`${colors} === 'ok,bad,ok,ok,bad'`);
  assert.match(await page.evaluate(text('.preview')), /Already exists.*"Somebody" is not in the list of people/);
  assert.deepEqual(changes, []);
  await press(page, 'Import 3');
  await page.until(`location.search === '?tab=computers' && document.querySelectorAll('.line').length === 13`);
  assert.deepEqual(changes, ['/v1/computers', '/v1/computers', '/v1/computers']);

  await go(page, '/new/table?q=vendor');
  await page.until(title('Import vendors'));
  await fill(page, { 'Paste rows': 'Notion; notes; Theo Brandt\nZoom; calls; Office team' });
  await page.until(`${colors} === 'ok,ok'`);
  await press(page, 'Import 2');
  await page.until(`!!${line('Notion')} && ${line('Zoom')}.textContent.includes('not approved')`);

  const owners = await page.evaluate(`Promise.all(['notion', 'zoom'].map((id) => fetch('/v1/vendors/' + id).then((answer) => answer.json()).then(({ state }) => state.owner.personId)))`);

  assert.deepEqual(owners, ['theo', null], 'A team stays a name');
  await assertClean(page, origin);
});

test('a person agrees before they look after a system', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/systems/map');

  await page.until(`!!${fact('Owner')}`);
  // The list of people comes only after somebody has typed the name.
  await page.evaluate(`(() => {
    const send = window.fetch;

    window.fetch = async (...request) => {
      if (String(request[0]).endsWith('/v1/people')) await new Promise((resolve) => setTimeout(resolve, 700));

      return send(...request);
    };

    return true;
  })()`);
  await change(page, 'Owner');
  await fill(page, { 'Owner': 'Theo Brandt' });
  await page.until(`${text('.page .hint')}.includes('Theo Brandt has to accept')`);
  await press(page, 'Save');
  await page.until(`${fact('Owner')}.textContent.includes('Theo Brandt, not accepted yet')`);

  await become(page, 'theo', origin);
  await page.until(`!!${offer('Truck map')}`);
  await page.evaluate(`(${offer('Truck map')}.querySelector('button').click(), true)`);
  await page.until(`!!${line('Truck map')} && !${offer('Truck map')}`);
  await assertClean(page, origin);
});

test('leaving something out counts for one requirement with its own reason', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/requirements/iso27001/A.7.4');

  await page.until(`!!document.querySelector('.after-lines .button')`);
  await press(page, 'Exclude requirement');
  assert.equal(await page.evaluate(`document.querySelector('.box input[type=checkbox]') === null`), true, 'No other requirement is chosen');
  await fill(page, { 'Reason for excluding A.7.4': 'We have no office' });
  await press(page, 'Exclude requirement');
  await page.until(`${text('.page')}.includes('Another change is pending.')`);
  assert.equal(await page.evaluate(`[...document.querySelectorAll('.page button')].some((item) => item.textContent === 'Exclude requirement')`), false, 'A second one would replace the first');
  await confirmAll(page, origin);
  await page.navigate(`${origin}/requirements/iso27001/A.7.4`);
  await page.until(`${text('.box')}.includes('Excluded. We have no office')`);

  const scope = await read(page, '/v1/scopes/iso27001');

  assert.deepEqual(scope.exclusions, [{ requirementId: 'A.7.4', reason: 'We have no office' }]);
  await assertClean(page, origin);
});

test('a link of the company needs a reason, a second person, and stands next to the ready ones', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/requirements/soc2/CC1.2');
  const save = async (name, reason, choice) => {
    await press(page, 'Edit mapping');
    await press(page, '+ Link control');
    await page.until(`!!document.querySelector('.picker input')`);
    await pick(page, 'Add control', name);
    await fill(page, { Reason: reason });

    if (choice) await choose(page, choice);

    await press(page, 'Save');
  };

  await page.until(`${text('.page')}.includes('No controls')`);
  await save('Management review', 'The board takes part', { 'Save as': 'draft' });
  await page.until(`${text('.page')}.includes('Drafts') && ${text('.page')}.includes('Dana Weiss: The board takes part') && ${text('.page')}.includes('No controls')`);
  await assertClean(page, origin);

  await press(page, 'Use');
  await page.until(`document.querySelector('.form textarea')?.value === 'The board takes part'`);
  await press(page, 'Save');
  await page.until(`${text('.waiting-box')}.includes('Changes a required control of this requirement') && ${text('.waiting-box')}.includes('CC1.2: Management review') && ${text('.page')}.includes('No controls')`);
  await confirmAll(page, origin);
  await page.navigate(`${origin}/requirements/soc2/CC1.2`);
  await page.until(`${text('.page')}.includes('Dana Weiss: The board takes part') && !${text('.page')}.includes('Drafts')`);

  await save('Security objectives', 'The board sets them', { 'This control is': 'supporting' });
  await page.until(`/supporting, [^:]+, Dana Weiss: The board sets them/.test(${text('.page')})`);
  await assertClean(page, origin);
});

test('a ready link is turned off with a reason and can be turned on again', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/requirements/iso27001/A.8.5');
  const helping = `[...document.querySelectorAll('.picked li')].find((line) => line.textContent.includes('supporting'))`;

  await page.until(`!!document.querySelector('.page .line')`);
  await press(page, 'Edit mapping');
  const title = await page.evaluate(`${helping}.querySelector('span').firstChild.textContent.trim()`);
  await page.evaluate(`${helping}.querySelector('button').click()`);
  await page.until(`${text('.form')}.includes('Turn off')`);
  await press(page, 'Turn off');
  await page.until(`!!document.querySelector('.form .problem')`);
  await page.evaluate(`document.querySelector('.form textarea').focus()`);
  await fill(page, { [`Turn off ${title}. Why?`]: 'It is not about this' });
  await press(page, 'Turn off');
  await page.until(`${text('.page')}.includes('Turned off') && ${text('.page')}.includes('Dana Weiss: It is not about this')`);
  await assertClean(page, origin);
});

test('a control is linked from its own page', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/controls/operations.backups');

  await page.until(`${text('.page')}.includes('Requirements')`);
  await page.evaluate(`[...document.querySelectorAll('.fact')].find((fact) => fact.textContent.startsWith('Requirements')).querySelector('button').click()`);
  // The form puts the cursor into its first field when it opens.
  await page.until(`document.activeElement === document.querySelector('.fact .form select')`);
  await pick(page, 'Requirement', 'CC1.2');
  await fill(page, { Reason: 'The board asks for it' });
  await choose(page, { 'This control is': 'supporting' });
  await press(page, 'Save');
  await page.until(`${text('.requirement-links')}.includes('CC1.2')`);
  await assertClean(page, origin);
});

test('a category says how much of it has a control, and "no" to a question shows its reason first', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/frameworks/soc2?tab=scope');
  const checks = `[...document.querySelectorAll('.page .check')].map((item) => item.textContent)`;

  await page.until(`${checks}.length === 4 && ${checks}.every((name) => /\\d+ of \\d+ have a control$/.test(name))`);
  assert.deepEqual((await page.evaluate(checks)).map((name) => name.replace(/ \d.*/, '')), ['Availability', 'Confidentiality', 'Processing integrity', 'Privacy']);
  for (const index of [0, 1]) await page.evaluate(`(document.querySelectorAll('.page .check input')[${index}].click(), new Promise((resolve) => setTimeout(() => resolve(true), 50)))`);
  await page.until(`!!document.querySelector('.chosen-bar textarea')`);
  assert.equal((await read(page, '/v1/scopes/soc2')).waiting, null, 'Only the author sees it so far');
  await fill(page, { Reason: 'Customers ask for it' });
  await press(page, 'Send for approval');
  await page.until(`document.querySelectorAll('.waiting-box').length === 1 && !document.querySelector('.chosen-bar')`);
  assert.equal(await page.evaluate(`[...document.querySelectorAll('.page .check input')].every((item) => item.disabled)`), true);

  await go(page, '/frameworks/iso27001?tab=scope');
  await page.until(`document.querySelectorAll('.question').length === 3`);
  assert.equal(await page.evaluate(`document.querySelector('.choice-pair [aria-pressed=true]') === null`), true, 'Nobody has answered yet');
  await page.evaluate(`(document.querySelectorAll('.question')[0].querySelectorAll('.choice-pair button')[1].click(), true)`);
  await page.until(`document.querySelector('.question textarea')?.value.length > 10`);
  assert.deepEqual((await read(page, '/v1/scopes/iso27001')).exclusions, []);
  await page.evaluate(`(document.querySelector('.question .button-main').click(), true)`);
  await page.until(`${text('.question')}.includes('6 requirements excluded')`);
  assert.equal(await page.evaluate(`document.querySelector('.chosen-bar textarea') === null`), true, 'What is left out has its reason already');
  await press(page, 'Send for approval');
  await page.until(`document.querySelectorAll('.waiting-box').length === 1 && !document.querySelector('.chosen-bar')`);

  const { waiting } = await read(page, '/v1/proposals');
  const about = (id) => waiting.filter(({ items }) => items[0].target.id === id).map(({ items }) => items[0].changes.map(({ to }) => to));

  assert.deepEqual([about('soc2'), about('iso27001')], [[['Availability, Confidentiality']], [['A.7.1, A.7.2, A.7.3, A.7.4, A.7.5, A.7.6']]]);
  await assertClean(page, origin);
});

test('a system leaves the scope with a reason, and the page lists only the exceptions', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/frameworks/soc2?tab=scope');

  await page.until(`${text('.page')}.includes('5 of 6 in scope') && !!${line('Website')} && !${line('Shop')}`);
  await press(page, 'Exclude a system');
  await page.until(`!!document.querySelector('.box .picker input')`);
  await pick(page, 'System', 'Truck map');
  await fill(page, { Reason: 'Only for the office' });
  await page.evaluate(`(document.querySelector('.box .button-main').click(), true)`);
  await page.until(`!document.querySelector('.box .picker')`);
  await confirmAll(page, origin);
  await page.navigate(`${origin}/frameworks/soc2?tab=scope`);
  await page.until(`!!${line('Truck map')}`);
  await assertClean(page, origin);
});

test('a framework shows a section only after the company has chosen it', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/frameworks/soc2');
  const all = await read(page, '/v1/requirements/soc2');
  const { sections, revision, exclusions, periodFrom, periodTo, inUse } = await read(page, '/v1/scopes/soc2');
  const chosen = sections.filter((section) => section.chosen).map(({ title }) => title);
  const { id, title: optional } = sections.find((section) => section.title === 'Availability');
  const shown = `document.querySelectorAll('.page .line').length`;
  const count = (titles) => all.filter(({ section }) => titles.includes(section)).length;

  assert.equal(chosen.includes(optional), false);
  await page.until(`${shown} === ${count(chosen)}`);
  assert.doesNotMatch(await page.evaluate(text('.page')), /Availability/);
  assert.equal(await send(page, 'PUT', '/v1/scopes/soc2', { revision, sections: [id], exclusions, periodFrom, periodTo, inUse, reason: 'Customers ask for it' }), 202);
  await confirmAll(page, origin);
  await page.navigate(`${origin}/frameworks/soc2`);
  await page.until(`${shown} === ${count([...chosen, optional])} && ${text('.page')}.includes('Availability')`);
  await assertClean(page, origin);
});

/** The button of a decision opens its form, and the main button of the form saves it. */
const decide = (page, name) => page.evaluate(`([...document.querySelectorAll('.decisions button')].find((item) => item.textContent === ${JSON.stringify(name)}).click(), true)`);
const saveDecision = (page) => page.evaluate(`(document.querySelector('.box form .button-main').click(), true)`);

test('above the limit only the chosen person accepts, and another decision keeps the rating', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/risks/stolen-sign-in');
  const before = (await read(page, '/v1/risks/stolen-sign-in')).state;

  await page.until(`${text('.box')}.includes('Decision byAnna Kraus')`);
  // The lead rates the risk and cannot accept it.
  await decide(page, 'Accept');
  await page.until(`${text('.box')}.includes('Needs the approval of Anna Kraus.')`);
  await saveDecision(page);
  assert.equal((await read(page, '/v1/risks/stolen-sign-in')).state.treatment, 'MITIGATE');

  await become(page, 'anna', origin, '/risks/stolen-sign-in');
  await page.until(`${text('.box')}.includes('Decision byyou')`);
  assert.deepEqual(await page.evaluate(`[...document.querySelectorAll('.decisions button:enabled')].map((item) => item.textContent)`), ['Accept']);
  await decide(page, 'Accept');
  await fill(page, { Reason: 'Everybody gets a key by then' });
  assert.doesNotMatch(await page.evaluate(text('.box')), /You also rated/);
  await saveDecision(page);
  await page.until(`${text('.box')}.includes('Accepted byAnna Kraus')`);

  const after = (await read(page, '/v1/risks/stolen-sign-in')).state;

  assert.deepEqual([after.level, after.residual, after.treatment, after.dueBy, after.protections], [before.level, before.level, 'ACCEPT', null, before.protections]);
  await assertClean(page, origin);
});

test('whoever rated a high risk and decides about it says why there is no second person', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/');
  const alone = 'You also rated this risk. Reason for deciding alone';

  assert.equal(await send(page, 'PUT', '/v1/method', { ...(await methodOf(page)), decider: { personId: 'dana', name: 'Dana Weiss' }, reason: 'Anna is away' }), 202);
  await confirmAll(page, origin);
  await page.navigate(`${origin}/risks/stolen-sign-in`);
  await page.until(`${text('.box')}.includes('Decision byyou')`);
  await decide(page, 'Accept');
  await page.until(`${text('.box')}.includes(${JSON.stringify(alone)})`);
  await fill(page, { Reason: 'Keys come in January' });
  await saveDecision(page);
  await page.until(`${text('.box .problem')} === 'Required'`);
  await fill(page, { [alone]: 'Nobody else is here this week' });
  await saveDecision(page);
  await page.until(`${text('.box')}.includes('Accepted byDana Weiss')`);
  assert.equal((await read(page, '/v1/risks/stolen-sign-in')).state.acceptance.exceptionReason, 'Nobody else is here this week');
  await assertClean(page, origin);
});

test('somebody without a role who decides about risks sees them on their page, and nothing else changes', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/method');

  await page.until(title('Risk method'));
  await press(page, 'Somebody else');
  await page.until(`!!document.querySelector('.picker')`);
  await pick(page, 'Risk decider', 'Sofia');
  await press(page, 'Save');
  await page.until(`[...document.querySelectorAll('.page [aria-pressed=true]')].some((item) => item.textContent === 'Sofia Reyes')`);
  await fill(page, { 'Reason': 'Sofia knows the numbers' });
  await press(page, 'Send for approval');
  await page.until(`${text('.waiting-box')}.includes('Anna Kraus → Sofia Reyes') && ${text('.waiting-box blockquote')} === 'Sofia knows the numbers'`);
  await confirmAll(page, origin);

  await become(page, 'theo', origin);
  await page.until(`document.querySelectorAll('.line').length > 3`);
  assert.doesNotMatch(await page.evaluate(text('.page')), /Decide about a risk/);

  await become(page, 'sofia', origin);
  await page.until(`${text('.first-item')}.includes('Decide about a risk') && ${menu} === 'My work,Approvals,My systems,Incidents,Policies'`);
  assert.doesNotMatch(await page.evaluate(text('.page')), /No open tasks/);
  await press(page, 'Decide');
  await page.until(`${text('.page')}.includes('Decision byyou')`);
  assert.doesNotMatch(await page.evaluate('document.body.innerText'), /SOC ?2|ISO|CC\d\.\d|\bA\.\d+\.\d/);
  assert.deepEqual(await page.evaluate(`[...document.querySelectorAll('.page a:not([href="/"])')].map((item) => item.getAttribute('href')).filter((path) => path.startsWith('/') && !path.startsWith('/auth') && !['/incidents/report', '/ai'].includes(path))`), [], 'No link leads to a page for others');
  await decide(page, 'Accept');
  await fill(page, { Reason: 'Everybody gets a key by then' });
  await saveDecision(page);
  await page.until(`${text('.page')}.includes('Accepted bySofia Reyes')`);
  assert.equal((await read(page, '/v1/my-work')).work.todo.some(({ action }) => action.target.id === 'stolen-sign-in'), false);
  await press(page, 'My work');
  await page.until(`location.pathname === '/' && ${menu} === 'My work,Approvals,My systems,Incidents,Policies'`);
  await assertClean(page, origin);
});

test('a risk that somebody is fixing asks for no decision', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/risks/public-data-store');

  await page.until(`${text('.box')}.includes('Residual riskMedium')`);
  assert.doesNotMatch(await page.evaluate(text('.box')), /Decision by|above the limit/);
  await change(page, 'Residual risk');
  await choose(page, { 'Residual likelihood': 'Likely', 'Residual impact': 'Catastrophic' });
  await page.evaluate(`(document.querySelector('.fact .box .button-main').click(), true)`);
  await page.until(`${text('.box')}.includes('above the limit') && ${text('.box')}.includes('Decision byAnna Kraus')`);
  await assertClean(page, origin);
});

test('an owner hands a system to a colleague, who is asked even without having anything yet', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/');

  await become(page, 'theo', origin, '/systems/site');
  await page.until(title('Website'));
  assert.equal(await page.evaluate(`document.querySelector('.fact button') === null`), true, 'An owner does not change the answers');
  await press(page, 'Transfer ownership');
  await page.until(`!!document.querySelector('.box .picker')`);
  await pick(page, 'New owner', 'Sofia');
  await press(page, 'Transfer');
  await page.until(`location.pathname === '/' && !!document.querySelector('.first-item')`);
  await page.until(`![...document.querySelectorAll('.section')].find((item) => item.textContent.startsWith('Next')).textContent.includes('Website')`);

  await become(page, 'sofia', origin);
  await page.until(`!!${offer('Website')}`);
  await press(page, 'Accept');
  await page.until(`${menu} === 'My work,My systems,Incidents,Policies'`);
  await go(page, '/systems');
  await page.until(`!!${line('Website')}`);
  await assertClean(page, origin);
});

test('a report of a vendor describes the past, and a weak one needs a reason', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/vendors/stripe');
  const month = 30 * 86_400_000;
  const day = (age) => new Date(Date.now() - age).toISOString().slice(0, 10);

  await page.until(`${text('.page')}.includes('no valid security report')`);
  await press(page, 'Record Security report');
  await fill(page, { 'Issued by': 'EY', 'End of the report period': day(-month), 'Or a link': 'Drive' });
  await choose(page, { 'Covers the service': 'Yes', 'Unqualified opinion': 'Yes' });
  await page.until(`${text('.page .problem')} === 'Select today or earlier'`);
  await fill(page, { 'End of the report period': day(15 * month) });
  await page.until(`${text('.box')}.includes('The period ended more than a year ago')`);
  await fill(page, { 'End of the report period': day(month) });
  await choose(page, { 'Unqualified opinion': 'No' });
  await page.until(`${text('.box')}.includes('Why is this enough')`);
  await fill(page, { 'Why is this enough': 'One small exception', 'Complementary user': 'Turn on the second factor' });
  await press(page, 'Save');
  await page.until(`${text('.page')}.includes('not assigned')`);
  await assertClean(page, origin);
});

test('a method becomes the own one with the person who decides', TIMEOUT, async (t) => {
  const changes = [];
  const { page, origin } = await site(t, '/method', 'empty', DESKTOP, ({ method, url }) => method === 'PUT' && changes.push(url));

  await page.until(`${text('.box')}.includes('Risk decider') && document.querySelectorAll('.box .button').length === 1`);
  assert.equal(await page.evaluate(`[...document.querySelectorAll('.page .button')].every((item) => item.disabled || item.closest('.box'))`), true, 'Nothing else can be saved yet');
  await press(page, 'Dana Weiss');
  await page.until(`${text('.page')}.includes('Edit scales')`);
  await press(page, 'Low');
  await press(page, 'Send for approval');
  await page.until(`${text('.chosen-bar .problem')} === 'Required'`);
  assert.deepEqual(changes, [], 'Without a reason nothing is sent');
  assert.equal((await read(page, '/v1/proposals')).waiting.length, 0);
  await fill(page, { 'Reason': 'So we have decided it' });
  await press(page, 'Send for approval');
  await page.until(`!!${card('Changes how risks and findings are rated')} && !document.querySelector('.chosen-bar')`);
  await page.evaluate(`(${card('Changes how risks and findings are rated')}.querySelector('.more').click(), true)`);
  await page.until(`!${card('Changes how risks and findings are rated')}.querySelector('.buttons button').disabled`);
  await pressIn(page, 'Changes how risks and findings are rated', 'Approve my own change');
  await giveReason(page, 'Reason for approving', 'There is only me');
  await page.until(`fetch('/v1/method').then((answer) => answer.json()).then(({ acceptable, decider }) => acceptable === 0 && decider?.personId === 'dana')`);
  await assertClean(page, origin);
});

test('a risk without a key control says at once that its level stays', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/new/risk?q=vendor-breach');
  const promise = `${text('.form')}.includes('No key control, so the risk level stays the same')`;
  const day = new Date(Date.now() + 30 * DAY_MS).toISOString().slice(0, 10);

  await page.until(`${promise} && document.querySelectorAll('.checks input').length > 3`);
  await choose(page, { Likelihood: 'Likely', Impact: 'Catastrophic' });
  await pick(page, 'Add control', 'Encryption at rest');
  await page.until(`!(${promise})`);
  await choose(page, { 'Residual likelihood': 'Unlikely', 'Residual impact': 'Serious' });
  await press(page, 'Save');
  await page.until(`${text('.form .problem')} === 'Required'`);
  await fill(page, { Until: day });
  await press(page, 'Save');
  await page.until(`location.pathname === '/risks/vendor-breach'`);

  const { protections, dueBy } = (await read(page, '/v1/risks/vendor-breach')).state;

  assert.ok(protections.some(({ controlId, key }) => key && controlId === 'data.encryption-at-rest'));
  assert.equal(dueBy, day);
  await assertClean(page, origin);
});

test('all results of a meeting are written on one page and survive an expired session', TIMEOUT, async (t) => {
  const { page } = await site(t, '/sessions/quarterly-check');
  const inputs = `[...document.querySelectorAll('.session-task')].slice(0, 2).flatMap((item) => [...item.querySelectorAll('textarea, input[type=text]')])`;
  const type = (values) =>
    page.evaluate(`(${inputs}.forEach((element, index) => {
      const value = ${JSON.stringify(values)}[index];
      Object.getOwnPropertyDescriptor(element.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype, 'value').set.call(element, value);
      element.dispatchEvent(new Event('input', { bubbles: true }));
    }), true)`);

  await page.until(`document.querySelectorAll('.session-task').length === 5`);
  await press(page, 'Save');
  await page.until(`${text('.page .problem')} === 'Enter at least one result'`);
  await type(['Removed two', 'Drive', 'Nobody left', 'Drive']);
  await page.evaluate(`fetch('/example/lost-session').then(() => true)`);
  await press(page, 'Save 2 results');

  // The page loads again through the sign-in, and the results are still there.
  await page.until(`${text('.form > .hint')} === 'Your unsaved input was restored' && ${inputs}[0].value === 'Removed two'`);
  await press(page, 'Save 2 results');
  await page.until(`${text('.toast')} === '2 results saved'`);

  const done = (await read(page, '/v1/tasks')).filter(({ completion }) => ['Removed two', 'Nobody left'].includes(completion?.result.text));

  assert.equal(done.length, 2);
});

test('when one result of a meeting is refused, the saved ones are not saved again', TIMEOUT, async (t) => {
  const { page } = await site(t, '/sessions/quarterly-check');
  const write = (index, field, value) =>
    page.evaluate(`((element) => {
      Object.getOwnPropertyDescriptor(element.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype, 'value').set.call(element, ${JSON.stringify(value)});
      element.dispatchEvent(new Event('input', { bubbles: true }));
      return true;
    })(document.querySelectorAll('.session-task')[${index}].querySelector('${field}'))`);

  await page.until(`document.querySelectorAll('.session-task').length === 5`);
  for (const index of [0, 1]) {
    await write(index, 'textarea', `Result ${index}`);
    await write(index, 'input[type=text]', 'Drive');
  }

  // Somebody else changes the second task in the meantime.
  const [first, second] = await page.evaluate(`[...document.querySelectorAll('.session-task > h3')].slice(0, 2).map((item) => item.textContent)`);
  const all = await read(page, '/v1/tasks');
  const [done, task] = [first, second].map((name) => all.find(({ title: known }) => name.includes(known)));

  assert.equal(await send(page, 'PUT', `/v1/tasks/${task.id}`, { revision: task.revision, title: task.title, owner: { personId: 'dana', name: 'Dana Weiss' }, intervalMonths: 3, dueBy: task.dueBy, closed: false }), 200);
  await press(page, 'Save 2 results');
  // The page reads the new state of the task, and what is not saved yet is still there.
  await page.until(`${text('.form > .hint')} === 'Your unsaved input was restored' && ${text('.page .button-main')}.startsWith('Save 1 result')`);
  await press(page, 'Save 1 result');
  await page.until(`${text('.toast')} === '1 result saved'`);

  const results = async (id) => (await read(page, `/v1/tasks/${id}`)).completions.filter(({ result }) => result.text.startsWith('Result')).length;

  assert.deepEqual([await results(done.id), await results(task.id)], [1, 1]);
});

test('found sentences count only after a person has confirmed each of them', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/new/policy?q=file');
  const file = join(browser.downloads, 'Our incidents.pdf');

  await writeFile(file, '%PDF-1.4\nAn example\n');
  await page.until(`!!document.querySelector('input[type=file]')`);
  await page.chooseFile('input[type=file]', file);
  await page.until(`document.querySelectorAll('.questions li').length === 6`);
  assert.equal(await page.evaluate(`document.querySelectorAll('.questions .square[data-color=ok]').length`), 0);
  assert.equal(await page.evaluate(`document.querySelectorAll('.questions blockquote').length`), 2);
  await page.evaluate(`([...document.querySelectorAll('.questions .button')].find((item) => item.textContent === 'Confirm').click(), true)`);
  await page.until(`${text('.questions + .hint')}.startsWith('5 open')`);
  await press(page, 'Save');
  await page.until(`location.pathname === '/policies/our-incidents'`);
  assert.equal((await read(page, '/v1/policies/our-incidents')).draft.text.answers.length, 1);
  await assertClean(page, origin);
});

test('a policy goes from questions to a second person, and the approver sees only what is new', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/policies/change-and-development');

  await page.until(`!!document.querySelector('.changes ins') && ${text('.box')}.includes('Waiting for Mira Okafor or Anna Kraus')`);
  await become(page, 'anna', origin, '/policies/change-and-development');
  await page.until(`!!document.querySelector('.changes ins')`);
  assert.equal(await page.evaluate(`document.querySelectorAll('.changes .rule').length`), 1);
  await page.until(`document.querySelector('.box .check input')?.checked === true`);
  await press(page, 'Approve');
  await page.until(`${text('.box')}.startsWith('Approved, not in effect yet') && /takes effect in \\d+ s/.test(${text('.stop-bar')})`);
  assert.equal((await read(page, '/v1/policies/change-and-development')).versions.length, 1, 'Nothing has changed yet');
  await halfAMinute();
  await page.until(`!document.querySelector('.changes') && ${text('.box')}.startsWith('Version 2 takes effect on')`);

  await become(page, 'dana', origin, '/policies/information-security');
  await page.until(`${text('.box')}.includes('Review overdue')`);
  await press(page, 'Still valid');
  await page.until(`${text('.waiting-box')}.includes('Extends the policy without changes')`);
  assert.equal((await read(page, '/v1/policies/information-security')).versions.length, 1, 'Reading it again makes no version');
  await assertClean(page, origin);
});

test('a rule that nobody checks says so, and a reference leads to the rule of the other policy', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/policies/information-security');
  const links = `[...document.querySelectorAll('.rule-text .link')].map((item) => item.textContent + ' ' + item.getAttribute('href'))`;
  const marked = `document.querySelector('[data-marked]')`;

  await page.until(`${text('.page')}.includes('No control linked') && document.querySelectorAll('.rule-text .link').length > 0`);
  assert.deepEqual(await page.evaluate(links), ['IR-5, Incidents /policies/incident-response#IR-5']);
  assert.doesNotMatch(await page.evaluate(text('.page')), /[a-z]#[A-Z]/);
  await go(page, '/policies/access-control#AC-9');
  await page.until(`${title('Access control policy')} && ${marked}?.textContent.startsWith('AC-9')`);
  await page.until(`${marked}.getBoundingClientRect().top > 0 && ${marked}.getBoundingClientRect().bottom < innerHeight`);

  // An employee cannot open a policy that nobody has written.
  await become(page, 'sofia', origin, '/handbook/change-and-development');
  await page.until(`${text('.handbook')}.includes('OP-20, another policy')`);
  assert.doesNotMatch(await page.evaluate(text('.handbook')), /[a-z]#[A-Z]/);
  await assertClean(page, origin);
});

test('Markdown stays text: no HTML, no image, no script link, no request', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/new/policy?q=own');
  const source = '# Rules\n\n<img src="https://evil.example/a.png" onerror="alert(1)">\n\n![logo](https://evil.example/b.png)\n\n[bad](javascript:alert(1)) [good](https://example.com/)';

  await page.until(title('Blank policy'));
  await fill(page, { Name: 'Remote work' });
  await choose(page, { Format: 'Free text' });
  await press(page, 'Start writing');
  await page.until(`!!document.querySelector('.markdown-field')`);
  await page.evaluate(`((field) => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(field, ${JSON.stringify(source)});
    field.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  })(document.querySelector('.markdown-field'))`);
  await page.until(`${text('.save-line [role=status]')} === 'Saved' && !!document.querySelector('.markdown h3')`);
  assert.deepEqual(await page.evaluate(`[...document.querySelectorAll('.markdown :is(img, script, iframe, a)')].map((item) => item.outerHTML)`), ['<a href="https://example.com/" target="_blank" rel="noopener noreferrer nofollow">good</a>']);
  assert.match(await page.evaluate(text('.markdown')), /<img src=/);
  await assertClean(page, origin);
});

test('the first run leads from the invitation to sorted assets', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/', 'empty');

  await page.until(`document.querySelectorAll('.choice').length === ${SETUPS.length}`);
  await press(page, 'GitHub');
  await page.until(`document.querySelectorAll('.step').length === 4`);
  await press(page, 'Download invite.txt');
  await page.until(`!!document.querySelector('.waiting')`);
  await page.until(`${text('.steps')}.includes('Reads GitHub organization tinybarge')`);
  assert.equal((await read(page, '/v1/assets')).assets.length, 0, 'Nothing of it counts yet');
  await press(page, 'Send for approval');
  await page.until(`!!document.querySelector('.waiting-box')`);
  await press(page, 'Approve my own change');
  await giveReason(page, 'Reason for approving', 'There is only me');
  await page.until(`document.querySelectorAll('.step .line').length > 3`);
  await press(page, 'Assign to systems');
  await page.until(`location.search === '?tab=unsorted' && document.querySelectorAll('.line').length > 3`);
  await assertClean(page, origin);
});

const PATHS = [
  '/', '/work', '/assets', '/assets?tab=unsorted', '/assets?tab=data', '/assets?tab=vendors', '/assets?tab=computers', '/assets/a-edge', '/assets/a-export', '/assets/a-shop-old', '/systems', '/systems/shop', '/systems/shop/add',
  '/systems/office-backup', '/vendors/aws', '/vendors/payroll', '/risks', '/risks/stolen-sign-in', '/risks/cloud-region-outage', '/method', '/policies', '/policies/access-control', '/policies/change-and-development',
  '/policies/access-control/edit', '/policies/incident-response/check', '/controls', '/controls?tab=tasks', '/controls?status=BROKEN&q=a', '/frameworks', '/frameworks/iso27001', '/frameworks/soc2?tab=package', '/data/customer-data', '/people?tab=responsibilities', '/requirements/soc2/CC6.1', '/requirements/soc2/CC1.2',
  '/controls/access.mfa', '/controls/task.capacity-check', '/controls/policy.cryptography', '/controls/data.no-public-exposure', '/frameworks/iso27001?tab=scope', '/frameworks/iso27001?tab=applicability', '/controls/access.leavers', '/controls/governance.vendor-register', '/people', '/people?tab=left', '/people?tab=accounts', '/people?tab=owners', '/policies?tab=blanks', '/controls?tab=due', '/people?tab=access', '/people/theo', '/people/hana', '/people/elena-maps', '/people/person-17', '/approvals', '/people/jonas', '/sources', BACKUPS, '/systems/map', '/findings/a-account.aws.access-key-age', '/sessions/engineering-drill', '/tasks/access-review', '/tasks/restore-test', '/handbook/access-control', '/new/system', '/new/vendor', '/new/risk',
  '/new/risk?q=vendor-breach', '/new/policy', '/new/policy?q=data-protection', '/new/policy?q=own', '/new/risk?q=own', '/new/policy?q=file', '/new/task?q=capacity-check', '/new/table?q=computer', '/new/table?q=vendor'
];
const PEEKS = ['asset:a-edge', 'asset:a-export', 'vendor:aws', 'risk:stolen-sign-in', 'control:access.mfa', 'policy:change-and-development', 'task:access-review', 'system:shop', 'person:priya', 'data:customer-data', 'control:task.capacity-check'];

const PATHS_OF = {
  anna: ['/', '/approvals', '/policies/change-and-development', '/risks/stolen-sign-in'],
  oskar: ['/', '/people', '/people/jonas', '/people?tab=accounts', '/people?tab=access', '/tasks/independent-check', '/approvals'],
  kaan: ['/', '/connect', '/connect/aws', '/connect/linux', '/connect/directory', '/connect/google', '/connect/keycloak', '/connect/app.crm'],
  mira: ['/', '/approvals', '/sources'],
  theo: ['/', '/approvals', '/systems/shop'],
  lena: ['/']
};
const PROBLEMS = `[
  ...[document.documentElement, ...document.querySelectorAll('.page, .peek-body')].filter((item) => item.scrollWidth > item.clientWidth + 1).map((item) => 'wider than the screen: ' + item.className),
  ...(document.documentElement.scrollHeight > innerHeight + 1 && innerWidth > 720 ? ['the window itself scrolls'] : []),
  ...[...document.querySelectorAll('.failure')].map((item) => item.textContent),
  ...(/undefined|\\[object|NaN|Invalid/.exec(document.body.innerText) ?? [])
]`;

test('every page and every short look fits on every screen', { timeout: 300_000 }, async (t) => {
  for (const size of [DESKTOP, NARROW, PHONE]) {
    const { page, origin } = await site(t, '/', 'company', size);
    const paths = size === DESKTOP ? [...PATHS, ...PEEKS.map((name) => `/assets?peek=${name}`)] : PATHS;

    for (const path of paths) {
      await go(page, path);
      await page.until(`!document.querySelector('.skeleton') && !!document.querySelector('.page h1') && ${text('.page')}.length > 20 && (!location.search.includes('peek') || ${text('.peek-body')}.length > 30)`);
      assert.deepEqual(await page.evaluate(PROBLEMS), [], `${path} at ${size.width}`);
    }

    // The same for the people who see something else.
    for (const [person, own] of Object.entries(PATHS_OF)) {
      await become(page, person, origin);

      for (const path of own) {
        await go(page, path);
        await page.until(`!document.querySelector('.skeleton') && !!document.querySelector('.page h1') && ${text('.page')}.length > 20`);
        assert.deepEqual(await page.evaluate(PROBLEMS), [], `${path} for ${person} at ${size.width}`);
      }
    }

    await assertClean(page, origin);
  }
});
