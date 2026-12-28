import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { startBrowser } from './support/browser.mjs';
import { assertClean, become, card, confirmAll, DESKTOP, fill, giveReason, go, line, openLine, options, peek, pick, press, read, siteWith, text, title, write } from './support/page-checks.mjs';

const TIMEOUT = { timeout: 120_000 };
const [ENTER, ESCAPE, DOWN] = ['\uE007', '\uE00C', '\uE015'];
const JONAS = 'Left, still has access: GitHub, AWS';

let browser;
let site;

before(async () => {
  browser = await startBrowser();
  site = siteWith(browser);
});
after(() => browser?.close());

const section = (name) => `[...document.querySelectorAll('.page .section')].find((item) => item.querySelector('h2').textContent.startsWith(${JSON.stringify(name)}))`;
const names = (name) => `[...(${section(name)}?.querySelectorAll('.line-title') ?? [])].map((item) => item.textContent.trim())`;
/** One account in a list, by its name there. */
const account = (login) => `[...document.querySelectorAll('.page .accounts > li, .peek .accounts > li')].find((item) => item.textContent.includes(${JSON.stringify(login)}))`;
const pressAt = (page, login, button) => page.evaluate(`([...${account(login)}.querySelectorAll('button')].find((item) => item.textContent.startsWith(${JSON.stringify(button)})).click(), true)`);
/** The forms of the short look are not inside of the page. */
const answerWhy = (page, reason) =>
  page.evaluate(`(() => {
    const field = document.querySelector('.box form textarea');

    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(field, ${JSON.stringify(reason)});
    field.dispatchEvent(new Event('input', { bubbles: true }));

    return true;
  })()`);
const submit = (page) => page.evaluate(`(document.querySelector('.box form .button-main').click(), true)`);

test('who can still get in stands first, with a sentence, and one sees the places without reading', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/people');

  await page.until(`${names('Needs attention')}.length === 8`);
  assert.deepEqual((await page.evaluate(names('Needs attention'))).slice(0, 5), ['Jonas Lind', 'Hana Sato', 'Priya Nair', 'Ben Carter', 'Leo Martin']);
  assert.match(await page.evaluate(`${line('Jonas Lind')}.textContent`), new RegExp(JONAS));
  assert.deepEqual(await page.evaluate(`[...${line('Jonas Lind')}.querySelectorAll('.account-mark')].map((item) => [item.getAttribute('aria-label'), 'bad' in item.dataset, 'closed' in item.dataset])`), [
    ['Google, tinybarge.example: suspended', false, true],
    ['GitHub, tinybarge: open', true, false],
    ['AWS, 482915067733: open', true, false]
  ]);
  assert.equal(await page.evaluate(`${line('Emma Fischer')}.querySelector('.line-detail')?.textContent ?? ''`), '', 'Nothing is said about calm people');
  assert.equal(await page.evaluate(`[...document.querySelectorAll('.page .line-detail')].filter((item) => item.textContent.startsWith('Possible duplicate')).length`), 1, 'Two entries of one person are one question');
  assert.deepEqual(await page.evaluate(`[...document.querySelectorAll('.page .line-title')].map((item) => item.textContent).filter((name) => name.startsWith('Alex Kim'))`), ['Alex Kim alex.kim@tinybarge.example', 'Alex Kim a.kim@tinybarge.example']);
  assert.equal(await page.evaluate(`document.querySelector('.page details').open`), false, 'Whoever left properly does not take any room');

  await openLine(page, 'Jonas Lind');
  await page.until(`${peek('Jonas Lind')} && ${text('.peek .box')}.includes('A new password does not end sessions')`);
  await assertClean(page, origin);
});

