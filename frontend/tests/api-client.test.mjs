import test from 'node:test';
import assert from 'node:assert/strict';
import { ApiClient, Proposed } from '../src/service/ApiClient.ts';
import { DraftStore } from '../src/service/DraftStore.ts';
import { ResourceCache } from '../src/service/ResourceCache.ts';
import { itemPath } from '../src/util/path.ts';
import { SignIn } from '../src/service/SignIn.ts';
import { currentUser, source } from '../src/model/api.gen.ts';

const USER = { personId: null, subject: 'person-1', name: 'Mira', roles: ['LEAD'], isOwner: false, organization: 'Example', auditorRoleIgnored: false, accessUntil: null, accessContacts: [], accessEnded: false, decider: false, waitingForMe: 0, areas: [], startNeeded: false };
const SOURCE = {
  id: 'aws/production',
  kind: 'aws',
  kindName: 'AWS', application: false, rules: null, rulesProblem: null,
  keyId: 'a',
  registeredBy: 'Mira',
  registeredAt: '2026-12-25T00:00:00Z',
  lastObservedAt: null,
  silent: false,
  revokedAt: null,
  sees: [],
  assetCount: 0,
  blindControls: [],
  problems: [],
  state: 'COUNTS',
  scopes: [],
  waiting: null
};

function client(answer) {
  const calls = [];
  let signedOut = 0;
  let ended = 0;
  const api = new ApiClient(
    async (path, init) => {
      calls.push({ path, ...init });

      return typeof answer === 'function' ? answer(init) : answer;
    },
    () => signedOut++,
    () => ended++
  );

  return { api, calls, signedOut: () => signedOut, ended: () => ended };
}

function json(body, status = 200) {
  return new Response(JSON.stringify(body), { status });
}

test('reads validate the answer and never send the header of changes', async () => {
  const { api, calls } = client(json(USER));

  assert.deepEqual(await api.read('/v1/me', currentUser), USER);
  assert.equal(calls[0].method, 'GET');
  assert.equal(calls[0].headers['X-XGRC-Request'], undefined);
  assert.equal(calls[0].credentials, 'same-origin');
  assert.equal(calls[0].cache, 'no-store');
});

test('only the code of an ended access closes everything, on a read and on a change', async () => {
  const refuse = (code) => client(() => json({ code, details: 'x' }, 403));
  const over = refuse('ACCESS_ENDED');
  const denied = refuse('ACCESS_DENIED');

  await assert.rejects(over.api.read('/v1/home', currentUser), { kind: 'forbidden', code: 'ACCESS_ENDED' });
  await assert.rejects(over.api.change('PUT', '/v1/method', currentUser, {}), { code: 'ACCESS_ENDED' });
  await assert.rejects(denied.api.read('/v1/home', currentUser), { kind: 'forbidden' });
  assert.deepEqual([over.ended(), over.signedOut(), denied.ended()], [2, 0, 0]);
});

test('changes send the request header and JSON', async () => {
  const { api, calls } = client(json(SOURCE, 201));
  const body = { id: 'a', kind: 'aws' };

  await api.change('POST', '/v1/sources', source, body);
  assert.equal(calls[0].method, 'POST');
  assert.equal(calls[0].headers['X-XGRC-Request'], '1');
  assert.equal(calls[0].headers['Content-Type'], 'application/json');
  assert.deepEqual(JSON.parse(calls[0].body), body);
});

test('an ID never changes the address around it', () => {
  assert.equal(itemPath('/v1/sources', 'aws/production?x', 'revocation'), '/v1/sources/aws%2Fproduction%3Fx/revocation');
  assert.equal(itemPath('/v1/assets', '../me'), '/v1/assets/..%2Fme');
});

test('each failed status has its own kind and keeps the explanation of the server', async () => {
  for (const [status, kind] of [
    [400, 'rejected'],
    [401, 'signedOut'],
    [403, 'forbidden'],
    [404, 'notFound'],
    [409, 'conflict'],
    [503, 'busy'],
    [500, 'server'],
    [418, 'server']
  ]) {
    const { api, signedOut } = client(json({ code: 'X', details: 'Because.' }, status));

    await assert.rejects(api.read('/v1/me', currentUser), { name: 'RequestFailure', kind, details: 'Because.', code: 'X' });
    assert.equal(signedOut(), status === 401 ? 1 : 0);
  }
});

test('an error page of a proxy is not shown to the person', async () => {
  const { api } = client(new Response('<h1>nginx</h1>', { status: 502 }));

  await assert.rejects(api.read('/v1/me', currentUser), { kind: 'server', details: '', code: '' });
});

