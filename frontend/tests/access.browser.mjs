import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { startBrowser } from './support/browser.mjs';
import { assertClean, become, fill, press, read, send, siteWith, text, title } from './support/page-checks.mjs';

const TIMEOUT = { timeout: 120_000 };
const PHONE = { width: 375, height: 812 };
const DESKTOP = { width: 1280, height: 900 };
const ENDED = `${title('Your access has ended')} && ${text('main')}.includes('The company recorded that you left. If this is wrong, ask Dana Weiss.')`;
const ALONE = `document.querySelector('.nav, .shell, form, .problem, .failure, .toast') === null`;
const FITS = `[document.documentElement, ...document.querySelectorAll('.page')].filter((item) => item.scrollWidth > item.clientWidth + 1).map((item) => item.className || 'window')`;
const LINKS = `[...document.querySelectorAll('#app :is(a, button)')].map((item) => [item.textContent.trim(), item.getAttribute('href')])`;

let browser;
let site;

before(async () => {
  browser = await startBrowser();
  site = siteWith(browser);
});
after(() => browser?.close());

const requests = (page) => page.requests().map(({ url }) => new URL(url).pathname).filter((path) => path.startsWith('/v1/'));

/** The lead records it in the same browser, while the page of the other person stays open. */
async function recordLeaving(page, id) {
  await page.evaluate(`fetch('/example/dana').then(() => true)`);

  const { summary } = await read(page, `/v1/people/${id}`);

  assert.equal(await send(page, 'PUT', `/v1/people/${id}`, { leftOn: new Date().toISOString().slice(0, 10), engineer: summary.engineer, githubName: summary.githubName }), 200);
  await page.evaluate(`fetch('/example/${id}').then(() => true)`);
}

test('somebody who has left sees one page at every address, and nothing else is asked for', TIMEOUT, async (t) => {
  for (const size of [DESKTOP, PHONE]) {
    const { page, origin } = await site(t, '/', 'company', size);

    await page.evaluate(`fetch('/example/jonas').then(() => true)`);

    const earlier = requests(page).length;

    for (const path of ['/', '/systems/shop', '/people?tab=owners', '/incidents/report']) {
      await page.navigate(origin + path);
      await page.until(ENDED);
    }

    assert.deepEqual([...new Set(requests(page).slice(earlier))], ['/v1/me']);
    assert.equal(await page.evaluate(ALONE), true);
    assert.deepEqual(await page.evaluate(LINKS), [['Sign out', '/auth/logout']]);
    assert.deepEqual(await page.evaluate(FITS), []);
    await assertClean(page, origin);
  }
});

test('when the access ends during the work, the next click leads to the same page and not to an error', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/', 'company', DESKTOP);

  // A change that the server refuses.
  await become(page, 'theo', origin);
  await page.until(`${title('My work')} && !!document.querySelector('.offer')`);
  await recordLeaving(page, 'theo');
  await press(page, 'Not mine');
  await fill(page, { Reason: 'I only write the app' });
  await page.evaluate(`(document.querySelector('.box form .button-main').click(), true)`);
  await page.until(ENDED);
  assert.equal(await page.evaluate(ALONE), true);

  const earlier = requests(page).length;

  await page.evaluate(`new Promise((resolve) => setTimeout(() => resolve(true), 1_500))`);
  assert.deepEqual(requests(page).slice(earlier), [], 'Nothing asks in the background');

  // A page that only reads.
  await become(page, 'sofia', origin);
  await page.until(`!!document.querySelector('.nav-link[href="/incidents"]')`);
  await recordLeaving(page, 'sofia');
  await page.evaluate(`(document.querySelector('.nav-link[href="/incidents"]').click(), true)`);
  await page.until(ENDED);
  assert.equal(await page.evaluate(ALONE), true);

  await page.evaluate(`([...document.querySelectorAll('#app a')].find((item) => item.textContent.trim() === 'Sign out').click(), true)`);
  await page.until(title('Home'));
  await assertClean(page, origin);
});

test('an auditor who waits for access can sign out', TIMEOUT, async (t) => {
  for (const size of [DESKTOP, PHONE]) {
    const { page, origin } = await site(t, '/', 'company', size);

    await page.evaluate(`fetch('/example/lena').then(() => true)`);
    await page.navigate(origin);
    await page.until(`${title('No access yet')} && ${text('main')}.includes('Ask Dana Weiss to grant access.')`);
    assert.deepEqual(await page.evaluate(LINKS), [['Check again', null], ['Sign out', '/auth/logout']]);
    assert.deepEqual(await page.evaluate(FITS), []);
    await page.evaluate(`(document.querySelector('#app a[href="/auth/logout"]').click(), true)`);
    await page.until(title('Home'));
    await assertClean(page, origin);
  }
});
