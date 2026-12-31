import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { startBrowser } from './support/browser.mjs';
import { assertClean, become, change, choose, confirmAll, fact, fill, line, openLine, press, read, send, siteWith, text, title } from './support/page-checks.mjs';

const TIMEOUT = { timeout: 120_000 };
const PHONE = { width: 390, height: 844 };
const [TAB, ENTER, COMMAND] = ['\uE004', '\uE007', '\uE03D'];
const OPEN = '/incidents/inc-3';
const RULES = '/incidents?tab=rules';
/** One white square, as a program for screenshots makes it. */
const PICTURE = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==';

let browser;
let site;

before(async () => {
  browser = await startBrowser();
  site = siteWith(browser);
});
after(() => browser?.close());

const next = text('.incident-next h2');
const problem = text('.page [role=alert]');
const incident = (page, id = 'inc-3') => read(page, `/v1/incidents/${id}`);
/** Clicks a button only inside one part of the page. */
const pressAt = (page, place, name) =>
  page.evaluate(`([...document.querySelectorAll(${JSON.stringify(`${place} button`)})].find((item) => item.textContent.trim().startsWith(${JSON.stringify(name)})).click(), true)`);

/** Gives a file to the first field for files, as the clipboard, the mouse or the window of the system does. */
const give = (page, how, { name, type, content, base64 = false }) =>
  page.evaluate(`(() => {
    const bytes = ${base64} ? Uint8Array.from(atob(${JSON.stringify(content)}), (letter) => letter.charCodeAt(0)) : ${JSON.stringify(content)};
    const data = new DataTransfer();
    const field = document.querySelector('.file-field');

    data.items.add(new File([bytes], ${JSON.stringify(name)}, { type: ${JSON.stringify(type)} }));

    if (${JSON.stringify(how)} === 'paste') {
      const paste = new ClipboardEvent('paste', { bubbles: true, cancelable: true });

      // Firefox leaves files out of an event that a page makes by itself.
      Object.defineProperty(paste, 'clipboardData', { value: data });
      field.closest('form').querySelector('input, textarea').dispatchEvent(paste);
    }
    if (${JSON.stringify(how)} === 'drop') field.dispatchEvent(new DragEvent('drop', { dataTransfer: data, bubbles: true, cancelable: true }));
    if (${JSON.stringify(how)} === 'choose') {
      const picker = field.querySelector('input[type=file]');

      picker.files = data.files;
      picker.dispatchEvent(new Event('change', { bubbles: true }));
    }

    return true;
  })()`);

const stored = `[...document.querySelectorAll('.file-stored')].map((item) => item.textContent)`;

test('a report needs one sentence and one key, also from an employee without anything', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/');

  await become(page, 'sofia', origin);
  await page.evaluate(`(document.querySelector('.nav-report').click(), true)`);
  await page.until(`document.activeElement?.tagName === 'INPUT' && location.pathname === '/incidents/report'`);
  await page.type('Laptop stolen on the train');
  await page.press(ENTER);
  await page.until(title('Laptop stolen on the train'));

  // Whoever only reported it sees that it arrived, and no more.
  assert.match(await page.evaluate(text('.page .top')), /New report.*Reported by Sofia Reyes/);
  assert.equal(await page.evaluate(`document.querySelectorAll('.facts, .timeline, .incident-now').length`), 0);
  assert.equal((await incident(page, 'inc-4')).limited, true);

  // The person who runs security finds it right behind the running clocks, before everything else.
  await become(page, 'dana', origin);
  await page.until(`[...document.querySelectorAll('.work-lines .line-title')].findIndex((item) => item.textContent.endsWith('Laptop stolen on the train')) === 2`);
  await openLine(page, 'Laptop stolen on the train');
  await page.until(`${next} === 'Is it an incident?'`);
  await assertClean(page, origin);
});

test('a time in the future, an empty sentence and a lost page are no reports', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/incidents/report');

  await press(page, 'Report');
  await page.until(`${problem} === 'Required'`);
  await choose(page, { 'When was it noticed?': 'Earlier' });
  await page.until(`!!document.querySelector('input[type=datetime-local]')`);
  await fill(page, { 'What happened?': 'A server answers strangely', Noticed: '2199-01-01T10:00' });
  await press(page, 'Report');
  await page.until(`${problem} === 'Select a time that has passed'`);

  // The input is still there after a new sign-in.
  await page.navigate(`${origin}/incidents/report`);
  await page.until(`document.querySelector('.page input')?.value === 'A server answers strangely'`);
  await fill(page, { Noticed: '2026-01-05T09:30' });
  await press(page, 'Report');
  await page.until(title('A server answers strangely'));
  assert.equal((await incident(page, 'inc-4')).times.noticed, await page.evaluate(`new Date('2026-01-05T09:30').toISOString()`));
  await assertClean(page, origin);
});