test('a change that waits for a second person is no result', async () => {
  const { api } = client(json({ proposal: 'p-7' }, 202));
  const answer = await api.change('PUT', '/v1/tasks/a', source, {});

  assert.ok(answer instanceof Proposed);
  assert.equal(answer.id, 'p-7');
});

test('every request keeps redirects to itself, stays on this origin and skips the cache', async () => {
  const { api, calls } = client(() => json(SOURCE));

  await api.read('/v1/me', source);
  await api.change('POST', '/v1/sources/a/revocation', source);
  await api.upload('/v1/policy-files?name=a.pdf', source, new Blob(['%PDF-']));
  await api.remove('/v1/policies/a/draft');
  await api.download('/v1/audit-package');

  assert.equal(calls.length, 5);
  assert.deepEqual(calls.map(({ method }) => method), ['GET', 'POST', 'POST', 'DELETE', 'GET']);
  assert.deepEqual(calls.map(({ headers }) => headers['X-XGRC-Request']), [undefined, '1', '1', '1', undefined]);

  for (const { path, redirect, credentials, cache } of calls)
    assert.deepEqual({ redirect, credentials, cache }, { redirect: 'manual', credentials: 'same-origin', cache: 'no-store' }, path);
});

test('a redirect to the identity provider means signed out', async () => {
  const redirect = { ok: false, type: 'opaqueredirect', status: 0, json: async () => { throw new SyntaxError(); } };
  const { api, signedOut } = client(redirect);

  await assert.rejects(api.read('/v1/me', currentUser), { kind: 'signedOut' });
  assert.equal(signedOut(), 1);
});

test('unreadable answers, lost connections and canceled requests differ', async () => {
  await assert.rejects(client(json({ name: 'Mira' })).api.read('/v1/me', currentUser), { kind: 'unreadable' });
  await assert.rejects(client(new Response('{')).api.read('/v1/me', currentUser), { kind: 'unreadable' });

  const offline = client(() => { throw new TypeError('Failed to fetch'); });

  await assert.rejects(offline.api.read('/v1/me', currentUser), { kind: 'offline' });

  const controller = new AbortController();
  const canceled = client(({ signal }) => new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason))));
  const reading = canceled.api.read('/v1/me', currentUser, controller.signal);

  controller.abort();
  await assert.rejects(reading, { name: 'AbortError' });
});

test('a server that stops answering ends in a timeout', async (t) => {
  t.mock.method(AbortSignal, 'timeout', () => AbortSignal.abort(new DOMException('late', 'TimeoutError')));

  const { api } = client(({ signal }) => { throw signal.reason; });

  await assert.rejects(api.read('/v1/me', currentUser), { kind: 'timeout' });
});

test('a download keeps its bytes', async () => {
  const { api } = client(new Response(new Uint8Array([80, 75])));

  assert.deepEqual([...new Uint8Array(await (await api.download('/v1/audit-package')).arrayBuffer())], [80, 75]);
});

test('unsaved input comes back only to the same person and to the same form', () => {
  const stored = new Map();
  const store = new DraftStore({ getItem: (key) => stored.get(key) ?? null, setItem: (key, value) => stored.set(key, value), removeItem: (key) => stored.delete(key) });
  const example = { name: '', data: ['x'], count: null };

  store.keep('vendor', 'person-1', { name: 'Slack', data: ['a'], count: 3 });
  assert.deepEqual(store.restore('vendor', 'person-1', example), { name: 'Slack', data: ['a'], count: 3 });
  assert.equal(store.restore('vendor', 'person-2', example), null);
  assert.equal(store.restore('vendor', 'person-1', { ...example, owner: '' }), null, 'The form has changed since then');
  store.forget('vendor');
  assert.equal(store.restore('vendor', 'person-1', example), null);

  stored.set('xgrc.unsaved.vendor', '{broken');
  assert.equal(store.restore('vendor', 'person-1', example), null);
});

test('sign-in loads the current page once and does not loop when the server keeps answering 401', () => {
  const stored = new Map();
  const opened = [];
  let now = 1_000_000;
  const signIn = new SignIn({
    storage: { getItem: (key) => stored.get(key) ?? null, setItem: (key, value) => stored.set(key, value) },
    address: () => '/controls?q=mfa',
    open: (path) => opened.push(path),
    now: () => now
  });

  signIn.start();
  signIn.start();
  now += 5_000;
  signIn.start();
  assert.deepEqual(opened, ['/controls?q=mfa'], 'The person comes back to the same page.');

  signIn.open();
  assert.equal(opened.length, 2, 'The button always works.');

  now += 60_000;
  signIn.start();
  assert.equal(opened.length, 3, 'A session that expires later signs in again.');
});
