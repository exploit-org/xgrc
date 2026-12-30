import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { closePeek, openRow } from '../src/service/pages.ts';
import { router } from '../src/service/navigation.ts';
import { changeRoute, parseRoute, pathOf, pathOfPeek, redirectOf } from '../src/util/route.ts';
import { pathOfItem, pathOfTarget } from '../src/util/target.ts';
import { PAGES } from './support/site.mjs';
import { EXAMPLE_TARGETS, TARGET_KINDS, WITHOUT_PAGE } from './support/targets.mjs';

test('an address keeps everything that a page needs', () => {
  const route = parseRoute('/assets?tab=vendors&q=a%26b&peek=vendor%3Astripe#x');

  assert.deepEqual([route.page, route.tab, route.query, route.peek, route.rule], ['assets', 'vendors', 'a&b', { kind: 'vendor', id: 'stripe' }, 'x']);
  assert.equal(changeRoute(route, { peek: null }), '/assets?tab=vendors&q=a%26b#x');
  assert.equal(pathOf('requirements', { id: 'iso27001', part: 'A.8.13' }), '/requirements/iso27001/A.8.13');
  assert.deepEqual([parseRoute('/findings/a%2Fb.c').id, parseRoute('/systems/shop/add').part], ['a/b.c', 'add']);
});

test('an address with missing or extra parts is not another page', () => {
  for (const path of ['/nope', '/data', '/requirements/soc2', '/frameworks/a/b', '/assets/a/b', '/risks/a/b', '/method/x', '/assets//x', '/constructor']) assert.equal(parseRoute(path).page, 'missing', path);
  for (const value of ['asset', 'asset:', 'script:1', ':x', '']) assert.equal(parseRoute(`/assets?peek=${value}`).peek, null, value);
});

test('every page of the interface is a page of the server too', () => {
  const pages = ['work', 'assets', 'systems', 'risks', 'method', 'policies', 'controls', 'frameworks', 'people', 'sources', 'connect', 'handbook', 'links', 'ai'].map((page) => `/${page}`);
  const inner = ['/vendors/a', '/controls/a', '/requirements/a/b', '/frameworks/a', '/data/a', '/findings/a', '/sessions/a', '/tasks/a', '/evidence/a', '/new/a', '/guide/a'];

  for (const path of [...pages, ...inner]) {
    assert.notEqual(parseRoute(path).page, 'missing', path);
    assert.ok(PAGES.has(path.split('/')[1]), path);
  }
});

/** The server gives an AI the same addresses for people, and its own test reads the same file. */
test('the server knows the address of every page', () => {
  const pages = JSON.parse(readFileSync(new URL('../../server/src/test/resources/pages.json', import.meta.url), 'utf8'));

  assert.deepEqual(Object.keys(pages).toSorted(), TARGET_KINDS.filter((kind) => !WITHOUT_PAGE.includes(kind)).toSorted());

  for (const [kind, { id, page, list }] of Object.entries(pages)) assert.deepEqual([pathOfTarget({ kind, id }), pathOfTarget({ kind, id: '' })], [page, list], kind);
});

test('addresses of the earlier interface lead to the page of the same thing', () => {
  assert.equal(redirectOf('/assets?tab=all&open=asset:1'), '/assets/1');
  assert.equal(redirectOf('/audit?open=work:access.mfa'), '/controls/access.mfa');
  assert.equal(redirectOf('/policies?open=policy:access-control'), '/policies/access-control');
  assert.equal(redirectOf('/vendors'), '/assets?tab=vendors');
  for (const path of ['/', '/assets', '/vendors/stripe', '/controls', '/controls/access.mfa', '/frameworks/iso27001', '/risks?open=new-risk']) assert.equal(redirectOf(path), null, path);
});

test('addresses of the audit page lead to its two new places', () => {
  assert.deepEqual(['/audit', '/audit?tab=controls', '/audit?tab=sessions', '/audit?tab=soc2', '/audit/package', '/scope', '/applicability/iso27001'].map(redirectOf), ['/frameworks', '/controls', '/controls?tab=tasks', '/frameworks/soc2', '/frameworks', '/frameworks', '/frameworks/iso27001?tab=applicability']);
  assert.equal(redirectOf('/controls?tab=tasks'), null);
});