test('a screenshot is shown large before it leaves the computer', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/incidents/report');

  await page.until(`!!document.querySelector('.file-field')`);
  await give(page, 'paste', { name: 'image.png', type: 'image/png', content: PICTURE, base64: true });
  await page.until(`document.querySelector('.file-look img')?.naturalWidth === 1`);
  assert.match(await page.evaluate(text('.file-look')), /No passwords or customer data visible/);
  assert.equal(page.requests().filter(({ url }) => url.includes('evidence-files')).length, 0);

  // A report without the picture would look complete.
  await fill(page, { 'What happened?': 'Somebody else is in our console' });
  await press(page, 'Report');
  await page.until(`${problem} === 'Upload or cancel the file first'`);
  await pressAt(page, '.file-look', 'Cancel');
  await page.until(`!document.querySelector('.file-look')`);
  await give(page, 'drop', { name: 'console.png', type: 'image/png', content: PICTURE, base64: true });
  await page.until(`!!document.querySelector('.file-look')`);
  await pressAt(page, '.file-look', 'Upload');
  await page.until(`${stored}[0]?.startsWith('console.png')`);
  await press(page, 'Report');
  await page.until(title('Somebody else is in our console'));
  await page.until(`document.querySelector('.timeline .file-link')?.textContent.startsWith('console.png')`);

  const [{ file }] = (await incident(page, 'inc-4')).timeline[0].proofs;

  assert.equal(file.mediaType, 'image/png');
  await assertClean(page, origin);
});

test('a file with a key is refused with its line and never with the key', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/tasks/access-review');
  const key = `AKIA${'X'.repeat(16)}`;

  await become(page, 'theo', origin, '/tasks/access-review');
  await press(page, 'Record result');
  await page.until(`!!document.querySelector('.file-field')`);
  await give(page, 'choose', { name: 'export.csv', type: 'text/csv', content: `user,key\nanna,none\ntheo,${key}\n` });
  await page.until(`${problem}.includes('Line 3 contains a key or password')`);
  assert.doesNotMatch(await page.evaluate(`document.body.innerText`), /AKIA/);

  await give(page, 'choose', { name: 'page.svg', type: '', content: 'AAEC', base64: true });
  await page.until(`${problem}.includes('Only PDF, PNG, JPEG')`);

  // Without a file and without a link there is no proof.
  await fill(page, { Result: 'Everything is right' });
  await pressAt(page, '.box form', 'Record result');
  await page.until(`${problem} === 'Add a file or a link'`);
  await give(page, 'choose', { name: 'accounts.csv', type: 'text/csv', content: 'user\nanna\n' });
  await page.until(`${stored}[0]?.startsWith('accounts.csv')`);
  await give(page, 'choose', { name: 'groups.csv', type: 'text/csv', content: 'group\nadmins\n' });
  await page.until(`${stored}.length === 2`);
  await pressAt(page, '.box form', 'Record result');
  await page.until(`document.querySelectorAll('.history .file-link').length === 2`);
  await assertClean(page, origin);
});

test('whoever writes on while a file is on its way loses nothing', TIMEOUT, async (t) => {
  const slow = async ({ url }) => url.startsWith('/v1/evidence-files') && new Promise((resolve) => setTimeout(resolve, 2_500));
  const { page, origin } = await site(t, '/tasks/people-checklist', 'company', undefined, slow);

  await press(page, 'Record result');
  await page.until(`!!document.querySelector('.file-field')`);

  for (const name of ['joined.csv', 'left.csv']) {
    await give(page, 'paste', { name, type: 'text/csv', content: `name\n${name}\n` });
    await page.until(`!!document.querySelector('.file-field .share')`);
    await fill(page, { Result: `Written during ${name}` });
    await page.until(`${stored}.some((item) => item.startsWith('${name}'))`);
    assert.equal(await page.evaluate(`document.querySelector('.box textarea').value`), `Written during ${name}`);
  }

  assert.equal(await page.evaluate(`${stored}.length`), 2);
  await assertClean(page, origin);
});

