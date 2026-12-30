import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { setTimeout as delay } from 'node:timers/promises';
import { startBrowser } from './support/browser.mjs';
import { assertClean, become, fill, go, halfAMinute, line, menu, offer, pick, press, read, send, siteWith, text, title } from './support/page-checks.mjs';

const TIMEOUT = { timeout: 120_000 };
const PHONE = { width: 375, height: 812 };
const DESKTOP = { width: 1280, height: 900 };
const BUCKET = '/findings/a-uploads.aws.s3-public-access-blocked';
const KEEP_CLIPBOARD = `(navigator.clipboard.writeText = (value) => ((window.copied = value), Promise.resolve()), true)`;

let browser;
let site;

before(async () => {
  browser = await startBrowser();
  site = siteWith(browser);
});
after(() => browser?.close());

/** Finds a person of the open area by the name. */
async function choosePerson(page, name) {
  await page.until(`!!document.querySelector('.pick-area .search')`);
  await page.evaluate(`((field) => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(field, ${JSON.stringify(name)});
    field.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  })(document.querySelector('.pick-area .search'))`);
  await page.until(`document.querySelector('.pick-one b')?.textContent === ${JSON.stringify(name)}`);
  await page.evaluate(`(document.querySelector('.pick-one').click(), true)`);
}

const button = (name, place = 'main') => `[...document.querySelectorAll('${place} :is(button, a)')].find((item) => item.textContent.trim().startsWith(${JSON.stringify(name)}))`;
const click = async (page, name, place) => {
  await page.until(`!!${button(name, place)} && !${button(name, place)}.disabled`);
  await page.evaluate(`(${button(name, place)}.click(), true)`);
};
const owners = `[...document.querySelectorAll('.area-owner')].map((item) => item.textContent.trim()).filter(Boolean)`;
const FITS = `[document.documentElement, ...document.querySelectorAll('.page, .start')].filter((item) => item.scrollWidth > item.clientWidth + 1).map((item) => item.className || 'window')`;

/** From the owners to the first list, as the lead of a company whose sources have just answered. */
async function startCompany(page) {
  await page.until(title('Owners').replace('.page h1', 'h1'));

  for (const name of ['Theo Brandt', 'Ines Costa', 'Emma Fischer', 'Dana Weiss', 'Anna Kraus']) await choosePerson(page, name);

  await click(page, 'Continue');
  await page.until(`document.querySelector('h1').textContent === 'Summary'`);
  await click(page, 'Start');
  await page.until(title('Home'));
}

test('the start asks who answers for five areas, keeps the answers, and ends with the first thing to do', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/', 'start', DESKTOP);

  await page.until(`document.querySelector('h1').textContent === 'Owners' && document.querySelectorAll('.pick-one[data-suggested]').length > 0`);
  assert.match(await page.evaluate(text('.pick-one[data-suggested]')), /Mira Okafor.*Administrator in GitHub and AWS/, 'A suggestion says why');
  assert.deepEqual(await page.evaluate(owners), [], 'Nobody is chosen without a click');
  assert.equal(await page.evaluate(`${button('Continue')}.disabled`), true);
  assert.equal(await page.evaluate(`document.querySelector('.nav') === null`), true);

  for (const name of ['Theo Brandt', 'Ines Costa', 'Emma Fischer', 'Dana Weiss']) await choosePerson(page, name);

  // One person has one color in the list and in the picker.
  const colors = await page.evaluate(`[...document.querySelectorAll('.start .avatar')].map((item) => [item.parentElement.textContent.replace(item.textContent, '').trim().replace(/(Approver|Runs security)$/, ''), item.dataset.color])`);

  for (const own of Map.groupBy(colors, ([name]) => name).values()) assert.equal(new Set(own.map(([, color]) => color)).size, 1, own[0][0]);

  // Each area has a color of its own, the same in the bar and at its picture. Without an owner its squares stay grey.
  const paint = (selector) => page.evaluate(`[...document.querySelectorAll('${selector}')].map((item) => getComputedStyle(item).backgroundColor)`);

  // The new color comes in steps.
  await page.until(`document.getAnimations().length === 0`);

  const [tiles, squares] = [await paint('.area-icon'), await paint('.spread i')];

  assert.equal(new Set(tiles).size, 5);
  assert.deepEqual([...new Set(squares)].slice(0, 4), tiles.slice(0, 4));
  assert.equal(new Set(squares).size, 5);
  assert.equal(tiles.includes(squares.at(-1)), false, 'Nobody has the decisions yet');

  // Who runs security never has the final decision.
  await page.until(`[...document.querySelectorAll('.pick-one:disabled')].some((item) => item.textContent.includes('Dana Weiss') && item.textContent.includes('Runs security'))`);
  // The keyboard goes on with the next question, although its button is gone.
  await page.until(`document.activeElement.classList.contains('pick-one')`);
  await page.navigate(origin);
  await page.until(`${owners}.length === 4`);
  await choosePerson(page, 'Anna Kraus');
  await page.until(`${text('.spread p')} === '0 controls without an owner'`);
  await click(page, 'Continue');
  await page.until(`document.querySelector('h1').textContent === 'Summary' && location.search === '?tab=summary'`);

  const summary = await page.evaluate(text('main'));

  assert.match(summary, /22 recurring tasks get a date.*10 policies get a draft.*Dana Weiss fills in 14 blanks, Anna Kraus approves the policies/);
  assert.doesNotMatch(summary, /message/);
  await click(page, 'Start');
  await page.until(`${title('Home')} && ${text('.first-item h2')} === 'Fill in 14 blanks in the policies'`);
  assert.equal((await read(page, '/v1/me')).startNeeded, false);
  await page.until(`document.querySelectorAll('.area-lines .line').length === 5 && ${text('.area-lines')}.includes('Theo Brandt, hasn’t seen it yet')`);
  await assertClean(page, origin);
});

