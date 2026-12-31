import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { COMMAND, startBrowser } from './support/browser.mjs';
import { assertClean, become, card, change, choose, confirmAll, DESKTOP, fact, fill, go, line, offer, openLine, peek, pick, press, pressIn, read, send, siteWith, text, title, write } from './support/page-checks.mjs';

const TIMEOUT = { timeout: 120_000 };
const PHONE = { width: 390, height: 844 };
const [ENTER, ESCAPE, DOWN, UP, BACKSPACE, SHIFT, ALT] = ['\uE007', '\uE00C', '\uE015', '\uE013', '\uE003', '\uE008', '\uE00A'];
const DAY_MS = 86_400_000;
const dayIn = (days) => new Date(Date.now() + days * DAY_MS).toISOString().slice(0, 10);

let browser;
let site;

before(async () => {
  browser = await startBrowser();
  site = siteWith(browser);
});
after(() => browser?.close());

const titles = `[...document.querySelectorAll('.page .line-title')].map((item) => item.textContent.trim())`;
const step = text('.next-step');
/** A filter with a short list of answers. */
const filter = async (page, name, answer) => {
  await page.evaluate(`([...document.querySelectorAll('.filter-button')].find((item) => item.textContent.startsWith(${JSON.stringify(name)})).click(), true)`);
  await page.until(`!!document.querySelector('.menu')`);
  await page.evaluate(`([...document.querySelectorAll('.menu-items button')].find((item) => item.textContent === ${JSON.stringify(answer)}).click(), true)`);
};

test('controls are found by their state, evidence, framework and owner, and the address keeps it', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/controls');
  const all = (await read(page, '/v1/controls')).length;
  const broken = (await read(page, '/v1/controls')).filter(({ status }) => status === 'BROKEN').length;

  await page.until(`${titles}.length === ${all}`);
  await page.evaluate(`(document.querySelector('.counts button').click(), true)`);
  await page.until(`${titles}.length === ${broken} && location.search === '?status=BROKEN'`);
  await filter(page, 'Owner', 'Mira Okafor');
  await page.until(`${titles}.length < ${broken} && ${titles}.includes('Multi-factor authentication')`);
  await page.navigate(`${origin}/controls?owner=none&q=vendor`);
  await page.until(`${titles}.length > 0 && ${titles}.every((name) => name.startsWith('Vendor')) && ${text('.folding-top')}.includes('No owner')`);

  // Without a mouse: open, go down, choose, and the button has the cursor again.
  await page.evaluate(`([...document.querySelectorAll('.filter-button')].find((item) => item.textContent === 'Evidence').focus(), true)`);
  await page.press(ENTER);
  await page.until(`!!document.querySelector('.menu')`);
  await page.press(DOWN, ENTER);
  await page.until(`!document.querySelector('.menu') && document.activeElement.textContent.startsWith('Evidence: ')`);
  await page.press(ENTER);
  await page.until(`!!document.querySelector('.menu')`);
  await page.press(ESCAPE);
  await page.until(`!document.querySelector('.menu')`);
  await assertClean(page, origin);
});

test('a control that nobody has scheduled is scheduled and done on its own page', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/controls/task.capacity-check');

  await page.until(`${step}.includes('Not scheduled') && !!document.querySelector('.next-step form')`);
  await page.evaluate(`(document.querySelector('.next-step .button-main').click(), true)`);
  await page.until(`${step}.includes('Dana Weiss') && !!document.querySelector('.next-step textarea')`);
  assert.match(await page.evaluate(step), /Due .*yearly|Due .*quarterly|Due .*monthly|Due .*every/);
  assert.equal(await page.evaluate(`!!document.querySelector('.next-step .step-list')`), true, 'What to do stands above the result');
  await page.evaluate(`(document.querySelector('.next-step form .button-main').click(), true)`);
  await page.until(`${text('.next-step .problem')} === 'Required'`);
  await fill(page, { Result: 'Enough for a year', 'Or a link': 'Drive' });
  await page.evaluate(`(document.querySelector('.next-step form .button-main').click(), true)`);
  await page.until(`!document.querySelector('.next-step textarea') && ${line('Capacity')} === undefined`);
  assert.equal((await read(page, '/v1/controls/task.capacity-check')).summary.status, 'PROVEN');
  await assertClean(page, origin);
});

