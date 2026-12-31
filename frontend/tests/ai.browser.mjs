import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { startBrowser } from './support/browser.mjs';
import { assertClean, become, fill, press, read, siteWith, text, title } from './support/page-checks.mjs';

const TIMEOUT = { timeout: 120_000 };
const PHONE = { width: 375, height: 812 };
const DESKTOP = { width: 1280, height: 900 };
const FITS = `[document.documentElement, ...document.querySelectorAll('.page')].filter((item) => item.scrollWidth > item.clientWidth + 1).map((item) => item.className || 'window')`;

let browser;
let site;

before(async () => {
  browser = await startBrowser();
  site = siteWith(browser);
});
after(() => browser?.close());

test('everybody gets the command for their own program, and only an administrator the switch', TIMEOUT, async (t) => {
  for (const size of [DESKTOP, PHONE]) {
    const { page, origin } = await site(t, '/ai', 'company', size);

    await become(page, 'sofia', origin);
    await page.navigate(`${origin}/ai`);
    await page.until(`${title('Connect your AI')} && ${text('.command')}.includes('claude mcp add --transport http --client-id xgrc-ai --callback-port 8765 xgrc ${origin}/mcp')`);
    assert.equal(await page.evaluate(`document.querySelector('.page form') === null`), true);
    assert.doesNotMatch(await page.evaluate(text('.page')), /Client ID|How to set this up/, 'Only the administrator needs these');
    await page.evaluate(`(document.querySelector('input[value=vscode]').click(), true)`);
    await page.until(`${text('.command')}.includes('"clientId": "xgrc-ai"')`);
    await page.evaluate(`(document.querySelector('input[value=other]').click(), true)`);
    await page.until(`document.querySelector('.command') === null && ${text('main')}.includes('${origin}/mcp')`);
    assert.deepEqual(await page.evaluate(FITS), []);

    await become(page, 'kaan', origin);
    await page.navigate(`${origin}/ai`);
    await press(page, 'Turn off');
    await page.until(`${text('main')}.includes('AI programs can’t use XGRC.')`);
    await fill(page, { 'Client IDs': 'xgrc-ai xgrc-chat' });
    await press(page, 'Turn on');
    await page.until(`!!document.querySelector('.command') && ${text('.command')}.includes('--client-id xgrc-ai ')`);
    assert.deepEqual((await read(page, '/v1/ai-entrance')).clientIds, ['xgrc-ai', 'xgrc-chat']);
    assert.deepEqual(await page.evaluate(FITS), []);
    await press(page, 'How to set this up');
    await page.until(`location.pathname === '/guide/ai' && !!document.querySelector('.guide-text')`);
    await assertClean(page, origin);
  }
});

test('the lead corrects what an AI suggests and sends it, and a second person sees all of it at once', TIMEOUT, async (t) => {
  for (const size of [DESKTOP, PHONE]) {
    const { page, origin } = await site(t, '/links', 'company', size);

    await page.until(`${title('Suggested links')} && document.querySelectorAll('.suggested > li').length === 3`);
    assert.ok(await page.evaluate(`${text('.gaps')}.includes('The privacy criteria would fit')`));
    assert.ok(await page.evaluate(`${text('.suggested')}.includes('Dana Weiss (AI)')`));
    await page.evaluate(`(document.querySelectorAll('.suggested .quiet')[1].click(), true)`);
    await fill(page, { Reason: 'Only what is gone cannot leak' });
    await press(page, 'Select all');
    await page.until(`${text('.chosen-bar')}.includes('3 links selected')`);
    assert.deepEqual(await page.evaluate(FITS), []);
    await press(page, 'Send');
    await page.until(`document.querySelector('.chosen-bar') === null`);

    const { waiting } = await read(page, '/v1/proposals');
    const proposal = waiting.find(({ items }) => items.length === 3 && items.every(({ kind }) => kind === 'LINK'));

    assert.ok(proposal, JSON.stringify(waiting.map(({ items }) => items.map(({ kind }) => kind))));
    // Sending one of them again would replace the whole proposal.
    await page.until(`${text('.suggested')}.includes('Waits for approval')`);
    assert.equal(await page.evaluate(`document.querySelectorAll('.suggested :is(input, textarea)').length`), 0);

    // The link that an AI gives to the approver.
    await become(page, 'anna', origin);
    await page.navigate(`${origin}/approvals?proposal=${proposal.id}`);
    await page.until(`document.querySelector('.proposal[data-marked]')?.dataset.proposal === ${JSON.stringify(proposal.id)}`);
    assert.ok(await page.evaluate(`${text('.proposal[data-marked]')}.includes('Only what is gone cannot leak')`));
    assert.ok(await page.evaluate(`${text('.proposal[data-marked]')}.includes('Suggested byAI')`));
    await assertClean(page, origin);
  }
});

test('nobody else can send suggestions', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/links', 'company', DESKTOP);

  await become(page, 'oskar', origin);
  // An auditor sees no drafts, and no number without a list behind it.
  await page.navigate(`${origin}/frameworks`);
  await page.until(`${title('Frameworks')} && ${text('.page')}.includes('SOC 2')`);
  assert.doesNotMatch(await page.evaluate(text('.page')), /suggested/);
  assert.equal(await page.evaluate(`document.querySelector('.nav-count') === null`), true);
  await page.navigate(`${origin}/links`);
  await page.until(`${title('Suggested links')} && document.querySelector('.suggested') === null`);

  await become(page, 'anna', origin);
  await page.navigate(`${origin}/links`);
  await page.until(`document.querySelectorAll('.suggested > li').length === 3`);
  assert.equal(await page.evaluate(`document.querySelectorAll('.page :is(input, .suggested button, .gaps button)').length`), 0);
});