test('blanks are filled in once, the usual values with one click, and complete policies wait for their approval', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/', 'start', DESKTOP);

  await startCompany(page);
  await click(page, 'Fill in', '.first-item');
  await page.until(`${title('Blanks')} && document.querySelectorAll('.blanks > li').length === 14`);
  await page.evaluate(`((field) => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(field, 'soon');
    field.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  })(document.querySelector('[name="first response time"]'))`);
  await click(page, 'Use the usual values');
  await page.until(`document.querySelector('[name="ticket system"]').value === 'GitHub Issues'`);
  assert.equal(await page.evaluate(`document.querySelector('[name="first response time"]').value`), 'soon', 'What somebody wrote stays');
  await click(page, 'Save');
  await page.until(`${text('.blanks .problem')} === 'Enter a whole number from 1'`);
  await page.evaluate(`([...document.querySelectorAll('.blanks > li')].find((item) => item.textContent.startsWith('First response time')).querySelector('.buttons button').click(), true)`);
  await click(page, 'Save');
  await page.until(`${title('Policies')} && [...document.querySelectorAll('.section h2')].some((item) => item.textContent === 'Pending approval 10')`);
  await assertClean(page, origin);
});

test('one click does what is certain, and the next thing takes its place', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/', 'start', DESKTOP);

  await startCompany(page);
  await page.until(`!!${line('Add 10 common risks')}`);
  await press(page, 'Add all 10');
  await page.until(`${text('.toast')} === 'Done: Add 10 common risks' && !!${line('Rate 10 risks')}`);
  assert.equal((await read(page, '/v1/risks')).every(({ state }) => state === 'NOT_RATED'), true, 'Nobody has rated them, so they prove nothing');
  await assertClean(page, origin);
});

test('a refused click says why at its line, and the thing is still there', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/', 'company', DESKTOP);

  await become(page, 'theo', origin);
  await page.until(`!!${line('Assign shop-export-old to a system')}`);

  const { revision } = (await read(page, '/v1/systems/shop')).state;

  assert.equal(await send(page, 'POST', '/v1/systems/shop/assets', { revision, assetIds: ['a-hackathon'], keepAdding: false }), 200);
  await press(page, 'Assign to Shop');
  await page.until(`${text('.line-answer [role=alert]')}.includes('Changed by somebody else')`);
  assert.equal(await page.evaluate(`!!${line('Assign shop-export-old to a system')}`), true);
  await page.navigate(origin);
  await press(page, 'Assign to Shop');
  await page.until(`${text('.toast')}.startsWith('Done: Assign shop-export-old') && !${line('Assign shop-export-old to a system')}`);
  assert.equal((await read(page, '/v1/assets/a-export')).summary.systemId, 'shop');
  await assertClean(page, origin);
});