test('an open incident says what to do next, until it is closed', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, OPEN);

  await page.until(`${next} === 'Stop it from spreading'`);

  // Everything that somebody needs at night is on the first screen.
  const bottom = await page.evaluate(`Math.max(...[...document.querySelectorAll('.incident-now .button-main, .clock-time')].map((item) => item.getBoundingClientRect().bottom))`);

  assert.ok(bottom < 900, `${bottom}`);
  assert.match(await page.evaluate(text('.clock-time')), /^6[67] h.* left$/);

  await pressAt(page, '.incident-next', 'It is contained');

  for (const whom of ['GDPR: report to the authority', 'GDPR: notify customers as a processor', 'GDPR: notify affected people']) {
    await page.until(`${next} === '${whom}'`);
    await pressAt(page, '.incident-next', 'Told');
    await page.until(`!!document.querySelector('.incident-next form')`);
    await fill(page, { 'Or a link': `https://mail.example/${whom.length}` });
    await pressAt(page, '.incident-next', 'Save');
  }

  await page.until(`${next} === 'Write down cause and lessons'`);
  await fill(page, { Cause: 'The release opened the folder', Lessons: 'An alert for open folders' });
  await pressAt(page, '.incident-next', 'Save');
  await page.until(`${next} === 'Prevent it next time'`);
  await fill(page, { 'What will be improved?': 'Alert for every open folder' });
  await pressAt(page, '.incident-next', 'Add improvement');
  await page.until(`${next} === 'Close the incident'`);
  await pressAt(page, '.incident-next', 'Close incident');

  // This level needs two people, and the server is the one who knows it.
  await page.until(`!!document.querySelector('.incident-next textarea')`);
  await fill(page, { Reason: 'Everybody was told and the folder is closed' });
  await pressAt(page, '.incident-next', 'Close incident');
  await page.until(`!!document.querySelector('.waiting-box') && !document.querySelector('.incident-next')`);
  assert.equal((await incident(page)).summary.state, 'RECOVERED');
  await confirmAll(page, origin);
  await page.navigate(origin + OPEN);
  await page.until(`${text('.page .top')}.includes('Closed, High')`);

  const { corrections, timeline } = await incident(page);

  assert.deepEqual(corrections.map(({ title: name, intervalMonths }) => [name, intervalMonths]), [['Alert for every open folder', null]]);
  assert.ok(timeline.length > 8);

  // The reason for the second person says what it was for.
  await page.until(`[...document.querySelectorAll('.timeline > li')].some((item) => /Asked to close, approved.*Everybody was told and the folder is closed/.test(item.textContent))`);
  await page.until(`${text('.incident-clocks > .dim')} === 'Who was told'`);
  await assertClean(page, origin);
});

test('what is missing before the end leads to its field', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, OPEN);

  await page.until(`!!document.querySelector('.incident-now')`);
  await press(page, 'Close incident');
  await page.until(`document.querySelectorAll('.box .bullets button').length === 5`);
  await press(page, 'Time when it was contained');
  await page.until(`document.activeElement?.type === 'datetime-local'`);
  await press(page, 'Close incident');
  await page.until(`document.querySelectorAll('.box .bullets button').length === 5`);
  await press(page, 'Who was told');
  await page.until(`!!document.querySelector('.incident-clocks form')`);
  await assertClean(page, origin);
});

test('the times keep their order, and nothing works again that never stopped', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, OPEN);
  const moments = `[...document.querySelectorAll('.moments > li')].map((item) => item.textContent)`;

  await page.until(`${moments}.length === 4`);
  assert.ok(!(await page.evaluate(moments)).some((item) => item.startsWith('Working again')));

  // Lost data is no step of the work, so it stands below, and quietly while nothing was down.
  assert.equal(await page.evaluate(text('.data-loss')), 'Data was lost');
  await pressAt(page, '.moments', 'Began');
  await page.until(`!!document.querySelector('input[type=datetime-local]')`);
  await pressAt(page, '.moment-field', 'Now');
  await pressAt(page, '.box form', 'Save');
  await page.until(`${problem} === '"Began" must be before "Noticed"'`);
  await fill(page, { Began: '2026-01-05T09:30' });
  await pressAt(page, '.box form', 'Save');
  await page.until(`${text('.durations')}.includes('Time to detect')`);
  await pressAt(page, '.moments', 'Service down');
  await page.until(`!!document.querySelector('input[type=datetime-local]')`);
  await fill(page, { 'Service down': '2026-01-05T09:40' });
  await pressAt(page, '.box form', 'Save');
  await page.until(`${moments}.some((item) => item.startsWith('Working again'))`);

  // Nobody knows it after all.
  await pressAt(page, '.moments', 'Began');
  await page.until(`!!document.querySelector('.moment-field')`);
  await pressAt(page, '.moment-field', 'Not known');
  await pressAt(page, '.box form', 'Save');
  await page.until(`!${text('.durations')}.includes('Time to detect')`);
  await assertClean(page, origin);
});