test('every kind of control says what closes it, also in the short look', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/controls');
  const has = async (id, pattern, link) => {
    await go(page, `/controls/${id}`);
    await page.until(`${pattern}.test(${step})`);

    if (link) await page.until(`[...document.querySelectorAll('.next-step a')].some((item) => item.getAttribute('href').startsWith(${JSON.stringify(link)}))`);
  };

  await has('access.mfa', /1 of 2 failing.*IAM/, '/findings/');
  await has('governance.asset-inventory', /2 to fix.*Assign a system/, '/assets/');
  await has('policy.cryptography', /Policy missing/, '/new/policy?q=data-protection');
  await has('policy.information-security', /Review overdue/, '/policies/information-security');
  await has('task.access-review', /Due .*Theo Brandt/, '/tasks/access-review');

  await go(page, '/controls');
  await page.until(`!!${line('Multi-factor authentication')}`);
  await openLine(page, 'Multi-factor authentication');
  await page.until(`${peek('Multi-factor authentication')} && ${text('.peek .next-step')}.includes('1 of 2 failing')`);
  await assertClean(page, origin);
});

test('ways around a control stay behind one line and wait for a second person', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/controls/operations.time-sync');
  const other = `[...document.querySelectorAll('.page details')].at(-1)`;

  await page.until(`${other}?.querySelector('summary').textContent === 'Other options' && !${other}.open`);
  await page.evaluate(`(${other}.open = true, [...${other}.querySelectorAll('button')].find((item) => item.textContent === 'Not applicable').click(), true)`);
  await fill(page, { Reason: 'No servers' });
  await page.evaluate(`(${other}.querySelector('.button-main').click(), true)`);
  await page.until(`${text('.waiting-box')}.includes('No servers')`);
  await assertClean(page, origin);
});

test('frameworks stand in one list, one person starts with another one, and two stop it', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/frameworks', 'large');

  await page.until(`document.querySelectorAll('.frameworks .line').length === 11 && document.querySelectorAll('.available > li').length === 4`);
  await page.evaluate(`([...document.querySelectorAll('.available > li')].find((item) => item.textContent.startsWith('CSA STAR')).querySelector('button').click(), true)`);
  await page.until(`location.pathname === '/frameworks/csa-star' && document.querySelectorAll('.folding').length === 3`);
  assert.equal(await page.evaluate(`document.querySelectorAll('.page .line').length`), 0, 'A long framework starts closed');
  assert.deepEqual(await page.evaluate(`[...document.querySelectorAll('.tabs button')].map((item) => item.textContent)`), ['Requirements', 'Scope', 'Audit package'], 'It has no statement');
  await go(page, '/frameworks/csa-star?q=example+requirement+7+');
  await page.until(`document.querySelectorAll('.page .line').length > 0 && document.querySelectorAll('.page .line').length < 20`);

  await go(page, '/frameworks/csa-star?tab=scope');
  await page.until(`[...document.querySelectorAll('summary')].some((item) => item.textContent === 'Stop using this framework')`);
  await page.evaluate(`([...document.querySelectorAll('details')].at(-1).open = true, true)`);
  await fill(page, { Reason: 'No customer asks' });
  await page.evaluate(`([...document.querySelectorAll('details')].at(-1).querySelector('.button-main').click(), true)`);
  await page.until(`${text('.waiting-box')}.includes('no longer checked')`);
  assert.equal((await read(page, '/v1/scopes/csa-star')).inUse, true, 'Until the answer it counts');
  await assertClean(page, origin);
});

test('a risk goes to a vendor or a name, is avoided, and each decision asks only for its own things', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/risks/stolen-sign-in');
  const decide = (name) => page.evaluate(`([...document.querySelectorAll('.decisions button')].find((item) => item.textContent === ${JSON.stringify(name)}).click(), true)`);
  const labels = `[...document.querySelectorAll('.page .box .field > label')].map((item) => item.textContent).join()`;
  const save = () => page.evaluate(`(document.querySelector('.page .box form .button-main').click(), true)`);
  const state = async () => (await read(page, '/v1/risks/stolen-sign-in')).state;

  await page.until(`document.querySelectorAll('.decisions button').length === 4`);
  await decide('Avoid');
  await page.until(`${labels} === 'What we stop or do not start,From'`);
  await save();
  await page.until(`document.querySelectorAll('.page .box .problem').length === 1`);
  await decide('Transfer');
  await page.until(`${labels} === 'Transfer to,Contract or policy number,Reason'`);
  await pick(page, 'Transfer to', 'Stripe');
  await fill(page, { 'Contract or policy': 'CY-7' });
  await choose(page, { 'Residual likelihood': 'Unlikely', 'Residual impact': 'Serious' });
  await fill(page, { Reason: 'They carry the loss' });
  await save();
  await page.until(`${text('.waiting-box')}.includes('More time for a risk above the limit')`);
  await confirmAll(page, origin);
  await page.navigate(`${origin}/risks/stolen-sign-in`);
  await page.until(`document.querySelector('.page .box a[href="/vendors/stripe"]')?.textContent === 'Stripe'`);

  const { transfer, dueBy, treatment } = await state();

  assert.deepEqual([treatment, transfer, dueBy], ['TRANSFER', { name: 'Stripe', vendorId: 'stripe', reference: 'CY-7' }, null]);
  await assertClean(page, origin);
});