test('the search and the filters find a person by an account, and the address keeps them', TIMEOUT, async (t) => {
  const { page } = await site(t, '/people?q=tbrandt');
  const found = `[...document.querySelectorAll('.page .line-title')].map((item) => item.textContent.trim())`;

  await page.until(`${found}.join() === 'Theo Brandt'`);
  await go(page, '/people');
  await press(page, 'No MFA');
  await page.until(`${found}.length === 3 && location.search === '?tab=factor'`);
  assert.deepEqual(await page.evaluate(found), ['Leo Martin', 'Sofia Reyes', 'Yusuf Demir']);
  await press(page, 'Left');
  await page.until(`${found}.join() === 'Jonas Lind,Name deleted, #3f21c09a,Marta Lopez'`);
});

test('five hundred people stay quick, and the search looks through all of them', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/people', 'large');

  await page.until(`document.querySelectorAll('.page .line').length > 60`);
  assert.ok((await page.evaluate(`document.querySelectorAll('.page .line').length`)) < 80);
  await go(page, '/people?q=.471@');
  await page.until(`document.querySelectorAll('.page .line').length === 1`);

  await go(page, '/new/system');
  // The form puts the cursor into its first field when it is ready.
  await page.until(`${title('New system')} && document.activeElement.tagName === 'INPUT'`);
  await write(page, 'Owner', 'eva');
  await page.until(`${options}.length === 7 && ${text('.picker-list')}.includes('33 more')`);
  await assertClean(page, origin);
});

test('one person marks that somebody left, and what is still open turns red at once', TIMEOUT, async (t) => {
  const { page } = await site(t, '/people/emma');

  await page.until(title('Emma Fischer'));
  await press(page, 'Mark as left');
  await page.until(`${text('.box')}.includes('Last working day')`);
  assert.equal(await page.evaluate(`document.querySelector('.box textarea') === null`), true, 'Nobody has to explain it');
  await fill(page, { 'Last working day': '2099-01-01' });
  await submit(page);
  await page.until(`${text('.box .problem')} === 'Select today or earlier'`);
  await fill(page, { 'Last working day': '2026-12-01' });
  await submit(page);
  await page.until(`${text('.box[data-tone=bad]')}.includes('Left, still has access: Google')`);
  assert.equal((await read(page, '/v1/people/emma')).summary.leftOn, '2026-12-01');
});

test('a closed account of somebody who works here needs a reason and a second person', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/people?peek=person:hana');

  await page.until(`${text('.peek .box')}.includes('Keycloak closed, Google open. Has this person left?')`);
  assert.equal(await page.evaluate(`[...document.querySelectorAll('.peek .section button')].some((item) => item.textContent === 'Mark as left')`), false, 'The question is asked once');
  await press(page, 'No, still works here');
  await page.until(`!!document.querySelector('.peek .box textarea')`);
  await submit(page);
  await page.until(`${text('.peek .box .problem')} === 'Required'`);
  await answerWhy(page, 'We moved this team to Google');
  await submit(page);
  await page.until(`${text('.peek .waiting-box')}.includes('We moved this team to Google')`);
  assert.equal(await page.evaluate(`[...document.querySelectorAll('.peek button')].some((item) => ['No, still works here', 'Assign account', 'Unassign'].some((name) => item.textContent.startsWith(name)))`), false, 'Nobody can ask twice');
  assert.match(await page.evaluate(`${line('Hana Sato')}.textContent`), /Has this person left/, 'Until the answer nothing changes');

  await become(page, 'anna', origin, '/approvals');
  await page.until(`${card('Hana Sato')}?.textContent.includes('Still works here. Other accounts may stay open')`);
  await confirmAll(page, origin);
  await page.navigate(`${origin}/people/hana`);
  await page.until(`${title('Hana Sato')} && document.querySelector('.page .box') === null`);
  await assertClean(page, origin);
});