test('a note is written without a mouse, and the field is empty again', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, OPEN);

  await page.until(`!!document.querySelector('.note-form textarea')`);
  await page.evaluate(`(document.querySelector('.note-form textarea').focus(), true)`);
  await page.type('The folder is closed');
  await page.chord(COMMAND, ENTER);
  await page.until(`document.querySelector('.timeline .written')?.textContent === 'The folder is closed' && document.querySelector('.note-form textarea').value === ''`);

  // What nobody has sent yet survives a reload.
  await page.evaluate(`(document.querySelector('.note-form textarea').focus(), true)`);
  await page.type('Half a sentence');
  await page.until(`JSON.stringify(sessionStorage).includes('Half a sentence')`);
  await page.navigate(origin + OPEN);
  await page.until(`document.querySelector('.note-form textarea')?.value === 'Half a sentence'`);
  await page.press(TAB);
  await assertClean(page, origin);
});

test('the keyboard alone goes from one step to the next', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, OPEN);

  await page.until(`${next} === 'Stop it from spreading'`);
  await page.evaluate(`(document.querySelector('.incident-next .button-main').focus(), true)`);
  await page.press(ENTER);
  await page.until(`document.activeElement?.textContent.trim() === 'GDPR: report to the authority' && document.activeElement.tagName === 'H2'`);
  await page.press(TAB, ENTER);
  await page.until(`document.activeElement?.type === 'datetime-local'`);
  await page.evaluate(`(document.querySelector('.incident-next form .field:last-child input').focus(), true)`);
  await page.type('https://mail.example/1');
  await page.chord(COMMAND, ENTER);
  await page.until(`document.activeElement?.textContent.trim() === 'GDPR: notify customers as a processor'`);
  await assertClean(page, origin);
});

test('not telling somebody and a milder level wait for a second person', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, OPEN);

  await page.until(`!!document.querySelector('.incident-clocks')`);
  await pressAt(page, '.duties > li:nth-child(3)', 'Do not tell');
  await page.until(`!!document.querySelector('.duties form textarea')`);
  await fill(page, { 'Why are they not told?': 'The files were encrypted' });
  await pressAt(page, '.duties form', 'Do not tell');
  await page.until(`${text('.duties > li:nth-child(3)')}.includes('Waiting for ') && !!document.querySelector('.page > .waiting-box')`);
  assert.equal((await incident(page)).duties.filter(({ decision }) => decision).length, 0);

  await change(page, 'Severity');
  await page.until(`!!${fact('Severity')}.querySelector('form')`);
  await page.until(`document.querySelectorAll('.fact form [type=radio]').length === 3`);
  await choose(page, { Severity: 'Low' });
  await pressAt(page, '.fact form', 'Save');
  await page.until(`!!document.querySelector('.fact form textarea')`);
  await fill(page, { Reason: 'Nobody has opened the files' });
  await pressAt(page, '.fact form', 'Save');
  await page.until(`${text('.page > .waiting-box')}.includes('Lower severity')`);
  assert.equal((await incident(page)).summary.severity.name, 'High');

  await page.until(`[...document.querySelectorAll('.timeline > li')].some((item) => /Asked not to tell: GDPR: notify affected people, withdrawn.*The files were encrypted/.test(item.textContent))`);
  await page.until(`[...document.querySelectorAll('.timeline > li')].some((item) => /Asked for a lower severity, waiting for approval.*Nobody has opened the files/.test(item.textContent))`);

  // An approval that is pending never hides the most urgent thing.
  assert.equal(await page.evaluate(next), 'Stop it from spreading');
  await assertClean(page, origin);
});