test('when all key controls work the plan is done with one click, and the level stays', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/risks/lost-database');
  const done = `[...document.querySelectorAll('.page .button')].find((item) => item.textContent === 'Plan done')`;
  const before = await read(page, '/v1/risks/lost-database');

  await page.until(`document.querySelectorAll('.decisions button').length === 4`);
  assert.equal(await page.evaluate(`${done} !== undefined`), before.summary.position.proven);
  await go(page, '/risks/public-data-store');
  await page.until(`${title('Customer data is open to the internet by mistake')} && !!document.querySelector('.decisions')`);
  assert.equal(await page.evaluate(`${done} === undefined && ${text('.page .box')}.includes('overdue')`), true, 'Not everything works yet');
  await page.evaluate(`([...document.querySelectorAll('.decisions button')].find((item) => item.textContent === 'Avoid').click(), true)`);
  await fill(page, { 'What we stop': 'No public buckets any more', From: dayIn(10) });
  await page.evaluate(`(document.querySelector('.page .box form .button-main').click(), true)`);
  await page.until(`!!${done} || !!document.querySelector('.page .box textarea[aria-invalid]')`);

  if (await page.evaluate(`!${done}`)) {
    await fill(page, { Reason: 'We move to signed links' });
    await page.evaluate(`(document.querySelector('.page .box form .button-main').click(), true)`);
    await page.until(`!!document.querySelector('.waiting-box')`);
    await confirmAll(page, origin);
    await page.navigate(`${origin}/risks/public-data-store`);
    await page.until(`!!${done}`);
  }

  await page.evaluate(`(${done}.click(), true)`);
  await page.until(`document.activeElement.tagName === 'TEXTAREA'`);
  await fill(page, { Reason: 'The last bucket is gone' });
  await page.evaluate(`(${done}.click(), true)`);
  await page.until(`${text('.waiting-box')}.includes('Ends the plan')`);
  await assertClean(page, origin);
});

test('three hundred risks are found through the matrix, the filters and the groups', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/risks', 'large');
  const sum = `[...document.querySelectorAll('.count-matrix button')].reduce((all, item) => all + Number(item.textContent), 0)`;

  await page.until(`${sum} === 300 && document.querySelectorAll('.page .line').length > 10`);
  assert.ok((await page.evaluate(`document.querySelectorAll('.page .line').length`)) < 60, 'A long group starts short');

  const count = await page.evaluate(`Number(document.querySelector('.count-matrix button').textContent)`);

  await page.evaluate(`(document.querySelector('.count-matrix button').click(), true)`);
  await page.until(`${text('.list-top p')} === '${count} of 300' && location.search === '?cell=2-0'`);
  await go(page, '/risks?treatment=TRANSFER&group=system');
  await page.until(`document.querySelectorAll('.folding').length > 20 && !document.querySelector('.page .line') && ${sum} < 300`);
  await page.evaluate(`(document.querySelector('.folding-top').click(), true)`);
  await page.until(`[...document.querySelectorAll('.risk-treatment')].every((item) => item.textContent === 'Transfer') && !!document.querySelector('.page .line')`);
  await assertClean(page, origin);
});

test('on a phone the filters of a long list leave most of the screen to the list', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/risks', 'large', PHONE);
  const top = `document.querySelector('.page .line').getBoundingClientRect().top / innerHeight`;

  await page.until(`!!document.querySelector('.page .line')`);
  assert.ok((await page.evaluate(top)) < 0.4);
  await press(page, 'Matrix');
  await page.until(`document.querySelector('.count-matrix').offsetParent !== null`);
  await go(page, '/controls');
  await page.until(`${title('Controls')} && !!document.querySelector('.page .line')`);
  assert.ok((await page.evaluate(top)) < 0.45);
  await assertClean(page, origin);
});

