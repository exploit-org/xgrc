import assert from 'node:assert/strict';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { ExampleApi } from './example/ExampleApi.ts';
import { startSite } from './site.mjs';

export const DIST = process.env.XGRC_BROWSER_DIST ?? fileURLToPath(new URL('../../dist', import.meta.url));
export const DESKTOP = { width: 1440, height: 900 };

/** Starts a new example company for a test and opens one of its pages. */
export function siteWith(browser) {
  return async (t, path, scenario = 'company', size = DESKTOP, onRequest = undefined) => {
    const origin = await startSite(t, DIST, scenario, onRequest);
    const page = await browser.open(origin + path, size);

    // A test that has failed says why. A browser that is gone has nothing to close.
    t.after(() => page.close().catch(() => {}));

    await page.until('!!document.querySelector("h1")');

    return { page, origin };
  };
}

/** SES tries eval once at the start to learn that the policy forbids it. Nothing else may break the policy. */
const LOCKDOWN_CHECK = /^script-src eval \S+\/static\/xgrc-lockdown\.js$/;

export async function assertClean(page, origin) {
  const violations = await page.evaluate('window.policyViolations');

  assert.deepEqual(violations.filter((violation) => !LOCKDOWN_CHECK.test(violation)), []);
  assert.deepEqual(page.errors(), []);

  const network = page.requests().filter(({ url }) => /^(?:https?|wss?):/.test(url));

  assert.ok(network.length > 0);
  assert.deepEqual(network.filter(({ url }) => new URL(url).origin !== origin), []);
}

/** Clicks a button or a link by its text, in the short look first. It waits for it, because a list may still load. */
export const requests = (page) => page.requests().map(({ url }) => new URL(url).pathname).filter((path) => path.startsWith('/v1/'));

/**
 * Signs in somebody else and leaves the page. On a busy machine it would still ask for its last lists while the next page
 * loads, and they would count as requests of the other person.
 *
 * @returns what the pages after it ask the server for
 */
export async function leaveFor(page, person) {
  await page.evaluate(`fetch('/example/${person}').then(() => true)`);
  await page.navigate('about:blank');

  const earlier = requests(page).length;

  return () => requests(page).slice(earlier);
}

export async function press(page, text) {
  const find = `((name) => {
    const all = [...document.querySelectorAll('.peek:not([data-leaving]) :is(button, a), .page :is(button, a)')];

    return all.find((item) => name(item) === ${JSON.stringify(text)}) ?? all.find((item) => name(item).startsWith(${JSON.stringify(text)}));
  })((element) => (element.getAttribute('aria-label') ?? element.textContent).trim())`;

  await page.until(`!!${find}`).catch((cause) => assert.fail(`There is no button "${text}"\n${cause.message}`));
  await page.evaluate(`(${find}.click(), true)`);
}

const FIND_FIELD = `const field = (label) => {
  const found = [...document.querySelectorAll('.page .field label')].find((item) => item.textContent.startsWith(label));
  return document.getElementById(found.htmlFor);
};
const write = (element, value) => {
  const type = { TEXTAREA: HTMLTextAreaElement, SELECT: HTMLSelectElement }[element.tagName] ?? HTMLInputElement;
  Object.getOwnPropertyDescriptor(type.prototype, 'value').set.call(element, value);
  element.dispatchEvent(new Event(element.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
};`;

/** Fills fields by the beginning of their labels, one after another as a person does. */
export async function fill(page, values) {
  for (const [label, value] of Object.entries(values))
    await page.evaluate(`(() => { ${FIND_FIELD} write(field(${JSON.stringify(label)}), ${JSON.stringify(value)}); return true; })()`);
}

export async function choose(page, answers) {
  for (const [question, answer] of Object.entries(answers))
    await page.evaluate(`(() => {
      const group = [...document.querySelectorAll('.page fieldset')].find((item) => item.querySelector('legend').textContent.startsWith(${JSON.stringify(question)}));
      [...group.querySelectorAll('label')].find((item) => item.textContent.startsWith(${JSON.stringify(answer)})).querySelector('input').click();
      return true;
    })()`);
}

export function example(path) {
  return new ExampleApi().request('GET', path, new URLSearchParams()).body;
}

/** The title of the page. */
export function title(name) {
  return `document.querySelector('.page h1')?.textContent.trim() === ${JSON.stringify(name)}`;
}

/** The title of the short look next to the page. */
export function peek(name) {
  return `document.querySelector('.peek:not([data-leaving]) h2')?.textContent.trim() === ${JSON.stringify(name)}`;
}

export const NO_PEEK = `document.querySelector('.peek') === null`;