test('one click says whose an account is, and the line goes', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/people?tab=accounts');
  const count = `document.querySelector('.tabs [aria-pressed=true] i')?.textContent`;

  await page.until(`${count} === '7' && ${account('jlind-work')}?.textContent.includes('left')`);
  await page.until(`${text('.page')}.includes('Incomplete:')`);
  assert.deepEqual(await page.evaluate(`[...${section('Unassigned accounts')}.querySelectorAll('.account-name b')].map((item) => item.textContent).slice(0, 2)`), ['jlind-work', 'contractor-ops'], 'Administrators stand first');
  await pressAt(page, 'emma-codes', 'Assign to Emma Fischer');
  await page.until(`!${account('emma-codes')} && ${count} === '6' && ${text('.toast')}.includes('Assigned to Emma Fischer')`);

  const { accounts } = (await read(page, '/v1/people/emma')).summary;

  assert.deepEqual(accounts.map(({ login, joined }) => [login, joined]), [['emma@tinybarge.example', 'FIRST'], ['emma-codes', 'BY_PERSON']]);
  await go(page, '/people/emma');
  await page.until(`${account('emma-codes')}?.textContent.includes('Assigned by Dana Weiss')`);
  await assertClean(page, origin);
});

test('an open account can belong to somebody who left, and the list says so', TIMEOUT, async (t) => {
  const { page } = await site(t, '/people?tab=accounts');

  await page.until(`!!${account('contractor-ops')}`);
  await pressAt(page, 'contractor-ops', 'Assign to a person');
  await page.until(`!!document.querySelector('.picker input')`);
  await write(page, 'Person', 'marta');
  await page.until(`${options}.join() === 'Marta Lopez marta@tinybarge.example left'`);
  await page.press(ENTER);
  await submit(page);
  await page.until(`!${account('contractor-ops')}`);
  assert.deepEqual((await read(page, '/v1/people/marta')).summary.attention, ['LEFT_BUT_OPEN']);
});

test('an account of a program needs a purpose, somebody who answers for it, and a second person', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/people?tab=accounts');

  await page.until(`!!${account('svc-import')}`);
  await pressAt(page, 'svc-import', 'Service or shared account');
  await page.until(`!!document.querySelector('.picker input')`);
  await fill(page, { 'Purpose': 'Imports orders' });
  await submit(page);
  await page.until(`${text('.picker .problem')} === 'Select one'`);
  await write(page, 'Owner', 'lucas');
  await page.until(`${options}.join() === 'Lucas Moreau lucas@tinybarge.example'`);
  await page.press(ENTER);
  await page.until(`document.querySelector('.picker input').value === 'Lucas Moreau' && !document.querySelector('.picker-list')`);
  assert.equal(await page.evaluate(`document.querySelector('.box textarea') === null`), true, 'The purpose is the reason');
  await submit(page);
  await page.until(`${account('svc-import')}?.textContent.includes('No reminder to close this account')`);

  await confirmAll(page, origin);
  await page.navigate(`${origin}/people?tab=accounts`);
  // Somebody who has never signed in is not asked, so nobody waits for them.
  await page.until(`${section('Service and shared accounts')}?.textContent.includes('Imports orders. Owner: Lucas Moreau')`);
  await assertClean(page, origin);
});

test('when the person who answers for an account leaves, one person chooses somebody else', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/people?tab=accounts');

  await page.until(`${section('Unassigned accounts')}?.textContent.includes('The mailbox for questions about orders. Jonas Lind has left')`);
  await pressAt(page, 'orders@', 'Assign new owner');
  await page.until(`!!document.querySelector('.picker input')`);
  await write(page, 'Owner', 'jonas');
  await page.until(`${text('.picker-list')} === 'No matches'`);
  await pick(page, 'Owner', 'Sofia');
  await submit(page);
  await page.until(`${section('Service and shared accounts')}?.textContent.includes('The mailbox for questions about orders. Owner: Sofia Reyes')`);
  assert.equal(await page.evaluate(`document.querySelector('.waiting-box') === null`), true);
  await assertClean(page, origin);
});