test('a small company sees neither a matrix nor empty filters', TIMEOUT, async (t) => {
  const { page } = await site(t, '/risks');

  await page.until(`document.querySelectorAll('.page .line').length === 5`);
  assert.equal(await page.evaluate(`document.querySelector('.count-matrix, .filter-bar, .folding') === null`), true);

  for (const [path, count] of [['/assets?tab=vendors', 5], ['/assets?tab=data', 7], ['/assets?tab=computers', 6], ['/policies', 10]]) {
    await go(page, path);
    await page.until(`document.querySelectorAll('.page .lines .line').length >= ${count}`);
    assert.equal(await page.evaluate(`document.querySelector('.filter-bar .search, .filter-menu') === null`), true, path);
  }
});

test('a class gets another name everywhere at once, and nothing else has to change', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/assets?tab=data');
  const before = (await read(page, '/v1/data')).map(({ id, revision, dataClass }) => [id, revision, dataClass]);

  await page.until(`document.querySelectorAll('.data-lines .line').length === 7`);
  await press(page, 'Edit classes');
  await page.until(`document.querySelectorAll('.class-row').length === 4`);
  await page.evaluate(`((field) => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(field, 'Top secret');
    field.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  })(document.querySelectorAll('.class-row input')[3])`);
  await fill(page, { Reason: 'Everybody says it like this' });
  await press(page, 'Save');
  await page.until(`${text('.waiting-box')}.includes('Top secret')`);
  await confirmAll(page, origin);
  await page.navigate(`${origin}/systems/shop`);
  await page.until(`${fact('Data')}.textContent.includes('Customer data Top secret')`);
  await go(page, '/data/customer-data');
  await page.until(`${fact('Class')}.textContent.includes('Top secret')`);
  assert.deepEqual((await read(page, '/v1/data')).map(({ id, revision, dataClass }) => [id, revision, dataClass]), before);
  await assertClean(page, origin);
});

test('a class in use is removed only together with a new place for its data, and the page says what gets weaker', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/assets?tab=data');
  const remove = (name) => page.evaluate(`(document.querySelector('.class-row [aria-label="Remove ${name}"]').click(), true)`);

  await page.until(`document.querySelectorAll('.data-lines .line').length === 7`);
  await press(page, 'Edit classes');
  await page.until(`document.querySelectorAll('.class-row').length === 4`);
  await remove('Restricted');
  await page.until(`${text('.move-kinds')}.startsWith('Move 4 kinds of data to')`);
  assert.equal(await page.evaluate(`document.querySelectorAll('.class-row').length`), 4, 'It is still there');
  await page.evaluate(`([...document.querySelectorAll('.move-kinds button')].find((item) => item.textContent === 'Confidential').click(), true)`);
  await page.until(`document.querySelectorAll('.class-row').length === 3 && /Restricted: affects \\d+ systems?, \\d+ vendors?/.test(${text('.class-list')})`);
  await fill(page, { Reason: 'Three are enough' });
  await press(page, 'Save');
  await page.until(`!!document.querySelector('.waiting-box')`);
  await confirmAll(page, origin);
  assert.equal((await read(page, '/v1/data')).find(({ id }) => id === 'customer-data').className, 'Confidential');
  await assertClean(page, origin);
});