test('an area is somebody’s without a question, "Not mine" goes back with a reason, and the lead chooses again', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/', 'company', DESKTOP);

  await become(page, 'theo', origin);
  await page.until(`${text('.new-areas')} === 'You own Technology. Not yours?'`);
  await click(page, 'Not yours?');
  await page.until(title('Owners'));
  await click(page, 'Not mine');
  await page.until(`!!document.querySelector('.hands form textarea')`);
  await page.evaluate(`(document.querySelector('.hands form .button-main').click(), true)`);
  await page.until(`${text('.hands form .problem')} === 'Required'`);
  await fill(page, { Reason: '<img src=x onerror=alert(1)> I only write the app' });
  await page.evaluate(`(document.querySelector('.hands form .button-main').click(), true)`);
  await page.until(`!document.querySelector('.hands form') && !${button('Not mine')}`);
  await go(page, '/');
  await page.until(`${title('My work')} && !document.querySelector('.new-areas') && !document.querySelector('.area-lines')`);

  await become(page, 'dana', origin);
  await page.until(`${text('.page')}.includes('Choose an owner for Technology') && ${text('.page')}.includes('<img src=x onerror=alert(1)> I only write the app')`);
  assert.equal(await page.evaluate(`document.querySelector('.page img')`), null, 'A reason is only ever text');
  await go(page, '/people?tab=owners#technology');
  await choosePerson(page, 'Kaan Aydin');
  await page.until(`${text('.hands .hand')}.includes('Kaan Aydin') && ${text('.hands .hand')}.includes('hasn’t seen it yet') && !document.querySelector('.pick')`);

  // The final decision is the one area that needs a second person.
  await page.evaluate(`(document.querySelector('[aria-label="Transfer: Decisions"]').click(), true)`);
  await choosePerson(page, 'Mira Okafor');
  await page.until(`${text('.hands .proposal')}.includes('Changes who has the final decision') && /Waiting for .*Anna Kraus/.test(${text('.hands .proposal')})`);
  assert.equal((await read(page, '/v1/areas')).find(({ id }) => id === 'decisions').owner.name, 'Anna Kraus');
  assert.equal(await page.evaluate(`document.querySelector('[aria-label="Transfer: Decisions"]') === null`), true, 'One change at a time');
  await press(page, 'Withdraw');
  await page.until(`!document.querySelector('.hands .proposal') && !!document.querySelector('[aria-label="Transfer: Decisions"]')`);
  await page.evaluate(`(document.querySelector('[aria-label="Transfer: Decisions"]').click(), true)`);
  await choosePerson(page, 'Mira Okafor');
  await page.until(`!!document.querySelector('.hands .proposal')`);

  // The new owner is an approver and did not ask for it.
  await become(page, 'mira', origin, '/people?tab=owners');
  await page.until(`!!${button('Approve', '.hands')}`);
  await click(page, 'Approve', '.hands');
  await page.until(`!document.querySelector('.hands .proposal') && [...document.querySelectorAll('.hands .hand')].find((item) => item.textContent.startsWith('Decisions')).textContent.includes('Mira Okafor')`);
  await assertClean(page, origin);
});

test('an approval counts down on every page, survives a reload, and after "Stop" nothing has changed', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/', 'start', DESKTOP);
  const left = `Number(document.querySelector('.stop-bar b')?.textContent)`;

  await startCompany(page);
  await become(page, 'decides', origin);
  await press(page, 'Read');
  await page.until(`${title('Approve 2 policies')} && document.querySelectorAll('.policy-lines input:checked').length === 2`);
  await press(page, 'Approve 2');
  await page.until(`${text('.stop-bar')}.includes('2 policies take effect in') && ${left} > 20`);
  await delay(3_000);
  await page.navigate(`${origin}/controls`);
  await page.until(`${left} > 0 && ${left} < 29`);
  assert.ok((await read(page, '/v1/policies')).every(({ state }) => state === 'DRAFT'), 'Until then nothing is in effect');
  await click(page, 'Stop', '.stop-bar');
  await page.until(`!document.querySelector('.stop-bar') && ${text('.toast')} === 'Stopped. Nothing has changed'`);
  assert.deepEqual(await read(page, '/v1/policy-approvals'), []);

  await go(page, '/policies?tab=approve');
  await page.until(`document.querySelectorAll('.policy-lines input:checked').length === 2`);
  await page.evaluate(`(document.querySelector('.policy-lines input').click(), true)`);
  await press(page, 'Approve 1');
  await page.until(`!!document.querySelector('.stop-bar')`);
  await halfAMinute();
  await page.until(`!document.querySelector('.stop-bar')`);
  assert.equal((await read(page, '/v1/policies')).filter(({ state }) => state === 'IN_EFFECT').length, 1);
  await assertClean(page, origin);
});