test('a report is decided once, and what was none stays readable', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/incidents/report');

  await page.until(`!!document.querySelector('.page input')`);
  await fill(page, { 'What happened?': 'Strange noise in the office' });
  await press(page, 'Report');
  await page.until(`${next} === 'Is it an incident?'`);
  await choose(page, { 'Is it an incident?': 'Yes' });
  await page.until(`document.querySelectorAll('.incident-next fieldset').length > 2`);
  await pressAt(page, '.incident-next', 'Save');
  await page.until(`${problem} === 'Select one'`);
  await choose(page, { 'Is it an incident?': 'No' });
  await page.until(`document.querySelectorAll('.incident-next fieldset').length === 1`);
  await fill(page, { 'Why is it not an incident?': 'The coffee machine' });
  await pressAt(page, '.incident-next', 'Save');
  await page.until(`!!document.querySelector('.incident-next textarea[aria-describedby]') || !!document.querySelector('.waiting-box')`);

  // Nobody has said yet whether personal data is affected, so one person is not enough.
  await page.until(`!!document.querySelector('.waiting-box')`);
  await confirmAll(page, origin);
  await page.navigate(`${origin}/incidents?tab=dismissed`);
  await page.until(`!!${line('Strange noise in the office')}`);
  assert.match(await page.evaluate(`${line('Strange noise in the office')}.textContent`), /The coffee machine.*Dana Weiss/);
  assert.equal((await read(page, '/v1/incidents')).incidents.some(({ id }) => id === 'inc-4'), false);
  await assertClean(page, origin);
});

test('it is too early to say that an improvement worked, and never too early to say that it did not', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, OPEN);
  const { revision } = await incident(page);
  const day = (days) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);

  await send(page, 'POST', '/v1/incidents/inc-3/corrections', { revision, tasks: [{ title: 'Alert for open folders', owner: { personId: 'dana', name: 'Dana Weiss' }, dueBy: day(20) }] });
  await send(page, 'POST', '/v1/tasks/correction-2/completions', { revision: 1, result: 'Turned on', proofs: [{ location: 'Drive', fileHash: null }], nextBy: null, checkOn: day(30), restores: [] });
  await page.navigate(`${origin}/tasks/correction-2`);
  await page.until(`${text('.page .box')}.startsWith('Check on ')`);
  assert.deepEqual(await page.evaluate(`[...document.querySelectorAll('.page .box button')].map((item) => item.textContent)`), ['It did not work']);
  await assertClean(page, origin);
});

test('an improvement that did not work is followed by another one', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/tasks/correction-1');

  await page.until(`${text('.page .box')}.includes('Did it work?')`);
  assert.doesNotMatch(await page.evaluate(text('.page')), /Next due|Stop this task/);
  await press(page, 'It did not work');
  await page.until(`!!document.querySelector('.page .box form')`);
  await fill(page, { 'What will be done instead?': 'Let a program go back by itself' });
  await press(page, 'Add improvement');
  await page.until(`${text('.history')}.includes('Did not work, checked by Dana Weiss')`);

  const { corrections } = await incident(page, 'inc-1');

  assert.deepEqual(corrections.map(({ title: name, state }) => [name, state]), [['Try going back to the last version in every release', 'DONE'], ['Let a program go back by itself', 'PLANNED']]);
  await assertClean(page, origin);
});

test('a text goes for good only with a second person, and says when', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, OPEN);

  await page.until(`!!document.querySelector('details summary')`);
  await page.evaluate(`([...document.querySelectorAll('.page summary')].find((item) => item.textContent === 'Delete content for good').click(), true)`);
  await pressAt(page, '.erasable > li:has(.erasable-words)', 'Delete Title');
  await page.until(`!!document.querySelector('.erasable form')`);
  await fill(page, { Reason: 'It names a customer' });
  await pressAt(page, '.erasable form', 'Delete');
  await page.until(`!document.querySelector('.erasable form')`);
  assert.equal((await incident(page)).summary.title.text, 'Invoices of customers were open to everybody');
  await confirmAll(page, origin);
  await page.navigate(origin + OPEN);
  await page.until(`document.querySelector('h1').textContent.startsWith('Deleted on request on ')`);

  // The rest can still be changed, and the title stays gone.
  await change(page, 'Severity');
  await page.until(`!!${fact('Severity')}.querySelector('form')`);
  await pressAt(page, '.fact form', 'Save');
  await page.until(`!document.querySelector('.fact form')`);
  assert.equal((await incident(page)).summary.title.text, null);
  await assertClean(page, origin);
});

