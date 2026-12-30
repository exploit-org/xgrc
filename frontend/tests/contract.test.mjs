import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { generateApi } from '../config/generate-api.mjs';
import * as model from '../src/model/api.gen.ts';
import { ExampleApi } from './support/example/ExampleApi.ts';
import { answerOf, contract, exampleOf, violations } from './support/openapi.mjs';

const NOW = Date.parse('2026-12-25T18:00:00Z');
const NONE = new URLSearchParams();
/** Files and packages are not JSON. Orders for tickets are only for the program that writes them. */
const SKIPPED = ['/v1/handbook/{id}/file', '/v1/policy-files/{hash}', '/v1/audit-package', '/v1/tickets', '/v1/evidence-files/{hash}', '/v1/incident-statements/preview', '/v1/access-reviews/{id}/accounts'];

/** One ID for each address with a place for it. */
const idsOfApplications = (read) => read('/v1/applications').map(({ kind }) => kind);

function examplesOf(api) {
  const read = (path) => api.request('GET', path, NONE).body;
  const idsOf = (path) => read(path).map(({ id }) => id);
  const { assets } = read('/v1/assets');
  const { systems } = read('/v1/systems');
  const checks = read('/v1/assets/a-orders').controls.flatMap((control) => control.checks);

  return {
    '/v1/findings/{id}': read('/v1/findings').findings.map(({ id }) => id),
    '/v1/assets/{id}': assets.map(({ id }) => id),
    '/v1/systems/{id}': systems.map(({ id }) => id),
    '/v1/vendors/{id}': idsOf('/v1/vendors'),
    '/v1/risks/{id}': idsOf('/v1/risks'),
    '/v1/policies/{id}': idsOf('/v1/policies'),
    '/v1/policies/{id}/versions/{version}': ['access-control/versions/2'],
    '/v1/tasks/{id}': idsOf('/v1/tasks'),
    '/v1/incidents/{id}': read('/v1/incidents').incidents.map(({ id }) => id),
    '/v1/evidence-files/{hash}/uses': [`${read('/v1/incidents/inc-3').timeline.flatMap(({ proofs }) => proofs)[0].file.hash}/uses`],
    '/v1/private-texts/{digest}/uses': [`${read('/v1/incidents/inc-3').summary.title.digest}/uses`],
    '/v1/access-reviews/{id}': idsOf('/v1/access-reviews'),
    '/v1/access-reviews/{id}/removals': idsOf('/v1/access-reviews').map((id) => `${id}/removals`),
    '/v1/people/{id}': idsOf('/v1/people'),
    '/v1/handbook/{id}': idsOf('/v1/handbook'),
    '/v1/controls/{id}': idsOf('/v1/controls'),
    '/v1/data/{id}': idsOf('/v1/data'),
    '/v1/scopes/{id}': idsOf('/v1/frameworks'),
    '/v1/requirements/{framework}': ['soc2', 'iso27001'],
    '/v1/requirements/{framework}/{id}': ['soc2/CC6.1', 'soc2/CC1.2', 'iso27001/A.8.13'],
    '/v1/applicability/{framework}': ['iso27001'],
    '/v1/applications/{kind}': idsOfApplications(read),
    '/v1/observations/{id}': checks.map(({ observationId }) => observationId)
  };
}

test('the generated types belong to the current contract', () => {
  assert.equal(readFileSync(new URL('../src/model/api.gen.ts', import.meta.url), 'utf8'), generateApi(contract), 'Run npm run generate:api');
});

test('every example in the contract follows its own schema', () => {
  const examples = Object.entries(contract.paths).flatMap(([path, operations]) =>
    Object.entries(operations).flatMap(([method, { responses }]) => Object.keys(responses).map((status) => [path, method, status]))
  );
  const given = examples.filter((place) => exampleOf(...place) !== undefined);

  assert.ok(given.length >= 15);
  given.forEach((place) => assert.deepEqual(violations(answerOf(...place), exampleOf(...place)), [], place.join(' ')));
});