test('a draft that somebody changed is refused with the reason, and the others go on', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/', 'start', DESKTOP);

  await startCompany(page);

  const id = 'risk-management';
  const { draft } = await read(page, `/v1/policies/${id}`);
  const { text: content, changeSummary, effectiveFrom, reviewBy } = draft;

  await become(page, 'decides', origin, '/policies?tab=approve');
  await page.until(`document.querySelectorAll('.policy-lines input:checked').length === 2`);
  // Returned, written again and sent once more, while the list is still open.
  await send(page, 'POST', `/v1/policies/${id}/draft/return`, { revision: draft.revision, comment: 'Shorter' });
  await asLead(page, () => send(page, 'PUT', `/v1/policies/${id}/draft`, { revision: draft.revision + 1, text: content, owner: null, changeSummary, effectiveFrom, reviewBy }));
  await asLead(page, () => send(page, 'POST', `/v1/policies/${id}/draft/submission`, { revision: draft.revision + 2 }));
  await press(page, 'Approve 2');
  await page.until(`${text('.stop-line')}.startsWith('Vendor management policy takes effect in')`);
  await page.until(`${line('Risk management policy')}?.textContent.includes('The draft was changed. Read it again.') && !document.querySelector('.policy-lines input').checked`);
  await assertClean(page, origin);
});

/** The lead of the company before the start has the same example as the person who decides. */
async function asLead(page, action) {
  await page.evaluate(`fetch('/example/leads').then(() => true)`);
  assert.equal(await action(), 200);
  await page.evaluate(`fetch('/example/decides').then(() => true)`);
}

test('a fix is copied exactly as it is shown, without its comments, and a hostile name never gets into it', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/', 'company', DESKTOP);

  await go(page, '/findings/a-web.github.review-required');
  await page.until(`!!document.querySelector('.command')`);
  await page.evaluate(KEEP_CLIPBOARD);
  await press(page, 'Copy');

  // The first button copies the address of the page.
  await page.evaluate(`(document.querySelector('.command .button').click(), true)`);
  await page.until(`window.copied?.startsWith('gh api --method POST')`);
  assert.match(await page.evaluate('window.copied'), /<<'JSON'\n\{[\s\S]+\}\nJSON$/);
  assert.equal(await page.evaluate(`document.querySelector('.command code').textContent === window.copied`), true);
  assert.equal(await page.evaluate(text('.shell-part > p')), 'Adds a ruleset. Those that exist stay as they are');

  // Strangers name their buckets. The server leaves such a name out, and whatever it sends is only text.
  const HOSTILE = 'x"><img src=x onerror=alert(1)>$(rm -rf ~)';

  await page.evaluate(`((ask) => {
    window.fetch = async (path, init) => {
      const answer = await ask(path, init);

      if (!String(path).includes('s3-public-access-blocked')) return answer;

      const detail = await answer.json();
      const finding = { ...detail.finding, assetName: ${JSON.stringify(HOSTILE)}, subject: ${JSON.stringify(HOSTILE)} };
      const fixes = [{ name: 'Command', kind: 'CODE', language: 'SHELL', text: '# About ' + finding.assetName + '\\naws s3api put-public-access-block --bucket <name of the bucket>' }];

      return new Response(JSON.stringify({ ...detail, finding, fixes, failedItems: [finding.assetName], fixesFor: finding.assetName }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    };

    return true;
  })(window.fetch.bind(window))`);
  await go(page, BUCKET);
  await page.until(`${text('.page h1')}.includes('onerror=alert(1)') && ${text('.command mark')} === '<name of the bucket>'`);
  await page.evaluate(`(document.querySelector('.command .button').click(), true)`);
  await page.until(`window.copied.startsWith('aws s3api')`);
  assert.equal(await page.evaluate('window.copied'), 'aws s3api put-public-access-block --bucket <name of the bucket>');
  assert.match(await page.evaluate(text('.fixes .open-question')), /^Fill in: name of the bucket$/);
  assert.equal(await page.evaluate(`document.querySelector('.page img')`), null);
  await assertClean(page, origin);
});

test('fewer days count at once, more of them ask why and wait for a second person', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/controls', 'company', DESKTOP);
  const days = async (level, value) =>
    page.evaluate(`((field) => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(field, '${value}');
      field.dispatchEvent(new Event('input', { bubbles: true }));
      return true;
    })(document.getElementById('days-${level}'))`);

  await press(page, 'Due dates');
  await page.until(`document.querySelectorAll('.due-days input').length === 4`);
  await days('high', 40);
  await press(page, 'Save');
  await page.until(`${text('.page form')}.includes('Something more dangerous can’t have more days')`);
  await days('high', 5);
  await press(page, 'Save');
  await page.until(`fetch('/v1/method').then((answer) => answer.json()).then(({ dueDays, waiting }) => dueDays.high === 5 && waiting === null)`);
  await page.navigate(`${origin}/controls?tab=due`);
  await page.until(`document.getElementById('days-high')?.value === '5'`);
  await days('low', 60);
  await page.until(`!!document.querySelector('.page form textarea')`);
  await fill(page, { Reason: 'We release once a month' });
  await press(page, 'Save');
  await page.until(`${text('.waiting-box')}.includes('0, 5, 14, 60') && ${text('.waiting-box')}.includes('We release once a month')`);
  assert.equal((await read(page, '/v1/method')).dueDays.low, 30);
  await assertClean(page, origin);
});