test('an account goes back to the list only with a reason and a second person', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/people/theo');

  await page.until(`!!${account('tbrandt')}`);
  assert.equal(await page.evaluate(`[...${account('theo@tinybarge')}.querySelectorAll('button')].length`), 0, 'The account that the person was found by stays');
  await pressAt(page, 'tbrandt', 'Unassign');
  await page.until(`${text('.box')}.includes('There is no reminder to close this account')`);
  await answerWhy(page, 'It was a mistake');
  await submit(page);
  await page.until(`${text('.waiting-box')}.includes('tbrandt')`);
  await confirmAll(page, origin);
  await page.navigate(`${origin}/people?tab=accounts`);
  await page.until(`!!${account('tbrandt')}`);
});

test('two entries become one person, and the second person reads who gets the account', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/people/elena-maps');

  await page.until(`${text('.box')}.includes('Possible duplicate of Elena Rossi')`);
  await press(page, 'Merge');
  await page.until(`${text('.box form')}.includes('All accounts move to Elena Rossi')`);
  await answerWhy(page, 'She worked in both companies');
  await submit(page);
  await page.until(`${text('.waiting-box')}.includes('Moves these accounts to Elena Rossi')`);

  await become(page, 'anna', origin, '/approvals');
  await page.until(`${card('E. Rossi')}?.textContent.includes('Moves these accounts to Elena Rossi')`);
  await confirmAll(page, origin);
  await page.navigate(`${origin}/people/elena`);
  await page.until(`document.querySelectorAll('.page .accounts > li').length === 2`);
});

test('two people who only look like one are told apart alone, and nobody asks again', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/people?peek=person:elena-maps');

  await page.until(`${text('.peek .box')}.includes('Possible duplicate of Elena Rossi')`);
  await press(page, 'Different people');
  await page.until(`${text('.toast')} === 'Suggestion removed' && document.querySelector('.peek .box') === null`);
  await page.until(`!(${names('Needs attention')}).includes('E. Rossi') && !${text('.page')}.includes('Possible duplicate')`);
  await go(page, '/people/elena');
  await page.until(`${title('Elena Rossi')} && document.querySelectorAll('.page .accounts > li').length === 1`);
  assert.equal(await page.evaluate(`document.querySelector('.page .box') === null`), true, 'The other entry does not ask either');
  await assertClean(page, origin);
});

test('an exact number leaves only one answer', TIMEOUT, async (t) => {
  const { page } = await site(t, '/people');

  await page.evaluate(`(() => {
    const send = window.fetch;

    window.fetch = async (...request) => {
      const answer = await send(...request);

      if (!String(request[0]).endsWith('/v1/people/elena-maps')) return answer;

      return new Response((await answer.text()).replace('SAME_EMAIL', 'SAME_ACCOUNT'), { status: 200, headers: { 'Content-Type': 'application/json' } });
    };

    return true;
  })()`);
  await go(page, '/people/elena-maps');
  await page.until(`${text('.page .box')}.includes('Linked accounts.')`);
  assert.deepEqual(await page.evaluate(`[...document.querySelectorAll('.page .box button')].map((item) => item.textContent)`), ['Merge']);
});

test('somebody else is found for one person from the short look, and the busy entry stays', TIMEOUT, async (t) => {
  const { page } = await site(t, '/people?peek=person:theo');

  await page.until(peek('Theo Brandt'));
  await press(page, 'Merge duplicate');
  await page.until(`!!document.querySelector('.peek .picker')`);
  await write(page, 'Duplicate of', 'Leo');
  await page.until(`${options}.length === 1`);
  assert.equal(await page.evaluate(`document.querySelector('.picker-list [role=option]').dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }))`), false, 'The cursor stays in the field, so the list is still there for the click');
  await page.press(ESCAPE);
  await page.until(`!document.querySelector('.picker-list')`);
  assert.equal(await page.evaluate(`!!document.querySelector('.peek .picker')`), true, 'Only the list closes, and not the form or the short look');
  await pick(page, 'Duplicate of', 'Leo');
  await page.until(`${text('.peek .box')}.includes('All accounts move to Theo Brandt')`);
  await pick(page, 'Duplicate of', 'Mira');
  await answerWhy(page, 'x');
  await submit(page);
  await page.until(`${text('.peek .box')}.includes('Transfer it first')`);
});