test('every answer of the example follows the contract', () => {
  for (const scenario of ['company', 'empty', 'start']) {
    const api = new ExampleApi(scenario, NOW);
    const ids = scenario === 'company' ? examplesOf(api) : {};

    for (const [path, operations] of Object.entries(contract.paths)) {
      if (!operations.get || !path.startsWith('/v1/') || SKIPPED.includes(path)) continue;
      if (path.includes('{') && scenario !== 'company') continue;

      const addresses = path.includes('{') ? ids[path] : [path];

      assert.ok(addresses?.length > 0, `The test has no example for ${path}`);

      for (const id of addresses) {
        const address = path.includes('{') ? path.slice(0, path.indexOf('{')) + id : path;
        const reader = operations.get['x-roles'].includes('LEAD') || operations.get['x-roles'].includes('EMPLOYEE') ? 'dana' : 'kaan';
        const { status, body } = api.request('GET', address, NONE, undefined, scenario === 'empty' ? 'dana' : reader);

        assert.equal(status, 200, address);
        assert.deepEqual(violations(answerOf(path), JSON.parse(JSON.stringify(body))), [], address);
      }
    }
  }
});

test('changes of the example take and give the shapes of the contract', () => {
  const api = new ExampleApi('company', NOW);
  const send = (person) => (method, address, path, body, status = '200') => {
    const answer = api.request(method, address, NONE, body, person);
    const operation = contract.paths[path][method.toLowerCase()];
    const input = operation.requestBody?.content['application/json']?.schema;

    if (input) assert.deepEqual(violations(input, body), [], `The body for ${address}`);

    assert.equal(String(answer.status), status, `${address}: ${JSON.stringify(answer.body)}`);

    if (status !== '204') assert.deepEqual(violations(answerOf(path, method.toLowerCase(), status), JSON.parse(JSON.stringify(answer.body))), [], address);

    return answer.body;
  };
  const dana = send('dana');
  const theo = send('theo');
  const anna = send('anna');
  const kaan = send('kaan');
  const backups = '/v1/findings/a-orders.aws.rds-backups';
  const { revision } = dana('GET', '/v1/tasks/access-review', '/v1/tasks/{id}').task;
  const { draft } = dana('GET', '/v1/policies/change-and-development', '/v1/policies/{id}');

  const { proposal } = theo('POST', `${backups}/exception`, '/v1/findings/{id}/exception', { reason: 'We replace it', until: '2027-02-01' }, '202');

  theo('DELETE', `/v1/proposals/${proposal}`, '/v1/proposals/{id}', undefined, '204');
  theo('POST', `${backups}/done`, '/v1/findings/{id}/done', undefined);
  theo('POST', '/v1/ownerships/SYSTEM/partner-portal', '/v1/ownerships/{kind}/{id}', { accept: true });
  theo('POST', '/v1/tasks/access-review/completions', '/v1/tasks/{id}/completions', { revision, result: 'Fine', proofs: [{ location: 'Drive', fileHash: null }], nextBy: '2027-03-20', checkOn: null, restores: [] });
  const { approval } = anna('POST', '/v1/policy-approvals', '/v1/policy-approvals', { policies: [{ policyId: 'change-and-development', revision: draft.revision, selfApprovalReason: null, mustRead: true }] });

  assert.equal(anna('GET', '/v1/policies/change-and-development', '/v1/policies/{id}').draft.state, 'APPROVED');
  anna('DELETE', `/v1/policy-approvals/${approval.id}`, '/v1/policy-approvals/{id}', undefined, '204');
  assert.equal(anna('GET', '/v1/policies/change-and-development', '/v1/policies/{id}').draft.state, 'WAITING_FOR_APPROVAL');
  dana('POST', '/v1/policies/information-security/review', '/v1/policies/{id}/review', { version: 1, reviewBy: '2027-12-20' }, '202');
  kaan('POST', '/v1/invitations', '/v1/invitations', { sourceId: 'aws-2', kind: 'aws' }, '201');
  dana('POST', '/v1/people/jonas/handover', '/v1/people/{id}/handover', { to: 'theo' });
  dana('POST', '/v1/systems/shop/assets', '/v1/systems/{id}/assets', { revision: 1, assetIds: ['a-hackathon'], keepAdding: false });
  const link = { ready: false, revision: 0, linked: true, needed: true, reason: 'The board takes part' };
  const linkPath = '/v1/requirements/{framework}/{id}/links/{control}';
  const draftPath = '/v1/requirements/{framework}/{id}/drafts/{control}';

  assert.equal(dana('PUT', '/v1/requirements/soc2/CC1.2/drafts/task.security-goals', draftPath, { revision: 0, needed: true, reason: 'The board sets them', closed: false }).drafts.length, 1);
  assert.equal(dana('PUT', '/v1/requirements/soc2/CC1.2/drafts/task.security-goals', draftPath, { revision: 1, needed: true, reason: 'Not now', closed: true }).drafts.length, 0);
  assert.equal(dana('PUT', '/v1/requirements/soc2/CC1.2/links/task.security-goals', linkPath, { ...link, needed: false }).requirement.ownLinks, true);
  dana('PUT', '/v1/requirements/soc2/CC1.2/links/operations.backups', linkPath, link, '202');
  dana('POST', '/v1/control-decisions', '/v1/control-decisions', { controlId: 'operations.time-sync', target: 'COMPANY', targetId: '', kind: 'VOUCHED', reason: 'NTP is on', until: '2027-06-01' }, '202');
  dana('POST', '/v1/people', '/v1/people', { name: 'Nora Field', email: 'nora@tinybarge.example' }, '201');
  const { offered, revision: decided } = anna('GET', '/v1/applications/crm', '/v1/applications/{kind}');

  assert.equal(offered[0].state, 'WAITING');
  assert.equal(anna('POST', `/v1/applications/crm/rules/${offered[0].digest}`, '/v1/applications/{kind}/rules/{digest}', { revision: decided, agreed: false }).offered[0].state, 'DECLINED');
  assert.equal(anna('POST', `/v1/applications/crm/rules/${offered[0].digest}`, '/v1/applications/{kind}/rules/{digest}', { revision: decided + 1, agreed: true }).inUse.digest, offered[0].digest);
  kaan('POST', '/v1/sources/edge-1/revocation', '/v1/sources/{id}/revocation', undefined);
  kaan('POST', '/v1/sources/edge-1/removal', '/v1/sources/{id}/removal', { reason: 'The server is gone' }, '202');
  dana('PUT', '/v1/access/auditors/lena', '/v1/access/auditors/{personId}', { until: '2027-02-01' });

  const waiting = anna('GET', '/v1/proposals', '/v1/proposals').waiting.map(({ id }) => id);
  const results = anna('POST', '/v1/proposals/decisions', '/v1/proposals/decisions', { decisions: waiting.map((id) => ({ id, confirmed: true, comment: null, ownReason: null })) });

  assert.ok(waiting.length > 5);
  // Somebody has done that task in the meantime.
  assert.deepEqual(results.filter(({ done }) => !done).map(({ code }) => code), ['PROPOSAL_OUTDATED']);
  assert.equal(dana('GET', '/v1/systems/map', '/v1/systems/{id}').state.owner.name, 'Theo Brandt');
});

test('the page refuses an answer that does not follow the contract', () => {
  const { body } = new ExampleApi('company', NOW).request('GET', '/v1/home', NONE);
  const { work: _work, ...incomplete } = JSON.parse(JSON.stringify(body));

  assert.ok(model.home.decode(JSON.parse(JSON.stringify(body))));
  assert.throws(() => model.home.decode(incomplete), { name: 'SchemaError', path: '$.work' });
});
