import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { REASON_FILES } from '../config/build-inputs.mjs';
import { text } from '../src/text/text.ts';
import { explainFailure } from '../src/util/failure.ts';
import { explainGap, explainProblem } from '../src/util/problem.ts';
import { partsOfScope, productOf } from './support/example/products.ts';
import { nameOfScope, namesOfScopes } from '../src/util/scope.ts';
import { contract } from './support/openapi.mjs';

const words = text.sources.reasons;
const CODE = /\b[A-Z][A-Z0-9]+(?:_[A-Z0-9]+)+\b/g;
/** Names of settings and permissions are no codes. A person types them. */
const SETTING = /^XGRC_/;
const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
const rawCodes = (sentence) => (sentence.match(CODE) ?? []).filter((code) => !SETTING.test(code));
/** What happened, and then what to do. */
const TWO_SENTENCES = /^[A-Z].+[.,;] .+/;

/** Every code of the contract that is no value of a field. These are the codes of failed requests. */
function failureCodes() {
  const enums = new Set();
  const visit = (node) => {
    if (node === null || typeof node !== 'object') return;
    if (Array.isArray(node.enum)) node.enum.forEach((value) => enums.add(value));
    if (node.const) enums.add(node.const);

    Object.values(node).forEach(visit);
  };

  visit(contract);

  const all = read('openapi.yaml');
  const withStatus = [...all.matchAll(/\b[45]\d\d ([A-Z]+(?:_[A-Z]+)+)/g)].map(([, code]) => code);

  return [...new Set([...withStatus, ...all.match(CODE).filter((code) => !enums.has(code))])];
}

/** A source as the server describes it. */
const sourceOf = (kind, scopes) => ({ kind, kindName: productOf(kind), scopes: scopes.map((scope) => partsOfScope(kind, scope)) });

test('every code of a failed request in the contract has a sentence, also when the server says nothing more', () => {
  const codes = failureCodes();

  assert.ok(codes.length > 25);

  for (const code of codes) {
    const sentence = explainFailure(code, null);

    assert.notEqual(sentence, text.failure.kept, `${code} has no words`);
    assert.deepEqual(rawCodes(sentence), [], code);
  }

  assert.equal(explainFailure('REGISTER_RULE_BROKEN', 'name is empty'), 'name is empty', 'The server knows which rule it was');
  assert.equal(explainFailure('NEW_CODE', null), text.failure.kept);
});

test('every code of every collector has a sentence and the way on', () => {
  const codes = REASON_FILES.flatMap((path) => [...read(path).matchAll(/String \w+ = "([A-Z]+(?:_[A-Z]+)+)";/g)].map(([, code]) => code));

  assert.ok(codes.length > 50);

  for (const code of new Set(codes)) {
    const sentence = explainProblem(code, words);

    assert.ok(!sentence.includes(code), `${code} is shown as it is`);
    assert.deepEqual(rawCodes(sentence), [], code);
    assert.match(sentence, TWO_SENTENCES, code);
  }
});

test('a code after the sentence of a check gets its words too', () => {
  const sentence = explainProblem('The source did not return the full answer: RULES_INVALID', words);

  assert.equal(sentence, words.codes.RULES_INVALID);
});

test('every reason that a guide explains has words on the page too', () => {
  for (const kind of ['aws', 'azure', 'directory', 'gcp', 'oci']) {
    const codes = read(`deploy/${kind}/README.md`).split('\n').filter((line) => line.startsWith('| `')).flatMap((line) => [...line.split('|')[1].matchAll(/`([A-Za-z]+(?:_[A-Za-z]+)+|[A-Z][a-z]+[A-Z]\w+)`/g)].map(([, code]) => code)).filter((code) => /^[A-Z][A-Za-z_]+$/.test(code) && !SETTING.test(code));

    assert.ok(codes.length > 3, kind);
    assert.deepEqual(codes.filter((code) => explainProblem(code, words) === words.other(code)), [], kind);
  }
});

test('the field of an application stands behind the sentence, and only as text', () => {
  assert.equal(explainProblem('FIELD_UNEXPECTED onwer', words), 'The developer of the application has to remove the field onwer');
  assert.equal(explainProblem('FIELD_UNEXPECTED ?', words), 'The application sent a field that is not in its rules. Its developer has to remove it');
  assert.equal(explainProblem('PERSONAL_DATA contact', words).endsWith('(contact)'), true);
  assert.equal(explainProblem('NOT A CODE <b>x</b>', words), 'NOT A CODE <b>x</b>');
});