test('a finding and the first thing to do say what can happen', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/', 'start', DESKTOP);

  await startCompany(page);

  const [finding] = (await read(page, '/v1/home')).work.others;

  assert.equal(finding.kind, 'FINDING');
  await become(page, 'started', origin);
  await page.until(`${text('.first-item p:not(.first-item-due)')} === ${JSON.stringify(`${finding.detail}. ${finding.why}`)}`);
  await click(page, 'Fix', '.first-item');
  await page.until(`${text('.page h1')} === ${JSON.stringify(finding.title)} && ${text('.page')}.includes(${JSON.stringify(finding.why)})`);

  const { title: rule } = await read(page, `/v1/findings/${finding.action.target.id}`);

  assert.equal(await page.evaluate(`${text('.page')}.includes(${JSON.stringify(rule)})`), false, 'The rule of the check belongs to the control');
  await assertClean(page, origin);
});

test('whoever answers only through their area is never "not accepted yet"', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/', 'start', DESKTOP);
  const system = { name: 'Warehouse', purpose: null, owner: null, operator: null, data: [], impact: null, needs: [], override: null, vendors: [], audited: true, notAuditedReason: null, assetIds: [], keepAdding: false };
  const vendor = { name: 'Mailer', purpose: 'Sends letters', owner: null, data: [], canChange: false, stops: [], usedSince: null, agreement: null, assurances: [], fallback: null, override: null, subservice: false, approve: true };

  await startCompany(page);
  assert.equal(await send(page, 'POST', '/v1/systems', system), 201);
  assert.equal(await send(page, 'POST', '/v1/vendors', vendor), 201);

  // None of these owners has ever signed in.
  for (const [path, name, area] of [['/systems/warehouse', 'Theo Brandt', 'owner of Technology'], ['/vendors/mailer', 'Emma Fischer', 'owner of Contracts and money'], ['/policies/acceptable-use', 'Ines Costa', ''], ['/assets', 'Warehouse', ''], ['/assets?tab=vendors', 'Mailer', ''], ['/people?tab=owners', 'Warehouse', '']]) {
    await go(page, path);
    await page.until(`!document.querySelector('.skeleton') && ${text('.page')}.includes(${JSON.stringify(name)}) && ${text('.page')}.includes(${JSON.stringify(area)})`);
    assert.doesNotMatch(await page.evaluate(`document.querySelector('.page').innerText + [...document.querySelectorAll('.page [aria-label]')].map((item) => item.getAttribute('aria-label')).join()`), /not accepted/i, path);
  }

  await assertClean(page, origin);
});

test('an approval that did not count says why in one sentence and leads on', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/', 'start', DESKTOP);

  await startCompany(page);
  await become(page, 'decides', origin);
  // An answer that is still on its way would replace the one below.
  await page.until(`${title('Home')} && !!document.querySelector('.first-item, .calm-box')`);
  await read(page, '/v1/policy-approvals');
  await page.evaluate(`((ask) => {
    const policies = [{ policyId: 'risk-management', title: 'Risk management policy', revision: 2, state: 'FAILED', code: 'DRAFT_NOT_SUBMITTED', details: 'internal words' }];
    const failed = [{ id: 'a-1', approver: 'Anna Kraus', mine: true, approvedAt: new Date().toISOString(), effectiveAt: new Date().toISOString(), secondsLeft: 0, policies }];

    window.fetch = (path, init) => (String(path).endsWith('/v1/policy-approvals') ? Promise.resolve(new Response(JSON.stringify(failed), { status: 200, headers: { 'Content-Type': 'application/json' } })) : ask(path, init));
    return true;
  })(window.fetch.bind(window))`);
  await go(page, '/policies');
  await page.until(`${line('Risk management policy')}?.textContent.includes('It was sent back before the time was over.') && ${text('.reason-lines')}.includes('Risk management policy')`);
  assert.doesNotMatch(await page.evaluate(text('.reason-lines')), /internal words/);
  await click(page, 'Risk management policy', '.reason-lines');
  await page.until(`location.pathname === '/policies/risk-management'`);
  await assertClean(page, origin);
});