test('a kind of data is added alone, and one in use leaves only with another one in its place', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/assets?tab=data');

  await page.until(`document.querySelectorAll('.data-lines .line').length === 7`);
  await press(page, '+ Data');
  await page.until(`!!document.querySelector('.box form')`);
  await fill(page, { Name: 'Health data', Description: 'Notes of the company doctor' });
  await press(page, 'Save');
  await page.until(`document.querySelectorAll('.data-lines .line').length === 8 && !document.querySelector('.box form')`);

  await page.evaluate(`(${line('Source code')}.querySelector('.above').click(), true)`);
  await page.until(`!!document.querySelector('.data-lines form')`);
  await choose(page, { Class: 'Public' });
  await page.until(`${text('.data-lines form')}.includes('Affects Shop')`);
  await choose(page, { Class: 'Confidential' });
  await page.until(`!${text('.data-lines form')}.includes('Affects')`);
  await press(page, 'Remove data');
  await page.until(`!!document.querySelector('.data-lines select')`);
  await page.evaluate(`((select) => { select.value = 'internal-documents'; select.dispatchEvent(new Event('change', { bubbles: true })); return true; })(document.querySelector('.data-lines select'))`);
  await fill(page, { Reason: 'It is all in one place' });
  await press(page, 'Remove data');
  await page.until(`${line('Source code')}.textContent.includes('pending')`);
  await confirmAll(page, origin);
  assert.ok((await read(page, '/v1/systems/shop')).state.data.includes('internal-documents'));
  assert.equal((await read(page, '/v1/data')).some(({ id }) => id === 'source-code'), false);

  // Nothing has it, so nobody is asked.
  await go(page, '/data/health-data');
  await page.until(`${title('Health data')} && [...document.querySelectorAll('.page summary')].some((item) => item.textContent === 'Remove data')`);
  await page.evaluate(`([...document.querySelectorAll('.page details')].at(-1).open = true, [...document.querySelectorAll('.page details')].at(-1).querySelector('.button-main').click(), true)`);
  await page.until(`location.pathname === '/assets' && location.search === '?tab=data' && !${line('Health data')}`);
  await go(page, '/data/health-data');
  await page.until(`${text('.page .box')} === 'Removed'`);
  await assertClean(page, origin);
});

test('everything without an owner is found at one place, and an owner is set there where it belongs', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/people?tab=responsibilities');

  await page.until(`document.querySelectorAll('.page .line').length === 50`);
  assert.equal(await page.evaluate(`document.querySelector('.page .line .line-end').textContent.startsWith('No owner')`), true, 'What nobody answers for comes first');
  await filter(page, 'Kind', 'Data');
  await page.until(`document.querySelectorAll('.page .line').length === 7`);
  await page.evaluate(`([...document.querySelectorAll('.filter-button')].find((item) => item.textContent === 'No owner 1').click(), true)`);
  await page.until(`document.querySelectorAll('.page .line').length === 1 && location.search.includes('state=none')`);
  await openLine(page, 'Payment data');
  await page.until(title('Payment data'));
  await change(page, 'Owner');
  await page.until(`!!document.querySelector('.fact .picker input')`);
  await pick(page, 'Owner', 'Theo');
  await press(page, 'Save');
  await page.until(`${fact('Owner')}.textContent.includes('Theo Brandt, not accepted yet')`);

  await become(page, 'theo', origin);
  await page.until(`!!${offer('Payment data')}`);
  await page.evaluate(`(${offer('Payment data')}.querySelector('button').click(), true)`);
  await page.until(`!${offer('Payment data')}`);

  await become(page, 'dana', origin, '/people/theo');
  await page.until(`${line('Payment data')}?.textContent.includes('Owner')`);
  await go(page, '/people/mira');
  await page.until(`${line('Shop')}?.textContent.includes('Operated by')`);
  await assertClean(page, origin);
});

test('systems of a small company open to their assets, and a large one is searched on the server', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/assets', 'large');

  await page.until(`document.querySelectorAll('.system-row').length === 50 && document.querySelectorAll('.page .line').length === 0`);
  await page.evaluate(`(document.querySelector('.unfold').click(), true)`);
  await page.until(`document.querySelectorAll('.system-row .line').length === 8`);
  await page.evaluate(`(document.querySelector('.system-row .more').click(), true)`);
  await page.until(`document.querySelectorAll('.system-row .line').length > 40`);
  await go(page, '/assets?q=billing-api-db');
  await page.until(`document.querySelectorAll('.page .section .line').length > 0 && ${text('.page .section')}.includes('billing-api')`);
  await go(page, '/assets?state=failing&importance=CRITICAL');
  await page.until(`document.querySelectorAll('.system-row').length > 0 && [...document.querySelectorAll('.system-row')].every((item) => item.textContent.includes('failing'))`);
  await assertClean(page, origin);
});

