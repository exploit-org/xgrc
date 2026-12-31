import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { APPLICATION_SIGN_INS, applicationCommands, applicationOf, applicationSettings, connectId, DEVICE_SETUPS, ENROLL_COMMANDS, kindOf, MODULE_FILES, MODULE_SETUPS, SETTINGS_FILES, SETUP_GUIDES, SETUPS, THING_SETUPS } from '../src/constant/collector.ts';
import { APPLICATION_GUIDE } from '../src/constant/guides.ts';

const SERVER = 'https://xgrc.example.com';
const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
const guidePath = (setup) => `deploy/${SETUP_GUIDES[setup].name}/README.md`;

/** Every variable of a Terraform module, and whether it works without a value. */
function variablesOf(cloud) {
  return new Map([...read(`deploy/${cloud}/variables.tf`).matchAll(/^variable "(\w+)" \{([\s\S]*?)^\}/gm)].map(([, name, body]) => [name, /^\s+default\s+=/m.test(body)]));
}

const MODULES = { aws: ['server_url', 'image', 'regions'], azure: ['server_url', 'image', 'subscription_id', 'ssh_public_key'], gcp: ['server_url', 'image', 'project', 'scope'], oci: ['server_url', 'image', 'tenancy_id', 'home_region', 'compartment_id'] };
/** Its code goes to the machine without Terraform. */
const CODE_APART = ['oci'];

test('terraform.tfvars has exactly the names that each module reads', () => {
  assert.deepEqual(Object.keys(MODULES), [...MODULE_SETUPS, ...CODE_APART]);

  for (const [cloud, expected] of Object.entries(MODULES)) {
    const variables = variablesOf(cloud);
    const settings = SETTINGS_FILES[cloud].content(SERVER);
    const names = [...settings.matchAll(/^(\w+) = /gm)].map(([, name]) => name);

    assert.deepEqual(names, expected);
    assert.deepEqual(names.filter((name) => !variables.has(name)), []);
    assert.deepEqual([...variables].filter(([name, optional]) => !optional && !names.includes(name)), [], `${cloud}: the module needs another value`);
    assert.match(settings, /^server_url = "https:\/\/xgrc\.example\.com"$/m);
    assert.equal(variables.has('invitation_code') && variables.has('invitation_number'), !CODE_APART.includes(cloud));
    assert.equal(MODULE_FILES[cloud], `/guides/xgrc-collector-${cloud}.zip`);
  }
});