test('before a name is deleted one reads what stays, and afterwards only a number is left', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/people/marta');

  await page.until(title('Marta Lopez'));
  await press(page, 'Delete name');
  await page.until(`${text('.box')}.includes('permanently') && ${text('.box')}.includes('the name in decisions that this person made')`);
  await answerWhy(page, 'Marta asked for it');
  await submit(page);
  await page.until(`${text('.waiting-box')}.includes('Deletes the name and address permanently')`);
  await confirmAll(page, origin);
  await page.navigate(`${origin}/people/marta`);
  await page.until(title('Name deleted, #957b519c'));
  assert.doesNotMatch(await page.evaluate(text('.page')), /Marta|marta@|Actions/);
});

test('namesakes are told apart by the address, and whoever sees no address is sent to the lead', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/new/system');

  // The form puts the cursor into its first field when it is ready.
  await page.until(`${title('New system')} && document.activeElement.tagName === 'INPUT'`);
  await write(page, 'Owner', 'Alex Kim');
  await page.until(`${options}.length === 2 && ${text('.picker .hint')} === 'Two people have this name. Select one.'`);
  await page.press(DOWN);
  await page.press(ENTER);
  await page.until(`${text('.picker .hint')} === 'Alex Kim, a.kim@tinybarge.example has to accept'`);
  await write(page, 'Owner', 'Jonas');
  await page.until(`${text('.picker-list')} === 'No matches'`);
  await page.press(ESCAPE);
  await page.until(`!document.querySelector('.picker-list')`);

  await become(page, 'theo', origin, '/systems/shop');
  await press(page, 'Transfer ownership');
  await page.until(`!!document.querySelector('.picker input')`);
  await write(page, 'New owner', 'alex kim');
  await page.until(`${text('.picker .hint')} === 'Two people have this name. Ask the security lead, who sees the email.'`);
  assert.doesNotMatch(await page.evaluate(text('.picker')), /@/);
  await assertClean(page, origin);
});

test('the first person without a sign-in is led to it, and the settings have the server and the provider', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/people', 'empty');

  await page.until(`${text('.box')}.includes('Company sign-in not connected')`);
  assert.equal(await page.evaluate(`document.querySelector('.filter') === null`), true, 'There is nothing to filter');
  await press(page, 'Connect');
  await page.until(`${title('Company sign-in')} && document.querySelectorAll('.choice').length === 4`);
  await press(page, 'Microsoft Entra');
  await page.until(`document.querySelectorAll('.step').length === 4 && ${text('.command')}.includes('collector-entra.key xgrc-collector-directory enroll ${origin}')`);
  await press(page, 'Download invite.txt');
  await page.until(`location.search === '?tab=microsoft'`);
  assert.equal((await read(page, '/v1/invitations'))[0].kind, 'directory');

  await page.until(`${text('.steps')}.includes('Reads ')`);
  await press(page, 'Send for approval');
  await page.until(`!!document.querySelector('.waiting-box')`);
  await press(page, 'Approve my own change');
  await giveReason(page, 'Reason for approving', 'There is only me');
  await page.until(`${text('.steps')}.includes('2 people found') && ${text('.steps')}.includes('without a person')`);
  await press(page, 'Assign accounts');
  await page.until(`location.search === '?tab=accounts' && !!${account('maps-sync')}`);
  await assertClean(page, origin);
});

test('whoever only reads sees every account and no button that changes one', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/', 'company', DESKTOP);

  for (const person of ['anna', 'oskar'])
    for (const path of ['/people/jonas', '/people/hana', '/people?tab=accounts']) {
      await become(page, person, origin, path);
      await page.until(`document.querySelectorAll('.accounts > li').length > 1`);
      assert.deepEqual(await page.evaluate(`[...document.querySelectorAll('.page .accounts button, .page .box button, .page .section .buttons button')].map((item) => item.textContent)`), [], `${path} for ${person}`);
    }
});