test('"Assign" at a finding gives the system to somebody, who has to accept it', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/findings/a-orders.aws.rds-backups', 'company', DESKTOP);

  await press(page, 'Assign');
  await page.until(`!!document.querySelector('.box .picker')`);
  await pick(page, 'Owner of Shop', 'Sofia');
  await page.evaluate(`(document.querySelector('.box form .button-main').click(), true)`);
  await page.until(`${text('.toast')} === 'Request sent' && ${text('.who-when')}.includes('Sofia Reyes')`);
  assert.deepEqual((await read(page, '/v1/systems/shop')).state.owner, { personId: 'sofia', subject: null, name: 'Sofia Reyes' });
  await become(page, 'sofia', origin);
  await page.until(`!!${offer('Shop')}`);
  await assertClean(page, origin);
});

const PARTS = `[...document.querySelectorAll('.page > *')].map((item) => (item.matches('header') ? 'title' : (item.querySelector('h2')?.textContent ?? item.className)))`;

for (const size of [DESKTOP, PHONE]) {
  test(`the most urgent thing is first, also for whoever has just got every area (${size.width})`, TIMEOUT, async (t) => {
    const { page, origin } = await site(t, '/', 'company', size);

    await page.until(title('Home'));

    for (const { id, revision, owner } of await read(page, '/v1/areas')) {
      if (id !== 'decisions' && owner?.personId !== 'theo') assert.equal(await send(page, 'PUT', `/v1/areas/${id}`, { revision, personId: 'theo' }), 200, id);
    }

    await become(page, 'theo', origin);
    await page.until(`${title('My work')} && !!document.querySelector('.new-areas') && !!document.querySelector('.offer-lines')`);
    assert.equal(await page.evaluate(`document.querySelector('.page > header').nextElementSibling.className`), 'first-item', (await page.evaluate(PARTS)).join());
    assert.equal(await page.evaluate(`document.querySelectorAll('.page .box').length`), 0);
    assert.match(await page.evaluate(text('.new-areas')), /^You own [^.]+, [^.]+ and [^.]+\. Not yours\?$/);
    assert.deepEqual(await page.evaluate(FITS), []);

    await click(page, 'Not yours?');
    await page.until(`${title('Owners')} && !!${button('Not mine')}`);
    await go(page, '/');
    await page.until(`${title('My work')} && !!document.querySelector('.area-lines') && !document.querySelector('.new-areas')`);
    assert.deepEqual((await read(page, '/v1/my-work')).work.newAreas, []);
    await assertClean(page, origin);
  });

  test(`twenty offers are one short list, and all of them can be accepted once all names are there (${size.width})`, TIMEOUT, async (t) => {
    const { page, origin } = await site(t, '/', 'company', size);

    await page.until(title('Home'));

    const assets = [...new Set(JSON.stringify(await read(page, '/v1/assets')).match(/"id":"a-[^"]+"/g))].map((item) => item.slice(6, -1)).slice(0, 18);

    for (const [kind, id] of [...['shop', 'site', 'platform', 'map', 'partner-portal', 'office-backup'].map((system) => ['SYSTEM', system]), ...assets.map((asset) => ['ASSET', asset])]) assert.equal(await send(page, 'POST', `/v1/ownerships/${kind}/${id}/handover`, { to: 'sofia' }), 200, id);

    const offers = `document.querySelectorAll('.offer-lines .line').length`;

    await become(page, 'sofia', origin);
    await page.until(`${title('My work')} && ${offers} === 4`);
    assert.match(await page.evaluate(`document.querySelector('.page > header').nextElementSibling.className`), /^(first-item|section)$/);
    assert.equal(await page.evaluate(`document.querySelectorAll('.page .box').length`), 0);
    assert.equal(await page.evaluate(`!!${button('Accept all')}`), false, 'Nobody accepts names that are not on the screen');
    assert.deepEqual(await page.evaluate(FITS), []);
    const all = (await read(page, '/v1/my-work')).proposals.length;

    assert.ok(all >= 20, String(all));
    await click(page, `Show ${all - 4} more`);
    await page.until(`${offers} === ${all} && !!${button('Accept all')}`);
    assert.deepEqual(await page.evaluate(FITS), []);
    await page.evaluate(`(document.querySelectorAll('.offer-lines .line button')[1].click(), true)`);
    await page.until(`${offers} === ${all - 1} && ${text('.toast')} === 'Declined'`);
    await click(page, `Accept all ${all - 1}`);
    await page.until(`!document.querySelector('.offer-lines') && ${text('.toast')} === 'You own ${all - 1} more'`);
    assert.equal((await read(page, '/v1/my-work')).proposals.length, 0);
    await assertClean(page, origin);
  });
}

test('"Accept all" says how many still wait for a second person', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/', 'company', DESKTOP);

  await page.until(title('Home'));

  for (const system of ['shop', 'site', 'map']) assert.equal(await send(page, 'POST', `/v1/ownerships/SYSTEM/${system}/handover`, { to: 'sofia' }), 200, system);

  await become(page, 'sofia', origin);
  await page.until(`document.querySelectorAll('.offer-lines .line').length === 3`);
  // Whoever said how important the shop is cannot take it over alone.
  await page.evaluate(`((ask) => {
    window.fetch = (path, init) => (String(path).endsWith('/ownerships/SYSTEM/shop') ? Promise.resolve(new Response('{"proposal":"p-1"}', { status: 202, headers: { 'Content-Type': 'application/json' } })) : ask(path, init));
    return true;
  })(window.fetch.bind(window))`);
  await click(page, 'Accept all 3');
  await page.until(`${text('.toast')} === 'You own 2 more, 1 waiting for a second person' && document.querySelectorAll('.offer-lines .line').length === 1`);
  await assertClean(page, origin);
});

test('Home does not change its first item when the offers arrive later', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/', 'company', DESKTOP);

  await page.until(title('Home'));
  assert.equal(await send(page, 'POST', '/v1/ownerships/SYSTEM/map/handover', { to: 'dana' }), 200);
  await become(page, 'dana', origin, '/policies');
  await page.until(title('Policies'));
  await page.evaluate(`((ask) => {
    window.firsts = [];
    window.leaving = 0;
    window.fetch = async (path, init) => {
      if (String(path).endsWith('/v1/my-work')) await new Promise((resolve) => setTimeout(resolve, 1_000));

      return ask(path, init);
    };
    new MutationObserver(() => {
      const first = document.querySelector('.first-item h2')?.textContent;

      if (first && window.firsts.at(-1) !== first) window.firsts.push(first);
      window.leaving += document.querySelectorAll('.line[data-leaving]').length;
    }).observe(document.body, { childList: true, subtree: true, attributes: true });
    return true;
  })(window.fetch.bind(window))`);
  await go(page, '/');
  await page.until(`!!document.querySelector('.first-item')`);
  assert.equal(await page.evaluate(`document.querySelector('.offer-lines') === null`), true, 'The offers are not there yet');
  await page.until(`!!${offer('Truck map')}`);
  assert.equal(await page.evaluate('window.firsts.length'), 1, JSON.stringify(await page.evaluate('window.firsts')));
  assert.equal(await page.evaluate('window.leaving'), 0, 'Nothing looks done');
  await assertClean(page, origin);
});

