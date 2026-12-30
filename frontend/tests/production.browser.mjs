import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { CONTENT_SECURITY_POLICY } from '../config/security.mjs';
import { SETUPS } from '../src/constant/collector.ts';
import { startBrowser } from './support/browser.mjs';
import { assertClean, DESKTOP, DIST, example, peek, press, siteWith, title } from './support/page-checks.mjs';
import { listen, startSite } from './support/site.mjs';

const TIMEOUT = { timeout: 90_000 };
const FINDING = '/findings/a-orders.aws.rds-backups';

let browser;
let site;

before(async () => {
  browser = await startBrowser();
  site = siteWith(browser);
});
after(() => browser?.close());

/** The content of a finished download. Until then Firefox writes to a file with another name and then moves it. */
async function downloaded(name) {
  for (let attempt = 0; attempt < 100; attempt++) {
    const file = (await readdir(browser.downloads)).find((candidate) => name.test(candidate));
    const content = file ? await readFile(join(browser.downloads, file), 'utf8').catch(ignoreMissing) : '';

    if (content) return content;

    await delay(50);
  }

  throw new Error(`No download has the name ${name}`);
}

function ignoreMissing(failure) {
  if (failure.code !== 'ENOENT') throw failure;

  return '';
}

test('the runtime is locked down and Preact comes from its compartment', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/');

  assert.deepEqual(await page.evaluate('({ frozen: Object.isFrozen(Array.prototype), vendor: Object.keys(globalThis.__xgrcVendor).sort() })'), {
    frozen: true,
    vendor: ['hooks', 'jsx', 'preact']
  });
  await assertClean(page, origin);
});

/** Every page with an address of its own, and what shows that it is the right one. */
const ADDRESSES = [
  ['/', `document.querySelector('.first-item') !== null`],
  ['/work', title('My work')],
  ['/assets?q=edge', `document.querySelectorAll('.line').length === 1`],
  ['/assets?tab=vendors&peek=vendor:stripe', peek('Stripe')],
  ['/assets/a-edge', title('edge-1')],
  ['/systems', title('My systems')],
  ['/systems/shop', title('Shop')],
  ['/systems/shop/add', title('Add assets to Shop')],
  ['/vendors/aws', title('Amazon Web Services')],
  ['/risks', title('Risks')],
  ['/risks/stolen-sign-in', title('Somebody signs in with an account that is not theirs')],
  ['/people?tab=owners', `document.querySelectorAll('.hands .hand').length > 5`],
  ['/policies?tab=blanks', title('Blanks')],
  ['/controls?tab=due', title('Due dates')],
  ['/method', `document.querySelectorAll('.matrix [data-tone]').length === 9`],
  ['/policies', title('Policies')],
  ['/policies/access-control', title('Access control policy')],
  ['/policies/access-control/edit', `document.querySelectorAll('.rule-editor').length > 5`],
  ['/policies/incident-response/check', `document.querySelectorAll('.questions li').length === 6`],
  ['/controls', `document.querySelectorAll('.line').length > 50`],
  ['/frameworks', `document.querySelectorAll('.frameworks .line').length === 2`],
  ['/frameworks/iso27001', `document.querySelectorAll('.folding').length > 4`],
  ['/data/customer-data', title('Customer data')],
  ['/requirements/iso27001/A.8.13', `document.querySelector('.crumbs')?.textContent.includes('A.8.13')`],
  ['/controls/operations.backups', `document.querySelectorAll('.weeks li').length === 26`],
  ['/frameworks/soc2?tab=scope', `document.querySelectorAll('.page .check').length === 4`],
  ['/frameworks/iso27001?tab=applicability', `document.querySelectorAll('.line').length === 93`],
  ['/people', `document.querySelectorAll('.line').length === 25`],
  ['/people?tab=accounts', `document.querySelectorAll('.accounts > li').length === 10`],
  ['/people?peek=person:jonas', peek('Jonas Lind')],
  ['/people?tab=access', `document.querySelectorAll('.roles > div').length === 5`],
  ['/approvals', title('Pending approvals')],
  ['/people/jonas', title('Jonas Lind')],
  ['/sources', title('Sources')],
  [FINDING, title('Enable automated backups: shop-orders')],
  ['/sessions/quarterly-check', `document.querySelectorAll('.session-task').length === 5`],
  ['/tasks/access-review', title('Access review')],
  ['/handbook/access-control', title('Access control policy')],
  ['/new/system', title('New system')],
  ['/new/vendor', title('New vendor')],
  ['/new/risk?q=vendor-breach', title('Data breach at a vendor')],
  ['/new/policy', title('New policy')],
  ['/new/policy?q=vendor-management', title('Vendor management policy')],
  ['/new/task?q=capacity-check', `document.querySelector('.guide') !== null`],
  // Addresses of the earlier interface.
  ['/assets?open=asset:a-edge', title('edge-1')],
  ['/audit?open=work:access.mfa', `location.pathname === '/controls/access.mfa' && ${title('Multi-factor authentication')}`],
  ['/audit', `location.pathname === '/frameworks'`],
  ['/scope', `location.pathname === '/frameworks'`],
  ['/applicability/iso27001', `location.pathname === '/frameworks/iso27001' && location.search === '?tab=applicability'`]
];