test('an earlier decision about the importance ends when the data asks for more', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/systems/site');
  const importance = `${fact('Importance')}.textContent`;

  await page.until(`!!${fact('Importance')}`);
  await change(page, 'Importance');
  await choose(page, { Importance: 'Basic' });
  await fill(page, { 'Reason for a lower': 'Only pictures' });
  await press(page, 'Save');
  await page.until(`!!document.querySelector('.waiting-box')`);
  await confirmAll(page, origin);
  await page.navigate(`${origin}/systems/site`);
  await page.until(`!!${fact('Importance')} && ${importance}.includes('Set by Dana Weiss')`);
  await change(page, 'Data');
  await page.until(`document.querySelectorAll('.fact .checks label').length > 5`);
  await page.evaluate(`([...document.querySelectorAll('.fact .checks label')].find((item) => item.textContent.startsWith('Customer data')).click(), true)`);
  await press(page, 'Save');
  await page.until(`${importance}.includes('Critical, holds Customer data') && ${importance}.includes('Earlier decision no longer applies: Basic. Only pictures')`);
  assert.equal(await page.evaluate(`[...${fact('Importance')}.querySelectorAll('button')].some((item) => item.textContent === 'Undo')`), false);
  await assertClean(page, origin);
});

test('a laptop goes to the next person only after it has come back and is wiped', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/people/jonas');
  const next = (name) => page.evaluate(`([...document.querySelectorAll('.page .computers .button.small')].find((item) => item.textContent.startsWith(${JSON.stringify(name)})).click(), true)`);
  const save = () => page.evaluate(`(document.querySelector('.computers .box .button-main').click(), true)`);

  await page.until(`${text('.computers')}.includes('has left, not returned') && document.querySelectorAll('.computers .button.small').length === 2`);
  await next('Returned');
  await save();
  await page.until(`document.querySelectorAll('.computers .button.small').length === 1 && !${text('.computers')}.includes('C01K9')`);
  // Nobody has recorded this one. Fleet knows its model and its serial number.
  await next('Returned');
  assert.equal(await page.evaluate(`document.querySelectorAll('.computers .box input').length`), 1);
  await save();
  await page.until(`!document.querySelector('.computers')`);

  await go(page, '/assets?tab=computers');
  await page.until(`${line('C01K9')}?.textContent.includes('not wiped') && ${line('C02Q8')}.textContent.includes('not wiped')`);
  await page.evaluate(`([...${line('C01K9')}.querySelectorAll('button')].at(-1).click(), true)`);
  await save();
  await page.until(`${line('C01K9')}.textContent.includes('Available, wiped')`);
  await page.evaluate(`([...${line('C01K9')}.querySelectorAll('button')].at(-1).click(), true)`);
  await page.until(`!!document.querySelector('.computers .picker input')`);
  await write(page, 'Assigned to', 'Somebody');
  await save();
  await page.until(`${text('.computers .box .problem')} === 'Select a person from the list'`);
  await pick(page, 'Assigned to', 'Emma');
  await save();
  await page.until(`${line('C01K9')}.textContent.includes('Emma Fischer')`);
  await assertClean(page, origin);
});

test('a laptop from the tool shows what to repair, and one without a person gets one', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/assets?tab=computers');

  await page.until(`${line('PF7T')}?.textContent.includes('disk not encrypted')`);
  assert.equal(await page.evaluate(`[...${line('PF7T')}.querySelectorAll('a')].find((item) => item.textContent === 'disk not encrypted').pathname`), '/controls/devices.disk-encryption');
  assert.equal(await page.evaluate(`${line('C02M4')}.querySelector('button') === null`), true, 'nobody has to record a laptop that is fine');
  await page.evaluate(`(${line('DL44')}.querySelector('button').click(), true)`);
  await page.until(`!!document.querySelector('.computers .picker input')`);
  await pick(page, 'Assigned to', 'Emma');
  await page.evaluate(`(document.querySelector('.computers .box .button-main').click(), true)`);
  await page.until(`${line('DL44')}.textContent.includes('Emma Fischer since')`);
  await assertClean(page, origin);
});

const place = `document.activeElement.dataset?.place`;
const saved = `${text('.save-line [role=status]')} === 'Saved'`;