test('a person without a role has the same list, their own area and no page for others', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/', 'start', DESKTOP);

  await startCompany(page);
  await become(page, 'started', origin);
  await page.until(`${title('My work')} && ${text('.new-areas')}.startsWith('You own Technology.') && ${text('.first-item-due')} === 'Due today'`);
  assert.equal(await page.evaluate(menu), 'My work,My systems,Incidents,Policies');
  assert.equal(await page.evaluate(`document.querySelectorAll('.area-lines .line').length`), 1);
  await go(page, '/people?tab=owners');
  await page.until(`${title('Owners')} && document.querySelectorAll('.hands .hand').length === 5`);
  assert.deepEqual(await page.evaluate(`[...document.querySelectorAll('.hands .button')].map((item) => item.getAttribute('aria-label'))`), ['Transfer: Technology'], 'Only what is theirs changes hands');

  for (const path of ['/people', '/policies?tab=approve', '/policies?tab=blanks', '/controls?tab=due', '/people?tab=accounts']) {
    await go(page, path);
    await page.until(title('No access'));
  }

  await assertClean(page, origin);
});

/** Gives the area of the systems to Dana, who said how important they are. Three of them have no owner of their own. */
async function askAboutSystems(page) {
  for (const id of ['shop', 'platform', 'map']) {
    const { state: { sequence: _sequence, recordedBy: _by, recordedAt: _at, ...state } } = await read(page, `/v1/systems/${id}`);

    assert.equal(await send(page, 'PUT', `/v1/systems/${id}`, { ...state, owner: null, confirmImpact: false }), 200);
  }

  const { revision } = (await read(page, '/v1/areas')).find(({ id }) => id === 'technology');

  assert.equal(await send(page, 'PUT', '/v1/areas/technology', { revision, personId: 'dana' }), 200);
}