test('an open page does not bring an erased text back', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, OPEN);
  const { description } = await incident(page);

  await page.until(`!!${fact('Details')}`);
  await change(page, 'Details');
  await page.until(`!!${fact('Details')}.querySelector('textarea')`);
  await fill(page, { Title: 'Invoices were open' });
  await send(page, 'POST', `/v1/private-texts/${description.digest}/erasure`, { reason: 'It names a customer' });
  await confirmAll(page, origin);
  await pressAt(page, '.fact form', 'Save');
  await page.until(`${fact('Details')}.textContent.includes('Deleted on request') && !document.querySelector('.fact form')`);
  assert.equal(await page.evaluate(text('.toast')), 'A text of this incident was deleted');

  // The form starts without it, and other values can be saved again.
  await change(page, 'Details');
  await page.until(`!!${fact('Details')}.querySelector('textarea')`);
  assert.equal(await page.evaluate(`${fact('Details')}.querySelector('textarea').value`), '');
  await fill(page, { Title: 'Invoices were open' });
  await pressAt(page, '.fact form', 'Save');
  await page.until(title('Invoices were open'));
  assert.equal((await incident(page)).description.text, null);
  await assertClean(page, origin);
});

test('nobody is sure that data is affected before somebody noticed the incident', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, OPEN);

  await page.until(`!!${fact('Personal data')}`);
  await change(page, 'Personal data');
  await page.until(`!!${fact('Personal data')}.querySelector('input[type=datetime-local]')`);
  await fill(page, { 'Known since': '2026-01-05T09:30' });
  await pressAt(page, '.fact form', 'Save');
  await page.until(`${problem} === '"Noticed" must be before "Known since"'`);
  await assertClean(page, origin);
});

test('stricter rules hold at once, and weaker ones wait', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, RULES);
  const rule = async (id) => (await read(page, '/v1/incident-rules')).duties.find((duty) => duty.id === id);

  await page.until(`document.querySelectorAll('.duty-rules .line').length === 9`);
  await press(page, 'Turn on NIS2: early warning');
  await page.until(`!!document.querySelector('.duty-rules form')`);
  await pressAt(page, '.duty-rules form', 'Turn on');
  await page.until(`!document.querySelector('.duty-rules form')`);
  assert.equal((await rule('nis2-early-warning')).inUse, true);
  await page.until(`[...document.querySelectorAll('.duty-rules button')].some((item) => item.textContent === 'Turn off NIS2: early warning')`);

  await press(page, 'Edit GDPR: report to the authority');
  await page.until(`!!document.querySelector('.duty-rules form')`);
  await fill(page, { Hours: '96' });
  await pressAt(page, '.duty-rules form', 'Save');
  await page.until(`!!document.querySelector('.duty-rules form textarea')`);
  await fill(page, { Reason: 'Our lawyer says so' });
  await pressAt(page, '.duty-rules form', 'Save');
  await page.until(`!!document.querySelector('.waiting-box')`);
  assert.equal((await rule('gdpr-authority')).minutes, 72 * 60);
  await assertClean(page, origin);
});

test('after a jump of the clock nothing is deleted until the lead says that the date is right', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/', 'clock');

  await page.until(`${text('main')}.includes('Check the clock of the server')`);
  await page.navigate(origin + RULES);
  await page.until(`!!document.querySelector('.box[data-tone="ask"]')`);

  const { clock } = await read(page, '/v1/retention');
  const year = clock.clock.slice(0, 4);

  assert.ok((await page.evaluate(text('.box[data-tone="ask"]'))).includes(year), 'The year shows at once that the clock is wrong');
  await page.evaluate(`[...document.querySelectorAll('button')].find((button) => /^Yes, it is .*${year}$/.test(button.textContent)).click()`);
  await page.until(`!document.querySelector('.box[data-tone="ask"]')`);
  assert.equal((await read(page, '/v1/retention')).clock, null);
  await assertClean(page, origin);
});