test('the blanks of terraform.tfvars cannot pass by mistake', () => {
  const pattern = /@sha256:\[0-9a-f\]\{64\}\$/;

  for (const cloud of Object.keys(MODULES)) {
    assert.match(read(`deploy/${cloud}/variables.tf`), pattern, `${cloud}: Terraform no longer refuses an image without a digest`);
    assert.doesNotMatch(SETTINGS_FILES[cloud].content(SERVER), /@sha256:[0-9a-f]{64}"/);
  }
});

test('the commands are the ones of the guides, and none has the code in it', () => {
  const guides = { github: [/collector-github\.key/, /xgrc-collector-github enroll/], gitlab: [/sudo install -d -o 185 -g 0 -m 700 \/etc\/xgrc/, /xgrc-collector-gitlab enroll/, /--env-file \/etc\/xgrc\/collector-gitlab\.env/], linux: [/org\.exploit\.xgrc\.collector\.linux\.Application enroll/, /xgrc-collector-linux\.timer/, /xgrc-collector-linux\.service/], aws: [/TF_VAR_invitation_code/, /terraform init/, /terraform apply/], azure: [/TF_VAR_invitation_code/, /terraform init/, /terraform apply/], gcp: [/TF_VAR_invitation_code/, /terraform init/, /terraform apply/], oci: [/terraform init/, /terraform apply/, /oci os object put --bucket-name xgrc-collector-invitation --name code --force --file invite\.txt/] };

  for (const kind of THING_SETUPS) {
    const command = ENROLL_COMMANDS[kind](SERVER).join('\n');
    const guide = read(guidePath(kind));

    for (const part of guides[kind]) {
      assert.match(command, part);
      assert.match(guide, part, `${kind}: the guide has changed`);
    }

    assert.match(command, /invite\.txt/);
  }
});

const PROVIDERS = { google: 'google', microsoft: 'entra', keycloak: 'keycloak', 'aws-people': 'aws' };

test('the commands for a sign-in are word for word the ones of the guide, which shows them for Keycloak', () => {
  const guide = read('deploy/directory/README.md').replaceAll(/\\\n\s+/g, '');

  for (const [setup, provider] of Object.entries(PROVIDERS)) {
    const commands = ENROLL_COMMANDS[setup](SERVER);

    assert.equal(commands.length, 3);
    assert.ok(guide.includes(commands[0]), 'The program in the container has to write its key');
    assert.match(commands[1], / < invite\.txt$/);
    for (const command of commands.slice(1)) assert.ok(command.includes(`collector-${provider}`) && guide.includes(command.replaceAll(`collector-${provider}`, 'collector-keycloak')), command);
  }
});

test('the settings of GitLab have only names that its guide explains', () => {
  const names = [...SETTINGS_FILES.gitlab.content(SERVER).matchAll(/^(\w+)=/gm)].map(([, key]) => key);

  assert.ok(names.includes('XGRC_GITLAB_GROUPS'));
  assert.deepEqual(names.filter((key) => !read(guidePath('gitlab')).includes(key)), []);
});

test('the settings of each sign-in have only names that its guide explains', () => {
  for (const [setup, provider] of Object.entries(PROVIDERS)) {
    const { name, content } = SETTINGS_FILES[setup];
    const names = [...content(SERVER).matchAll(/^(\w+)=/gm)].map(([, key]) => key);
    const guide = read(guidePath(setup));

    assert.equal(name, `collector-${provider}.env`);
    assert.match(content(SERVER), new RegExp(`^XGRC_DIRECTORY_PROVIDER=${provider}$`, 'm'));
    assert.deepEqual(names.filter((key) => !guide.includes(key)), [], `${setup}: the guide does not know these`);
  }
});

test('the commands and settings of each laptop tool are the ones of the guide, which shows them for Fleet', () => {
  const guide = read('deploy/devices/README.md');
  const shown = guide.replaceAll(/\\\n\s+/g, '');

  for (const setup of DEVICE_SETUPS) {
    const commands = ENROLL_COMMANDS[setup](SERVER);
    const { name, content } = SETTINGS_FILES[setup];
    const names = [...content(SERVER).matchAll(/^#?(XGRC_\w+)=/gm)].map(([, key]) => key);

    for (const command of commands) assert.ok(shown.includes(command.replaceAll(`collector-${setup}`, 'collector-fleet')), command);
    assert.equal(name, `collector-${setup}.env`);
    assert.match(content(SERVER), new RegExp(`^XGRC_DEVICES_PROVIDER=${setup}$`, 'm'));
    assert.deepEqual(names.filter((key) => !guide.includes(`\`${key}\``) && !guide.includes(`${key}=`)), [], `${setup}: the guide does not know these`);
    assert.equal(guidePath(setup), 'deploy/devices/README.md');
    assert.equal(kindOf(setup), 'devices');
  }
});

test('the commands and settings of an application are the ones of the guide, which shows them for a CRM', () => {
  const guide = read(`deploy/${APPLICATION_GUIDE.name}/README.md`);
  const shown = guide.replaceAll(/\\\n\s+/g, '');

  for (const command of applicationCommands('crm', SERVER)) assert.ok(shown.includes(command), command);

  for (const signIn of APPLICATION_SIGN_INS) {
    const { name, place, content } = applicationSettings('crm', signIn);
    const names = [...content(SERVER).matchAll(/^#?(XGRC_\w+)=/gm)].map(([, key]) => key);

    assert.equal(`${place}/${name}`, '/etc/xgrc-crm/collector.env');
    assert.ok(names.includes('XGRC_APP_URL'));
    assert.equal(names.includes('XGRC_APP_TOKEN_FILE'), signIn === 'token');
    assert.equal(names.includes('XGRC_APP_CLIENT_SECRET_FILE'), signIn === 'account');
    assert.deepEqual(names.filter((key) => !guide.includes(key)), []);
  }
});

test('two installations of one application share neither a key nor a name', () => {
  const [first, second] = ['crm', 'crm-2'].map((id) => applicationCommands(id, SERVER).join('\n'));

  assert.match(first, /-v \/etc\/xgrc-crm:/);
  assert.match(second, /-v \/etc\/xgrc-crm-2:/);
  assert.match(second, /--name xgrc-collector-crm-2 /);
});

test('an application never takes the address of one of our setups', () => {
  for (const kind of ['aws', 'directory', 'devices', 'github', 'linux']) assert.equal(connectId(kind), kind);
  for (const kind of ['crm', 'fleet', 'google', 'jamf']) {
    assert.ok(!SETUPS.includes(connectId(kind)), kind);
    assert.equal(applicationOf(connectId(kind)), kind);
  }

  assert.equal(applicationOf('fleet'), null);
});