test('every kind of address opens directly, also with dots in the ID', { timeout: 240_000 }, async (t) => {
  const origin = await startSite(t, DIST, 'company');
  const [{ observationId }] = example('/v1/assets/a-orders').controls[0].checks;

  for (const [path, ready] of [...ADDRESSES, [`/evidence/${observationId}`, title('Evidence')]]) {
    const response = await fetch(origin + path);

    assert.equal(response.status, 200, path);
    assert.match(response.headers.get('content-type'), /^text\/html/, path);

    const page = await browser.open(origin + path, DESKTOP);

    await page.until(ready);
    await assertClean(page, origin);
  }

  for (const [path, ready] of [['/connect', `document.querySelectorAll('.choice:not([data-kind="applications"] *)').length === ${SETUPS.length}`], ['/connect/aws', `document.querySelectorAll('.step').length === 3`]]) {
    const page = await browser.open(`${origin}/example/kaan`, DESKTOP);

    await page.navigate(origin + path);
    await page.until(ready);
    await assertClean(page, origin);
  }

  for (const path of ['/nope', '/controls.js', '/static/nope.js']) assert.equal((await fetch(origin + path)).status, 404, path);
});

test('the package, the signed answer and the invitation download under the policy', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/frameworks/soc2?tab=package');

  await page.until(`!!document.querySelector('.foot .button-main')`);
  await press(page, 'Download');
  assert.match(await downloaded(/^xgrc-audit-\d{4}-\d\d-\d\d\.zip$/), /^PK/);

  const [{ observationId }] = example('/v1/assets/a-orders').controls[0].checks;

  await page.navigate(`${origin}/evidence/${observationId}`);
  await page.until(title('Evidence'));
  assert.match(await page.evaluate(`document.querySelector('.fixes').textContent`), /aws rds describe-db-instances --region <region>/, 'An auditor can look at the same thing');
  await press(page, 'Download signed evidence');
  assert.equal(JSON.parse(await downloaded(new RegExp(`${observationId}\\.json$`))).signatures.length, 1);

  await page.evaluate(`fetch('/example/kaan').then(() => true)`);
  await page.navigate(`${origin}/connect/aws`);
  await page.until(`document.querySelectorAll('.step').length === 3`);
  await press(page, 'Download invite.txt');
  assert.match(await downloaded(/^invite\.txt$/), /^[!-~]{8,256}$/, 'The file has the code and nothing else');
  await press(page, 'Download terraform.tfvars');
  assert.match(await downloaded(/^terraform\.tfvars$/), new RegExp(`^server_url = "${origin}"$`, 'm'));
  await assertClean(page, origin);
});

test('a lost session loads the same page once and then offers to sign in', TIMEOUT, async (t) => {
  const origin = await startSite(t, DIST, 'signed-out');
  const page = await browser.open(`${origin}/controls?tab=tasks`, DESKTOP);

  await page.until(`document.querySelector('h1')?.textContent === 'You are signed out'`);

  const pages = page.requests().filter(({ url }) => new URL(url).pathname === '/controls');

  assert.equal(pages.length, 2);
  assert.equal(await page.evaluate('location.search'), '?tab=tasks');
});

test('a dependency gets no storage, network, credentials, location, prototypes or other packages', TIMEOUT, async (t) => {
  if (!process.env.XGRC_BROWSER_PROBE) throw new Error('Run npm run build to prepare the probe.');

  const code = await readFile(process.env.XGRC_BROWSER_PROBE);
  const foreign = [];
  const leaks = [];
  const outside = await listen(t, (request, response) => {
    foreign.push(request.url);
    response.end();
  });
  const origin = await listen(t, (request, response) => {
    response.setHeader('Content-Security-Policy', CONTENT_SECURITY_POLICY);

    if (request.url === '/probe.js') {
      response.setHeader('Content-Type', 'text/javascript; charset=utf-8');
      response.end(code);
    } else if (request.url === '/') {
      response.setHeader('Content-Type', 'text/html');
      response.end('<!doctype html><script src="/probe.js"></script>');
    } else {
      leaks.push(request.url);
      response.end();
    }
  });
  const page = await browser.open(origin);

  await page.until('typeof globalThis.__xgrcProbe?.probe === "function"');
  await page.evaluate('(localStorage.setItem("credential", "fixture"), true)');
  assert.equal(await page.evaluate('globalThis.__xgrcProbe.probe("safe")'), 'function');

  const attempt = (action, argument) =>
    page.evaluate(`(async () => {
      try { await globalThis.__xgrcProbe.probe(${JSON.stringify(action)}, ${JSON.stringify(argument)}); return 'allowed'; }
      catch { return 'blocked'; }
    })()`);

  for (const action of ['storage', 'network', 'global', 'websocket', 'credential', 'location', 'prototype', 'constructor', 'import'])
    assert.equal(await attempt(action), 'blocked', action);

  // Preact needs the document, and the document leads to the window. Here only the browser policy protects.
  assert.equal(await attempt('window', `${outside}/stolen`), 'blocked');
  assert.equal(await page.evaluate('Object.prototype.infected === undefined'), true);
  assert.deepEqual(leaks.filter((url) => url !== '/favicon.ico'), []);
  assert.deepEqual(foreign, []);
});

test('when Firefox answers nothing any more, everything fails at once with the first reason and the browser is gone', TIMEOUT, async () => {
  const frozen = await startBrowser();
  const page = await frozen.open('about:blank');

  spawnSync('pkill', ['-STOP', '-f', frozen.profile]);
  await assert.rejects(page.evaluate('1'), /did not answer script\.evaluate/);

  const lostAt = performance.now();

  await assert.rejects(page.evaluate('2'), /did not answer script\.evaluate/);
  await assert.rejects(frozen.open('about:blank'), /did not answer script\.evaluate/);
  await assert.rejects(frozen.close(), /did not answer script\.evaluate/);
  assert.ok(performance.now() - lostAt < 10_000, 'Nobody waits for each step again');
  assert.equal(spawnSync('pgrep', ['-f', frozen.profile]).stdout.toString(), '', 'Nothing of it keeps running');
});