test('content stays longer at once and shorter only with a second person', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, RULES);
  const kept = async () => (await read(page, '/v1/retention')).files;
  const set = async (months) => {
    await change(page, 'Files and results');
    await page.until(`!!${fact('Files and results')}.querySelector('form')`);
    await fill(page, { Months: months });
    await pressAt(page, '.fact form', 'Save');
  };

  await page.until(`!!${fact('Files and results')}`);
  await set('5');
  await page.until(`${problem} === '12 to 120 months'`);
  await pressAt(page, '.fact form', 'Cancel');
  await set('60');
  await page.until(`${fact('Files and results')}.textContent.includes('5 years')`);
  await set('24');
  await page.until(`!!document.querySelector('.fact form textarea')`);
  await fill(page, { Reason: 'We need the space' });
  await pressAt(page, '.fact form', 'Save');
  await page.until(`!!document.querySelector('.waiting-box')`);
  assert.equal(await kept(), 60);

  // Stopping the deletion is for one person, and ending that is for two.
  await press(page, 'Put on hold');
  await page.until(`!!document.querySelector('.page .box form')`);
  await fill(page, { Reason: 'Dispute with a customer' });
  await press(page, 'Put on hold');
  await page.until(`${text('.holds')}.includes('Dispute with a customer')`);
  await press(page, 'End hold Dispute with a customer');
  await page.until(`!!document.querySelector('.holds form')`);
  await fill(page, { 'Why can it end?': 'It is settled' });
  await pressAt(page, '.holds form', 'End hold');
  await page.until(`!!document.querySelector('.holds .waiting-box')`);
  assert.equal((await read(page, '/v1/holds'))[0].endedAt, null);
  await assertClean(page, origin);
});

test('a company without incidents confirms that for a period that is over', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/incidents', 'quiet');

  await page.until(`${text('.page')}.includes('No incidents.')`);
  await press(page, 'Confirm a period');
  await page.until(`!!document.querySelector('.box .facts')`);
  await fill(page, { 'Reported from': '2020-01-01' });
  await page.until(`!document.querySelector('.box .facts')`);
  await press(page, 'Confirm');
  await page.until(`${problem}.startsWith('The records start on ')`);
  await fill(page, { 'Reported from': `${new Date(Date.now() - 86_400_000).getUTCFullYear()}-01-01`, Until: new Date().toISOString().slice(0, 10) });
  await page.until(`!document.querySelector('.box .facts')`);
  await press(page, 'Confirm');
  await page.until(`${problem} === 'Select a day before today'`);
  await fill(page, { Until: new Date(Date.now() - 86_400_000).toISOString().slice(0, 10) });
  await page.until(`!!document.querySelector('.box .facts')`);
  assert.doesNotMatch(await page.evaluate(text('.page .box')), /only your word/);

  // Two days on which nothing was watched prove nothing.
  const day = (days) => new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);

  await fill(page, { 'Reported from': day(2), Until: day(1) });
  await page.until(`${text('.page .box')}.includes('No source was connected on these days. The confirmation is only your word.')`);
  await press(page, 'Confirm no incidents');
  await page.until(`${text('.section .line')}.includes('No incidents reported') && !document.querySelector('.box .facts')`);
  assert.equal((await read(page, '/v1/incident-statements')).length, 1);
  await assertClean(page, origin);
});

test('a list that has changed since somebody looked at it is not confirmed', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/incidents');
  const { revision } = await incident(page, 'inc-1');

  await page.until(`!!document.querySelector('.section h2')`);
  await press(page, 'Confirm a period');
  await page.until(`!!document.querySelector('.box .facts')`);
  await send(page, 'POST', '/v1/incidents/inc-1/reopening', { revision, reason: 'It happened again' });
  await pressAt(page, '.box form', 'Confirm');
  await page.until(`${problem}.includes('The list has changed in the meantime')`);
  assert.equal((await read(page, '/v1/incident-statements')).length, 0);

  // The page has read the new list by itself.
  await page.until(`performance.getEntriesByType('resource').filter(({ name, responseEnd }) => name.includes('/preview') && responseEnd > 0).length === 2`);
  await pressAt(page, '.box form', 'Confirm');
  await page.until(`/\\d incidents? reported/.test(${text('.page')}) && !document.querySelector('.box .facts')`);
  await assertClean(page, origin);
});