test('a policy is rewritten with the keyboard alone, saves itself, and every step goes back', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/policies/access-control/edit#AC-4');

  await page.until(`${place} === 'rule/AC-4'`);
  await page.type(' No exceptions.');
  await page.press(ENTER);
  await page.until(`${place} === 'rule/AC-19'`);
  await page.type('Guests leave after a year.');
  await page.chord(ALT, UP);
  await page.until(`${place} === 'rule/AC-19' && document.activeElement.closest('.rule-editor').nextElementSibling.textContent.startsWith('AC-4')`);
  await page.press(ENTER);
  await page.until(`${place} === 'rule/AC-20'`);
  await page.press(BACKSPACE);
  await page.until(`${place} === 'rule/AC-19' && !${text('.page')}.includes('AC-20')`);
  await page.press(ENTER);
  await page.until(`${place} === 'rule/AC-21'`);
  await page.press(BACKSPACE);
  await page.until(saved);

  const rules = async () => (await read(page, '/v1/policies/access-control')).draft.text.body.sections[0].statements.map(({ id }) => id).slice(0, 6);

  assert.deepEqual(await rules(), ['AC-1', 'AC-2', 'AC-3', 'AC-19', 'AC-4', 'AC-5']);
  assert.equal((await read(page, '/v1/policies/access-control')).versions.length, 2, 'What is in effect stays');

  for (let index = 0; index < 5; index++) await page.chord(COMMAND, 'z');
  await page.until(`document.querySelector('[data-place="rule/AC-19"]')?.closest('.rule-editor').previousElementSibling.textContent.startsWith('AC-4')`);
  await page.chord(COMMAND, SHIFT, 'z');
  await page.until(`document.querySelector('[data-place="rule/AC-19"]').closest('.rule-editor').nextElementSibling.textContent.startsWith('AC-4')`);
  await page.until(saved);
  assert.deepEqual((await rules())[3], 'AC-19');

  await page.chord(COMMAND, ENTER);
  await page.until(`document.activeElement.closest('.review-step') !== null && document.querySelectorAll('.changes .rule').length === 2`);
  await page.type('Rules for guests');
  await page.until(saved);
  await press(page, 'Send for approval');
  await page.until(`location.pathname === '/policies/access-control' && ${text('.page')}.includes('Pending approval')`);
  assert.equal((await read(page, '/v1/policies/access-control')).draft.changeSummary, 'Rules for guests');
  await assertClean(page, origin);
});

test('a template is read first, and one answer fills every place with its name', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/new/policy?q=data-protection');
  const empty = text('.empty-places > button');

  await page.until(`${text('.page')}.includes('Tinybarge') && ${text('.page')}.includes('[[')`);
  await press(page, 'Use this policy');
  await page.until(`location.pathname.endsWith('/edit') && ${empty} === '6 blanks'`);
  await page.evaluate(`(document.querySelector('.empty-places > button').click(), true)`);
  await page.until(`document.activeElement.value?.slice(document.activeElement.selectionStart, document.activeElement.selectionEnd).startsWith('[[')`);
  await page.evaluate(`((form) => {
    const field = form.querySelector('input');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(field, 'operations manager');
    field.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  })([...document.querySelectorAll('.empty-places form')].find((item) => item.textContent.includes('×2')))`);
  await press(page, 'Fill in');
  await page.until(`${empty} === '4 blanks'`);
  await press(page, 'Review and send');
  await page.until(`!!document.querySelector('.review-step')`);
  assert.equal(await page.evaluate(`document.querySelector('.review-step .button-main').disabled`), true, 'Nobody approves a text with empty places');
  await assertClean(page, origin);
});

test('a rule gets its control from a list, and the cursor comes back to the sentence', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/policies/access-control/edit#AC-1');
  const row = `document.querySelector('[data-place="rule/AC-1"]').closest('.rule-editor')`;

  await page.until(`${place} === 'rule/AC-1' && ${row}.textContent.includes('No control linked')`);
  await page.evaluate(`([...${row}.querySelectorAll('button')].find((item) => item.textContent.startsWith('+ Control')).click(), true)`);
  await page.until(`document.activeElement.getAttribute('role') === 'combobox'`);
  await page.type('account own');
  await page.press(ENTER);
  await page.until(`${place} === 'rule/AC-1' && ${row}.textContent.includes('Account ownership')`);
  await page.until(`fetch('/v1/policies/access-control').then((answer) => answer.json()).then(({ draft }) => draft !== null)`);
  assert.deepEqual((await read(page, '/v1/policies/access-control')).draft.text.body.sections[0].statements[0].controls, ['access.account-owners']);
  await assertClean(page, origin);
});