test('one question about the importance of several systems shows each of them, and all of it before the yes', TIMEOUT, async (t) => {
  for (const size of [DESKTOP, PHONE]) {
    const { page, origin } = await site(t, '/', 'company', size);

    await page.until(title('Home'));
    await askAboutSystems(page);
    await become(page, 'anna', origin, '/approvals');

    const asked = `[...document.querySelectorAll('.page .proposal')].find((item) => item.textContent.includes('Truck map'))`;

    await page.until(`!!${asked}`);
    assert.deepEqual(await page.evaluate(`[...${asked}.querySelectorAll('.proposal-item')].map((item) => [item.querySelector('h3').textContent, ...[...item.querySelectorAll('.changes > div')].map((row) => [...row.children].map((part) => part.textContent).join(': '))])`), [['Shop', 'Importance: Critical', 'Data: Customer data, Source code'], ['Platform', 'Importance: Critical', 'Data: Credentials'], ['Truck map', 'Importance: Basic', 'Serious harm after: 1 week']]);
    assert.equal(await page.evaluate(`${asked}.querySelectorAll('.effect').length`), 1, 'The same sentence stands once');
    assert.equal(await page.evaluate(`[...${asked}.querySelectorAll('button')].some((item) => item.textContent.trim() === 'Approve' && !item.disabled)`), false);
    assert.deepEqual(await page.evaluate(FITS), []);
    await page.evaluate(`(${asked}.querySelector('.more').click(), true)`);
    await page.until(`[...${asked}.querySelectorAll('button')].some((item) => item.textContent.trim() === 'Approve' && !item.disabled)`);
    assert.deepEqual(await page.evaluate(FITS), []);
    await assertClean(page, origin);
  }
});

test('why somebody did not want an area is only for the lead and that person', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/', 'company', DESKTOP);
  const hand = `[...document.querySelectorAll('.hands .hand')].find((item) => item.textContent.includes('Contracts and money'))`;

  for (const [person, isTold] of [['dana', true], ['mira', true], ['anna', false]]) {
    await become(page, person, origin, '/people?tab=owners');
    await page.until(`!!${hand}`);
    assert.equal(await page.evaluate(`${hand}.textContent.includes('I only pay the invoices')`), isTold, person);
    assert.equal(await page.evaluate(`${hand}.textContent.includes('No owner')`), true, person);
  }

  await assertClean(page, origin);
});

test('an owner who has not accepted looks open in every list, and an owner through the area never does', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/', 'company', DESKTOP);
  const pictures = `[...document.querySelectorAll('.page .line')].filter((item) => item.textContent.includes('Shop')).flatMap((item) => [...item.querySelectorAll('.avatar')].map((picture) => picture.getAttribute('aria-label')))`;
  const give = async (owner) => {
    const { state: { sequence: _sequence, recordedBy: _by, recordedAt: _at, ...state } } = await read(page, '/v1/systems/shop');

    assert.equal(await send(page, 'PUT', '/v1/systems/shop', { ...state, owner, confirmImpact: false }), 200);
  };

  await page.until(title('Home'));

  // Theo has the area and has never signed in since. Sofia has only been asked.
  for (const [owner, label] of [[{ personId: 'sofia', name: 'Sofia Reyes' }, 'Sofia Reyes, not accepted yet'], [null, 'Theo Brandt']]) {
    await give(owner);

    for (const path of ['/people?tab=responsibilities', '/risks/public-data-store', '/controls/continuity.restore']) {
      await become(page, 'dana', origin, path);
      await page.until(`${pictures}.length > 0`);
      assert.deepEqual([...new Set(await page.evaluate(pictures))], [label], path);
    }
  }

  await assertClean(page, origin);
});

test('every new page fits on a phone', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/', 'start', PHONE);

  await page.until(`!!document.querySelector('.pick-one')`);
  assert.deepEqual(await page.evaluate(FITS), []);
  await startCompany(page);

  for (const path of ['/', '/policies', '/policies?tab=blanks', '/people?tab=owners#people', '/controls?tab=due', '/controls', '/findings/a-web.github.review-required', '/policies/risk-management']) {
    await go(page, path);
    await page.until(`!document.querySelector('.skeleton') && ${text('.page')}.length > 60`);
    assert.deepEqual(await page.evaluate(FITS), [], path);
  }

  await become(page, 'decides', origin, '/policies?tab=approve');
  await press(page, 'Approve 2');
  await page.until(`!!document.querySelector('.stop-bar')`);
  assert.deepEqual(await page.evaluate(FITS), []);
  assert.equal(await page.evaluate(`((bar, nav) => bar.bottom <= nav.top && bar.left >= 0 && bar.right <= innerWidth)(document.querySelector('.stop-bar').getBoundingClientRect(), document.querySelector('.nav').getBoundingClientRect())`), true, 'The bar never covers the menu');
  await assertClean(page, origin);
});