test('whether personal data is affected is asked first, and nobody has to know it before the work goes on', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/');

  await send(page, 'POST', '/v1/incidents', { title: 'Strange login from abroad', description: null, noticedAt: new Date(Date.now() - 60_000).toISOString(), systems: [], proofs: [] });
  await send(page, 'POST', '/v1/incidents/inc-4/assessment', { revision: 1, incident: true, reason: 'Nobody of us was there', severity: 'medium', lead: { personId: 'dana', name: 'Dana Weiss' }, systems: [], data: [], personalData: 'UNKNOWN' });
  await page.navigate(origin);
  await page.until(`${line('Strange login from abroad')}?.textContent.includes('Is personal data affected?')`);
  await openLine(page, 'Strange login from abroad');
  await page.until(`${next} === 'Is personal data affected?'`);
  assert.match(await page.evaluate(text('.incident-next')), /Stop it from spreading/);

  // The answer takes one click and starts the clocks.
  assert.ok((await incident(page, 'inc-4')).duties.every(({ state }) => state === 'NOT_STARTED'));
  await pressAt(page, '.incident-next', 'Affected');
  await page.until(`${next} === 'Stop it from spreading'`);
  assert.ok((await incident(page, 'inc-4')).duties.some(({ state }) => state === 'RUNNING'));
  await assertClean(page, origin);
});

test('a large company finds one of many and sees what is overdue', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/', 'large');

  await page.until(`${text('.work-lines .problem')}.endsWith(' overdue')`);

  // One with a clock stands there once, and one without still has its place.
  const items = (await read(page, '/v1/home')).work;
  const open = [...items.todo, ...items.others].filter(({ kind }) => kind === 'INCIDENT').map(({ title }) => title).join();

  assert.match(open, /Laptop was lost/);
  assert.doesNotMatch(open, /Key was in a public repository/);
  await page.evaluate(`(document.querySelector('.work-lines .line:has(.problem) a').click(), true)`);
  await page.until(`[...document.querySelectorAll('.page h2')].some((item) => item.textContent.startsWith('Late'))`);
  assert.match(await page.evaluate(`document.querySelector('[data-row^="delay/NOTIFICATION"]').closest('li').textContent`), /GDPR: report to the authority.*Still open/);
  await page.navigate(`${origin}/incidents?severity=high&q=laptop`);
  await page.until(`document.querySelectorAll('.incidents .line').length > 0`);
  assert.ok((await page.evaluate(`[...document.querySelectorAll('.incidents .line')].map((item) => item.textContent)`)).every((item) => item.startsWith('Laptop was lost') && item.includes('High')));
  assert.equal(await page.evaluate(`document.querySelector('.numbers')`), null);
  await page.navigate(`${origin}/incidents`);
  await page.until(`document.querySelectorAll('.incidents .line').length === 25`);
  await press(page, 'Show 15 more');
  await page.until(`document.querySelectorAll('.incidents .line').length === 40`);
  await press(page, 'Response times');
  await page.until(`document.querySelectorAll('.numbers tbody tr').length === 4`);
  assert.match(await page.evaluate(text('.numbers')), /Time to recover \(MTTR\).*13 of 37/);
  await assertClean(page, origin);
});

test('a failed control becomes a report from its own page', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/findings/a-orders.aws.rds-backups');

  await page.until(`!!document.querySelector('.finding-answers')`);
  await press(page, 'Could this have been used?');
  await page.until(`${next} === 'Is it an incident?'`);
  assert.deepEqual((await incident(page, 'inc-4')).summary.systems.map(({ id }) => id), ['shop']);
  await assertClean(page, origin);
});

test('a company without a single source still sees an open incident on its first page', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/');

  await become(page, 'empty', origin);
  await send(page, 'POST', '/v1/incidents', { title: 'A phone was lost', description: null, noticedAt: new Date(Date.now() - 60_000).toISOString(), systems: [], proofs: [] });
  await page.navigate(origin);
  await page.until(`${text('.page')}.includes('Connect a source') && ${text('.page')}.includes('A phone was lost')`);
  await assertClean(page, origin);
});

test('nothing is wider than a phone', TIMEOUT, async (t) => {
  const { page, origin } = await site(t, '/incidents', 'company', PHONE);

  for (const path of ['/', '/incidents', OPEN, '/incidents/inc-1', '/incidents?tab=dismissed', RULES, '/incidents/report', '/tasks/correction-1']) {
    await page.navigate(origin + path);
    await page.until(`!!document.querySelector('h1')`);
    await page.until(`document.querySelector('.page').scrollWidth <= document.querySelector('.page').clientWidth`);
  }

  await assertClean(page, origin);
});