test('an address keeps the filters of a list, and an empty one leaves no trace', () => {
  const route = parseRoute('/risks?owner=dana&q=x&group=system');

  assert.deepEqual(route.filters, { owner: 'dana', group: 'system' });
  assert.equal(changeRoute(route, { filters: { ...route.filters, owner: '' } }), '/risks?q=x&group=system');
});

test('everything to do leads to the place where it is solved', () => {
  const todo = (kind, about, id) => pathOfItem({ kind, action: { target: { kind: about, id } } });

  assert.equal(todo('ASSETS', 'ASSET', ''), '/assets?tab=unsorted');
  assert.equal(todo('ASSETS', 'ASSET', 'a-1'), '/assets/a-1');
  assert.equal(todo('SOURCE', 'SOURCE', ''), '/sources');
  assert.equal(todo('POLICY_CONFIRMATION', 'POLICY', ''), '/handbook', 'Somebody without a role reads it there');
  assert.equal(todo('POLICY_BLANKS', 'POLICY_BLANKS', ''), '/policies?tab=blanks');
  assert.equal(todo('POLICY_APPROVAL', 'POLICY_APPROVALS', ''), '/policies?tab=approve');

  const review = (place) => pathOfItem({ kind: 'ACCESS_REVIEW', place, action: { target: { kind: 'ACCESS_REVIEW', id: 'r-1' } } });

  assert.equal(review({ provider: 'github', place: 'tinybarge', number: null }), '/reviews/r-1?place=github%2Ftinybarge');
  assert.equal(review({ provider: null, place: null, number: 2 }), '/reviews/r-1?other=2');
  assert.equal(review(null), '/reviews/r-1');
  assert.equal(todo('AREA', 'AREA', 'contracts'), '/people?tab=owners#contracts');
  assert.equal(todo('CONTROL', 'CONTROL', 'operations.audit-trail'), '/controls/operations.audit-trail');
  assert.equal(todo('EXCEPTION', 'FINDING', 'a.b'), '/findings/a.b');
  assert.equal(todo('STATEMENT', 'APPLICABILITY', 'iso27001'), '/frameworks/iso27001?tab=applicability');
  assert.equal(todo('STATEMENT', 'SCOPE', 'soc2'), '/frameworks/soc2?tab=scope');
  assert.equal(todo('POLICY', 'POLICY', ''), '/policies');
});

test('every kind of thing that the server names has a page, and so has its list', () => {
  assert.deepEqual(Object.keys(EXAMPLE_TARGETS).toSorted(), TARGET_KINDS.toSorted());

  for (const kind of TARGET_KINDS)
    for (const id of new Set([EXAMPLE_TARGETS[kind], ''])) {
      const path = pathOfTarget({ kind, id });

      if (WITHOUT_PAGE.includes(kind)) {
        assert.equal(path, undefined);
        continue;
      }

      assert.notEqual(parseRoute(path).page, 'missing', `${kind} leads to ${path}`);
      assert.equal(redirectOf(path), null, `${kind} leads to the old address ${path}`);
    }
});

/** Just enough of a window for the router. */
function openWindow(t, path, wide) {
  const entries = [path];

  globalThis.window = {
    get location() {
      return new URL(entries.at(-1), 'http://localhost');
    },
    history: { pushState: (_state, _title, next) => entries.push(next), replaceState: (_state, _title, next) => entries.splice(-1, 1, next) },
    matchMedia: () => ({ matches: wide }),
    addEventListener() {}
  };
  t.after(() => delete globalThis.window);

  return entries;
}

test('a row opens a short look on a wide screen, and the page itself on a narrow one', (t) => {
  const wide = openWindow(t, '/assets?q=a', true);

  openRow({ kind: 'asset', id: '1' });
  openRow({ kind: 'asset', id: '1' });
  closePeek();
  assert.deepEqual(wide, ['/assets?q=a', '/assets?q=a&peek=asset%3A1', '/assets?q=a']);

  const narrow = openWindow(t, '/assets?q=a', false);

  openRow({ kind: 'asset', id: '1' });
  assert.deepEqual(narrow, ['/assets?q=a', pathOfPeek({ kind: 'asset', id: '1' })]);
  assert.equal(router().isReturning(), false);
});
