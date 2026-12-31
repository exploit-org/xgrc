import { spawn, spawnSync } from 'node:child_process';
import { closeSync, existsSync, openSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { setTimeout as delay } from 'node:timers/promises';

const BINARIES = [
  process.env.FIREFOX_BIN,
  '/Applications/Firefox.app/Contents/MacOS/firefox',
  '/usr/bin/firefox',
  '/usr/bin/firefox-esr'
];
/** No updates, telemetry or start pages, so the browser talks only to the test server. */
const PREFERENCES = {
  'app.update.enabled': false,
  'browser.shell.checkDefaultBrowser': false,
  'browser.startup.page': 0,
  'browser.region.update.enabled': false,
  'browser.safebrowsing.malware.enabled': false,
  'browser.safebrowsing.phishing.enabled': false,
  'datareporting.healthreport.uploadEnabled': false,
  'datareporting.policy.dataSubmissionEnabled': false,
  'dom.events.testing.asyncClipboard': true,
  'extensions.update.enabled': false,
  'network.captive-portal-service.enabled': false,
  'network.connectivity-service.enabled': false,
  'network.proxy.type': 0,
  'services.settings.server': 'data:,',
  'toolkit.telemetry.enabled': false,
  // A server has no mouse, and then the pages behave as on a phone. 2 is a fine pointer, and 4 can hover.
  'ui.allPointerCapabilities': 6,
  'ui.primaryPointerCapabilities': 6
};
const LISTENING = /WebDriver BiDi listening on (ws:\/\/127\.0\.0\.1:\d+)/;
const RECORD_VIOLATIONS = `() => {
  window.policyViolations = [];
  document.addEventListener('securitypolicyviolation', (event) =>
    window.policyViolations.push(event.violatedDirective + ' ' + event.blockedURI + ' ' + event.sourceFile));
}`;
const POLICY_MESSAGE = 'Content-Security-Policy:';
const START_DEADLINE_MS = 30_000;
const COMMAND_DEADLINE_MS = 15_000;
/** The key for shortcuts: Command on macOS, and Control everywhere else. */
export const COMMAND = process.platform === 'darwin' ? '\uE03D' : '\uE009';
/** Firefox answers this at once, also while a script of a page still runs. */
const ALIVE_DEADLINE_MS = 5_000;
const CONDITION_DEADLINE_MS = 10_000;
const CLOSE_DEADLINE_MS = 3_000;
const KILL_DEADLINE_MS = 30_000;

/** Starts Firefox with an empty profile. The person's own Firefox and its data stay untouched. */
export async function startBrowser() {
  const binary = BINARIES.find((path) => path && existsSync(path));

  if (!binary) throw new Error('Browser checks need Firefox. Set FIREFOX_BIN to its executable.');

  const root = await mkdtemp(join(tmpdir(), 'xgrc-browser-'));
  const profile = join(root, 'profile');
  let connection = null;

  /** An open connection keeps the tests alive for ever, so it ends in every case. */
  async function clean() {
    connection?.close();

    // It writes its profile to the end when it closes by itself. Only one that stays is stopped.
    if (!(await isGone(profile, CLOSE_DEADLINE_MS))) stop(profile);
    if (!(await isGone(profile, KILL_DEADLINE_MS))) throw new Error('Firefox does not end.');

    await rm(root, { recursive: true, force: true, maxRetries: 20, retryDelay: 200 });
  }

  try {
    connection = await connect(await launch(binary, root, profile));

    await prepare(connection);
  } catch (cause) {
    await clean();

    throw cause;
  }

  /** Each page has its own cookies and storage, like the browser of another person. */
  async function open(url, size) {
    const { userContext } = await connection.send('browser.createUserContext', {});
    const { context } = await connection.send('browsingContext.create', { type: 'tab', userContext });
    const page = new Page(connection, context, userContext);

    if (size) await page.resize(size);

    await page.navigate(url);

    return page;
  }

  async function close() {
    try {
      await connection.send('browser.close', {});
    } finally {
      await clean();
    }
  }

  return { open, close, profile, downloads: join(root, 'downloads') };
}

async function prepare(connection) {
  await connection.send('session.new', { capabilities: {} });
  await connection.send('session.subscribe', {
    events: ['log.entryAdded', 'network.beforeRequestSent', 'network.responseCompleted']
  });
  await connection.send('script.addPreloadScript', { functionDeclaration: RECORD_VIOLATIONS });
}

class Page {
  constructor(connection, context, userContext) {
    this.connection = connection;
    this.context = context;
    this.userContext = userContext;
  }

  /** Every open page keeps its memory. Seventy of them are more than a small machine has, and then Firefox stops. */
  async close() {
    await this.connection.send('browser.removeUserContext', { userContext: this.userContext });
  }

  /** Rarely, Firefox opens the page and never says so. A page that really does not open fails the second time too. */
  async navigate(url) {
    const open = () => this.connection.send('browsingContext.navigate', { context: this.context, url, wait: 'complete' });

    await open().catch((cause) => {
      if (!(cause instanceof NoAnswer)) throw cause;

      process.stderr.write(`Firefox did not answer while it opened ${url}. Trying once more.\n`);

      return open();
    });
  }

  async resize({ width, height, scale = 1 }) {
    await this.connection.send('browsingContext.setViewport', {
      context: this.context,
      viewport: { width, height },
      devicePixelRatio: scale
    });
  }

  /** Firefox lets the first step of a remote script skip the policy. After a timer it runs like any page code. */
  async evaluate(expression) {
    const answer = await this.connection.send('script.evaluate', {
      expression: `(async () => {
        await new Promise((resolve) => setTimeout(resolve));
        return JSON.stringify(await (${expression}));
      })()`,
      target: { context: this.context },
      awaitPromise: true,
      userActivation: true
    });

    if (answer.type === 'exception') throw new Error(answer.exceptionDetails.text);

    return answer.result.value === undefined ? undefined : JSON.parse(answer.result.value);
  }

  async until(expression) {
    const deadline = performance.now() + CONDITION_DEADLINE_MS;

    while (performance.now() < deadline) {
      if (await this.evaluate(expression).catch(() => false)) return;

      await delay(50);
    }

    const text = await this.evaluate('document.body.innerText').catch(() => '');

    throw new Error(`The page never reached: ${expression}\n${text}\n${this.errors().join('\n')}`);
  }

  async click(selector) {
    const point = await this.evaluate(`(() => {
      const element = document.querySelector(${JSON.stringify(selector)});
      element.scrollIntoView({ block: 'center' });
      const box = element.getBoundingClientRect();
      return { x: Math.round(box.x + box.width / 2), y: Math.round(box.y + box.height / 2) };
    })()`);

    await this.act({
      type: 'pointer',
      id: 'mouse',
      actions: [
        { type: 'pointerMove', ...point },
        { type: 'pointerDown', button: 0 },
        { type: 'pointerUp', button: 0 }
      ]
    });
  }

  async press(...keys) {
    const actions = keys.flatMap((value) => [
      { type: 'keyDown', value },
      { type: 'keyUp', value }
    ]);

    await this.act({ type: 'key', id: 'keyboard', actions });
  }

  /** Holds all keys down together, the last one last. */
  async chord(...keys) {
    const actions = [...keys.map((value) => ({ type: 'keyDown', value })), ...keys.toReversed().map((value) => ({ type: 'keyUp', value }))];

    await this.act({ type: 'key', id: 'keyboard', actions });
  }

  async type(text) {
    await this.press(...text);
  }

  async act(source) {
    await this.connection.send('input.performActions', { context: this.context, actions: [source] });
  }

  async screenshot(path, { full = true } = {}) {
    const { data } = await this.connection.send('browsingContext.captureScreenshot', {
      context: this.context,
      origin: full ? 'document' : 'viewport'
    });

    await writeFile(path, Buffer.from(data, 'base64'));
  }

  /** The page as a PDF, with the print styles. */
  async print() {
    const { data } = await this.connection.send('browsingContext.print', {
      context: this.context,
      background: true,
      page: { width: 21, height: 29.7 },
      margin: { top: 2.2, bottom: 2.2, left: 2, right: 2 }
    });

    return Buffer.from(data, 'base64');
  }

  /** Chooses a local file in a file field. */
  async chooseFile(selector, path) {
    const element = await this.connection.send('browsingContext.locateNodes', {
      context: this.context,
      locator: { type: 'css', value: selector }
    });

    await this.connection.send('input.setFiles', {
      context: this.context,
      element: { sharedId: element.nodes[0].sharedId },
      files: [path]
    });
  }

  events(method) {
    return this.connection.events
      .filter((event) => event.method === method)
      .map((event) => event.params)
      .filter((params) => (params.context ?? params.source?.context) === this.context);
  }

  /** Policy violations are not here. The page records them itself, with the file that caused each one. */
  errors() {
    return this.events('log.entryAdded')
      .filter((entry) => entry.level === 'error' && !entry.text.startsWith(POLICY_MESSAGE))
      .map((entry) => entry.text);
  }

  requests() {
    return this.events('network.beforeRequestSent').map((event) => event.request);
  }
}

async function launch(binary, root, profile) {
  const home = join(root, 'home');
  const downloads = join(root, 'downloads');

  await Promise.all([profile, home, downloads].map((directory) => mkdir(directory)));
  await writeFile(
    join(profile, 'user.js'),
    Object.entries({ ...PREFERENCES, 'browser.download.folderList': 2, 'browser.download.dir': downloads })
      .map(([name, value]) => `user_pref(${JSON.stringify(name)}, ${JSON.stringify(value)});`)
      .join('\n')
  );

  const log = join(root, 'firefox.log');
  const options = ['--headless', '--no-remote', '--new-instance', '--profile', profile, '--remote-debugging-port', '0'];

  stopWithTheTests(profile);
  start(binary, [...options, 'about:blank'], log, home);

  return waitForAddress(log);
}

/** A failed or interrupted run never reaches close(), and Firefox isn't a child of the tests on macOS. */
function stopWithTheTests(profile) {
  process.once('exit', () => stop(profile));

  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.once(signal, () => process.exit(1));
}

/** By its profile, so no other Firefox is touched. A frozen one reacts only to KILL. */
function stop(profile) {
  spawnSync('pkill', ['-KILL', '-f', profile]);
}

/** The processes themselves say when they are gone, however busy the machine is. */
async function isGone(profile, deadline) {
  const end = performance.now() + deadline;

  while (spawnSync('pgrep', ['-f', profile]).status === 0) {
    if (performance.now() > end) return false;

    await delay(50);
  }

  return true;
}

/** On macOS the system must start the app. Started from a restricted shell, Firefox hangs before it opens a page. */
function start(binary, options, log, home) {
  if (process.platform === 'darwin') {
    const application = binary.split('/Contents/')[0];

    spawn('/usr/bin/open', ['-n', '-g', '-j', '-a', application, '--stderr', log, '--args', ...options]);

    return;
  }

  const output = openSync(log, 'a');

  spawn(binary, options, {
    stdio: ['ignore', 'ignore', output],
    env: { PATH: process.env.PATH, HOME: home, TMPDIR: tmpdir(), LANG: 'en_US.UTF-8' }
  }).unref();
  closeSync(output);
}

async function waitForAddress(log) {
  const deadline = performance.now() + START_DEADLINE_MS;
  let output = '';

  while (performance.now() < deadline) {
    output = await readFile(log, 'utf8').catch(() => '');

    const address = LISTENING.exec(output)?.[1];

    if (address) return address;

    await delay(50);
  }

  throw new Error(`Firefox did not start.\n${output}`);
}

class NoAnswer extends Error {}

async function connect(address) {
  const socket = new WebSocket(`${address}/session`);
  const pending = new Map();
  const events = [];
  let lastId = 0;
  /** Why Firefox answers nothing any more. Every later test fails at once with it. */
  let lost = null;

  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true });
    socket.addEventListener('error', () => reject(new Error('Cannot connect to Firefox.')), { once: true });
  });

  socket.addEventListener('message', ({ data }) => {
    const message = JSON.parse(data);

    if (message.type === 'event') return void events.push(message);

    const call = pending.get(message.id);

    if (!call) return;

    pending.delete(message.id);
    clearTimeout(call.timer);

    if (message.type === 'error') call.reject(new Error(`${message.error}: ${message.message}`));
    else call.resolve(message.result);
  });

  socket.addEventListener('close', () => lose(new Error('Firefox has closed the connection.')));

  function lose(cause) {
    lost ??= cause;
    pending.forEach(({ reject, timer }) => {
      clearTimeout(timer);
      reject(lost);
    });
    pending.clear();
  }

  /** One script can hang while Firefox itself is well. */
  async function send(method, params) {
    try {
      return await command(method, params, COMMAND_DEADLINE_MS);
    } catch (cause) {
      if (cause instanceof NoAnswer && lost === null) await command('session.status', {}, ALIVE_DEADLINE_MS).catch(() => lose(cause));

      throw cause;
    }
  }

  function command(method, params, deadline) {
    return new Promise((resolve, reject) => {
      if (lost) return void reject(lost);

      const id = ++lastId;
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(new NoAnswer(`Firefox did not answer ${method}`));
      }, deadline);

      pending.set(id, { resolve, reject, timer });
      socket.send(JSON.stringify({ id, method, params }));
    });
  }

  return { send, events, close: () => socket.close() };
}