export const text = (selector) => `(document.querySelector(${JSON.stringify(selector)})?.textContent ?? '')`;
export const line = (name) => `[...document.querySelectorAll('.page .line')].find((item) => item.textContent.includes(${JSON.stringify(name)}))`;
/** The line where somebody accepts what was offered to them. */
export const offer = (name) => `[...document.querySelectorAll('.offer-lines .line')].find((item) => item.querySelector('.line-title').textContent === ${JSON.stringify(name)})`;
export const openLine = (page, name) => page.evaluate(`(${line(name)}.querySelector('[data-row]').click(), true)`);
export const fact = (name) => `[...document.querySelectorAll('.page .fact')].find((item) => item.querySelector('dt').textContent === ${JSON.stringify(name)})`;
export const change = (page, name) => page.evaluate(`(${fact(name)}.querySelector('button').click(), true)`);
export const go = (page, path) => page.evaluate(`(history.pushState(null, '', ${JSON.stringify(path)}), dispatchEvent(new PopStateEvent('popstate')), true)`);
export const read = (page, path) => page.evaluate(`fetch(${JSON.stringify(path)}).then((answer) => answer.json())`);
export const send = (page, method, path, body) =>
  page.evaluate(`fetch(${JSON.stringify(path)}, { method: '${method}', headers: { 'X-XGRC-Request': '1', 'Content-Type': 'application/json' }, body: ${JSON.stringify(JSON.stringify(body))} }).then((answer) => answer.status)`);

/** A card about something that waits, by the name of the thing. */
export const card = (name) => `[...document.querySelectorAll('.page .proposal')].find((item) => item.textContent.includes(${JSON.stringify(name)}))`;
/** Nobody can press a button before it works, so this waits like a person. */
export async function pressIn(page, name, button) {
  const element = `[...(${card(name)}?.querySelectorAll('button') ?? [])].find((item) => item.textContent.trim() === ${JSON.stringify(button)} && !item.disabled)`;

  await page.until(`!!${element}`);
  await page.evaluate(`(${element}.click(), true)`);
}
export const menu = `[...document.querySelectorAll('.nav-link:not(.nav-more) span:not([class])')].map((item) => item.textContent).join()`;
/** Writes the reason that the open form of a card asks for, and sends it. */
export const giveReason = async (page, label, reason) => {
  await page.until(`!!document.querySelector('.page .proposal form textarea')`);
  await fill(page, { [label]: reason });
  await page.evaluate(`(document.querySelector('.page .proposal form .button-main').click(), true)`);
};
/** A second person says yes to everything that waits, without the page. */
export const confirmAll = async (page, origin, person = 'anna', back = 'dana') => {
  await page.evaluate(`fetch('/example/${person}').then(() => true)`);
  await page.evaluate(`fetch('/v1/proposals').then((answer) => answer.json()).then(({ waiting }) => fetch('/v1/proposals/decisions', { method: 'POST', headers: { 'X-XGRC-Request': '1', 'Content-Type': 'application/json' }, body: JSON.stringify({ decisions: waiting.filter(({ mayConfirm }) => mayConfirm).map(({ id }) => ({ id, confirmed: true, comment: null, ownReason: null })) }) })).then(() => true)`);
  await page.evaluate(`fetch('/example/${back}').then(() => true)`);
};

/** An approval waits that long for a "Stop", and the server needs a moment to publish it. */
export const halfAMinute = () => delay(31_000);

/** Looks at the example as another person. */
export async function become(page, person, origin, path = '/') {
  await page.evaluate(`fetch('/example/${person}').then(() => true)`);
  await page.navigate(origin + path);
  await page.until(`!!document.querySelector('h1')`);
}

/** People in the open list, with what tells them apart. */
export const options = `[...document.querySelectorAll('.picker-list [role=option]')].map((item) => [...item.children].filter((part) => !part.classList.contains('avatar')).map((part) => part.textContent).filter(Boolean).join(' '))`;
/** Writes into the field of a form as a person does, with the cursor in it. */
export const write = async (page, label, value) => {
  await page.evaluate(`(document.getElementById([...document.querySelectorAll('.field label')].find((item) => item.textContent.startsWith(${JSON.stringify(label)})).htmlFor).focus(), true)`);
  await page.evaluate(`(() => {
    const field = document.activeElement;

    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(field, ${JSON.stringify(value)});
    field.dispatchEvent(new Event('input', { bubbles: true }));

    return true;
  })()`);
};
/** Finds a person by the name and takes the first one. */
export const pick = async (page, label, name) => {
  await write(page, label, name);
  await page.until(`${options}[0]?.startsWith(${JSON.stringify(name)})`);
  await page.evaluate(`(document.querySelector('.picker-list [role=option]').click(), true)`);
};