test('when two people write one policy, nothing is overwritten before somebody decides', TIMEOUT, async (t) => {
  const { page } = await site(t, '/policies/access-control/edit#AC-1');
  const { versions } = await read(page, '/v1/policies/access-control');
  const { text: content, owner, effectiveFrom } = versions[0];
  const theirs = { revision: 0, text: { ...content, title: 'Their title' }, owner: { personId: owner.personId, name: owner.name }, changeSummary: 'Theirs', effectiveFrom, reviewBy: dayIn(200) };

  await page.until(`${place} === 'rule/AC-1'`);
  assert.equal(await send(page, 'PUT', '/v1/policies/access-control/draft', theirs), 200);
  await page.type(' Mine.');
  await page.until(`${text('.page .box')}.includes('changed this draft in the meantime')`);
  await page.type(' Still mine.');
  await page.evaluate(`new Promise((resolve) => setTimeout(() => resolve(true), 1_200))`);
  assert.equal((await read(page, '/v1/policies/access-control')).draft.text.title, 'Their title');
  await press(page, 'Keep my version');
  await page.until(`${saved} && !document.querySelector('.page .box')`);
  assert.match((await read(page, '/v1/policies/access-control')).draft.text.body.sections[0].statements[0].text, /Mine\. Still mine\.$/);
});

test('a free text has buttons for its marks and shows the finished page next to it', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/new/policy?q=own');

  await page.until(`${title('Blank policy')} && document.activeElement.tagName === 'INPUT'`);
  await fill(page, { Name: 'Travel' });
  await choose(page, { Format: 'Free text' });
  await press(page, 'Start writing');
  await page.until(`!!document.querySelector('.markdown-field')`);
  await page.evaluate(`((field) => (field.focus(), field.setSelectionRange(field.value.length, field.value.length), true))(document.querySelector('.markdown-field'))`);
  await page.type('- Laptop');
  await page.press(ENTER);
  await page.type('Phone');
  await page.press(ENTER, ENTER);
  await page.chord(COMMAND, 'b');
  await page.type('Never alone');
  await page.until(`document.querySelectorAll('.document-preview li').length === 2 && ${text('.document-preview strong')} === 'Never alone'`);
  await page.until(saved);
  assert.equal((await read(page, '/v1/policies/travel')).draft.text.body.markdown.trim(), '# Travel\n- Laptop\n- Phone\n\n**Never alone**');
  await assertClean(page, origin);
});

const LARGE = [
  '/', '/assets', '/assets?tab=unsorted', '/assets?tab=data', '/assets?tab=vendors', '/assets?tab=computers', '/systems/billing-api', '/systems/billing-api/add', '/people', '/people?tab=responsibilities', '/people?tab=accounts', '/people/large-person-3', '/risks', '/risks?group=system', '/risks?group=owner', '/risks/large-risk-50', '/policies',
  '/controls', '/controls/data.encryption-at-rest', '/controls?tab=tasks', '/frameworks', '/frameworks/nist-sp-800-53', '/frameworks/iso27001', '/frameworks/iso27001?tab=scope', '/frameworks/iso27001?tab=applicability', '/data/customer-data', '/vendors/aws', '/new/risk?q=own', '/new/system', '/new/vendor', '/approvals', '/method'
];
/** A server that draws without a graphics card and shares its processors needs longer than the computer of a person. */
const SLOWEST_MS = process.platform === 'darwin' ? 1_000 : 3_000;

test('no page of the large company is slow or wider than the screen', { timeout: 300_000 }, async (t) => {
  for (const size of [DESKTOP, PHONE]) {
    const { page, origin } = await site(t, '/', 'large', size);

    await page.until(`!!document.querySelector('.first-item')`);

    for (const path of LARGE) {
      const took = await page.evaluate(`(async () => {
        const start = performance.now();

        history.pushState(null, '', ${JSON.stringify(path)});
        dispatchEvent(new PopStateEvent('popstate'));
        await new Promise((resolve) => setTimeout(resolve, 0));

        while (document.querySelector('.skeleton') || document.querySelector('.page h1') === null || document.querySelector('.page').textContent.length < 40) await new Promise((resolve) => setTimeout(resolve, 10));

        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));

        return performance.now() - start;
      })()`);

      assert.ok(took < SLOWEST_MS, `${path} took ${Math.round(took)} ms at ${size.width}`);
      assert.equal(await page.evaluate(`document.querySelector('.failure') === null`), true, path);
      assert.deepEqual(await page.evaluate(`[document.documentElement, document.querySelector('.page')].filter((item) => item.scrollWidth > item.clientWidth + 1).map((item) => item.className || 'page')`), [], `${path} at ${size.width}`);
    }

    await assertClean(page, origin);
  }
});