test('a problem keeps its question, its regions and its number, and nothing is a code', () => {
  const { codes } = words;

  assert.equal(explainProblem('NotAuthorizedOrNotFound (not read: 2)', words), `${words.refused} (not read: 2)`);
  assert.equal(explainProblem('INDEX_MISSING in eu-west-1, us-east-1; VIEW_HAS_FILTER', words), `${codes.INDEX_MISSING} (eu-west-1, us-east-1). ${codes.VIEW_HAS_FILTER}`);
  assert.equal(explainProblem('TAGS_NOT_READ: AccessDenied (not read: 1)', words), `${codes.TAGS_NOT_READ} (not read: 1)`);

  for (const code of ['HTTP_403', 'AccessDeniedException', 'UnauthorizedOperation', 'AuthorizationFailed']) assert.equal(explainProblem(code, words), words.refused, code);
  for (const code of ['HTTP_429', 'ThrottlingException', 'TOO_MANY_REQUESTS']) assert.equal(explainProblem(code, words), words.busy, code);
  for (const code of ['HTTP_502', 'InternalError']) assert.equal(explainProblem(code, words), words.failed, code);
  for (const code of ['SdkClientException', 'IOException', 'HttpTimeoutException']) assert.equal(explainProblem(code, words), words.unreachable, code);

  // Nobody can know every code of a provider. It stays in a sentence, so that somebody can look it up.
  assert.equal(explainProblem('NoSuchThing', words), words.other('NoSuchThing'));
  assert.equal(explainProblem('The rate limit does not reset in time', words), 'The rate limit does not reset in time');
});

test('a gap says which list it is, where, and what its developer has to send', () => {
  const gap = (title, scope, problem, expected = null) => explainGap({ title, scope, problem, expected }, words, (name) => nameOfScope(sourceOf('aws', ['000000000000/global']), name));

  assert.equal(gap('All resources', '000000000000/global', 'VIEW_NOT_CONFIGURED'), `All resources (AWS account 000000000000, global services): ${words.codes.VIEW_NOT_CONFIGURED}`);
  assert.equal(gap('IAM users', null, 'LIST_MISSING'), `IAM users: ${words.codes.LIST_MISSING}`);
  assert.equal(gap(null, null, 'RULES_MISSING'), words.codes.RULES_MISSING);
  assert.match(gap('People', null, 'FIELD_WRONG secondFactor', 'on, off, or unknown'), /The developer of the application has to correct the field secondFactor\. It must be on, off, or unknown$/);
});

test('a scope has the name that people use', () => {
  const nameOf = (kind, scope) => nameOfScope(sourceOf(kind, [scope]), scope);
  const aws = sourceOf('aws', ['000000000000/global', '000000000000/us-east-1', '111122223333/us-east-1']);

  assert.deepEqual(namesOfScopes(aws, aws.scopes), ['AWS account 000000000000 (global services, us-east-1)', 'AWS account 111122223333 (us-east-1)']);
  assert.deepEqual(['project:shop', 'organization:42'].map((scope) => nameOf('gcp', scope)), ['Google Cloud project shop', 'Google Cloud organization 42']);
  assert.equal(nameOf('github', 'acme'), 'GitHub organization acme');
  assert.equal(nameOf('gitlab', 'acme@gitlab.example.com'), 'GitLab group acme on gitlab.example.com');
  assert.equal(nameOf('directory', 'acme.example/entra'), 'Microsoft Entra acme.example');
  assert.equal(nameOf('oci', 'ocid1.tenancy.oc1..aaaabbbbcccc'), 'Oracle Cloud tenancy …bbcccc');
  assert.equal(nameOf('linux', 'db-1'), 'server db-1');
  assert.equal(nameOf('directory', 'acme.example/okta'), 'Company sign-in acme.example/okta', 'An unknown product is no Keycloak');
  assert.equal(nameOf('crm', 'main'), 'Customer CRM main', 'The name comes from the catalog file');
  assert.equal(nameOf('erp', 'main'), 'erp main', 'A kind without a name');
});
