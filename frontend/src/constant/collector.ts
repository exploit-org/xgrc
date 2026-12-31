import type { NewInvitation } from '../model/api.gen.ts';
import { moduleFile, type GuidePlace } from './guides.ts';
import type { IconName } from './icons.ts';

/** Where the things of a company are. */
export const THING_SETUPS = ['aws', 'azure', 'gcp', 'oci', 'github', 'gitlab', 'linux'] as const;
/** What people sign in through. One program reads all of them. */
export const PEOPLE_SETUPS = ['google', 'microsoft', 'keycloak', 'aws-people'] as const;
/** What the company manages its laptops with. One program reads all of them. */
export const DEVICE_SETUPS = ['fleet', 'intune', 'jamf'] as const;
export const SETUPS = [...THING_SETUPS, ...PEOPLE_SETUPS, ...DEVICE_SETUPS] as const;
export type Setup = (typeof SETUPS)[number];
type PeopleSetup = (typeof PEOPLE_SETUPS)[number];
type DeviceSetup = (typeof DEVICE_SETUPS)[number];

export const SETUP_ICONS: Readonly<Record<Setup, IconName>> = { aws: 'amazon', azure: 'microsoft', gcp: 'google', github: 'github', gitlab: 'gitlab', linux: 'server', oci: 'oracle', google: 'google', microsoft: 'microsoft', keycloak: 'keycloak', 'aws-people': 'amazon', fleet: 'laptop', intune: 'microsoft', jamf: 'laptop' };

/** The kind of all sources that people sign in through. */
export const DIRECTORY = 'directory';
/** The kind of all tools that manage laptops. */
export const DEVICES = 'devices';

export const SOURCE_ID_PATTERN = /^[a-z0-9][a-z0-9-]{0,62}$/;
export const INVITATION_FILE = 'invite.txt';
const DEVICES_IMAGE = 'xgrc-collector-devices';

/**
 * The commands of the guides. The code comes from the file, because a code in the command
 * line stays in the history of the shell and other processes can see it.
 */
export const ENROLL_COMMANDS: Readonly<Record<Setup, (server: string) => readonly string[]>> = {
  aws: applyModule,
  azure: applyModule,
  gcp: applyModule,
  github: (server) => [
    directoryCommand('/etc/xgrc'),
    `docker run --rm -i -v /etc/xgrc:/etc/xgrc -e XGRC_KEY_FILE=/etc/xgrc/collector-github.key xgrc-collector-github enroll ${server} < ${INVITATION_FILE}`
  ],
  gitlab: containerCommands('collector-gitlab', 'xgrc-collector-gitlab'),
  linux: (server) => [
    `sudo XGRC_KEY_FILE=/etc/xgrc/collector-linux.key jre/bin/java -cp 'lib/*' org.exploit.xgrc.collector.linux.Application enroll ${server} < ${INVITATION_FILE}`,
    'sudo systemctl start xgrc-collector-linux.service',
    'sudo systemctl enable --now xgrc-collector-linux.timer'
  ],
  oci: () => ['terraform init', 'terraform apply', `oci os object put --bucket-name xgrc-collector-invitation --name code --force --file ${INVITATION_FILE}`],
  google: directoryCommands('google'),
  microsoft: directoryCommands('entra'),
  keycloak: directoryCommands('keycloak'),
  'aws-people': directoryCommands('aws'),
  fleet: containerCommands('collector-fleet', DEVICES_IMAGE),
  intune: containerCommands('collector-intune', DEVICES_IMAGE),
  jamf: containerCommands('collector-jamf', DEVICES_IMAGE)
};

/** In the directory with the module of the cloud. */
function applyModule(): readonly string[] {
  return ['terraform init', `TF_VAR_invitation_code="$(cat ${INVITATION_FILE})" terraform apply`];
}

/** The words of XGRC_DIRECTORY_PROVIDER. */
type DirectoryProvider = 'google' | 'entra' | 'keycloak' | 'aws';

/** Each provider has its own key, so two of them can run on one machine. */
function directoryCommands(provider: DirectoryProvider): (server: string) => readonly string[] {
  return containerCommands(`collector-${provider}`, 'xgrc-collector-directory');
}

/** The program in our containers. It has to write its key, and Docker reads the settings as the person who calls it. */
function directoryCommand(path: string): string {
  return `sudo install -d -o 185 -g 0 -m 700 ${path}`;
}

/** Enrolls once, and then keeps reading. */
function containerCommands(name: string, image: string): (server: string) => readonly string[] {
  return (server) => [
    directoryCommand('/etc/xgrc'),
    `sudo docker run --rm -i -v /etc/xgrc:/etc/xgrc --env-file /etc/xgrc/${name}.env ${image} enroll ${server} < ${INVITATION_FILE}`,
    `sudo docker run -d --name xgrc-${name} --restart unless-stopped --read-only --tmpfs /tmp --cap-drop ALL --security-opt no-new-privileges -v /etc/xgrc:/etc/xgrc:ro --env-file /etc/xgrc/${name}.env ${image}`
  ];
}

const MODULE_SETTINGS_FILE = 'terraform.tfvars';
/** What Terraform needs, for a person who has only XGRC. */
export const MODULE_FILES: Partial<Record<Setup, string>> = { aws: moduleFile('aws'), azure: moduleFile('azure'), gcp: moduleFile('gcp'), oci: moduleFile('oci') };
/** The sources whose module takes the code from Terraform. */
export const MODULE_SETUPS: readonly Setup[] = ['aws', 'azure', 'gcp'];
/** AWS needs up to this time to find all resources of an account for the first time. */
export const AWS_LIST_COMPLETE_MS = 36 * 3_600_000;

/** Settings of deploy/<cloud>/variables.tf. The page knows the first one. The others are blanks that Terraform refuses. */
function moduleSettings(cloud: string, blanks: readonly string[]): SettingsFile {
  const image = ['', '# The collector image in your registry, with its digest', `image = "<registry>/xgrc/collector-${cloud}@sha256:<digest>"`];

  return { name: MODULE_SETTINGS_FILE, place: null, content: (server) => [`server_url = "${server}"`, ...image, ...blanks, ''].join('\n') };
}

/** @property place where the commands expect the file. Null for the folder with the files of Terraform */
export type SettingsFile = { readonly name: string; readonly place: string | null; content(server: string): string };

/** Blanks look the same everywhere, and every program refuses them. */
function directorySettings(provider: DirectoryProvider, settings: readonly string[]): SettingsFile {
  return containerSettings(`collector-${provider}`, [`XGRC_DIRECTORY_PROVIDER=${provider}`, ...settings]);
}

/** The words of XGRC_DEVICES_PROVIDER are the names of the setups. */
function deviceSettings(provider: DeviceSetup, settings: readonly string[]): SettingsFile {
  return containerSettings(`collector-${provider}`, [`XGRC_DEVICES_PROVIDER=${provider}`, ...settings]);
}

function containerSettings(name: string, settings: readonly string[]): SettingsFile {
  return { name: `${name}.env`, place: '/etc/xgrc', content: () => [`XGRC_KEY_FILE=/etc/xgrc/${name}.key`, ...settings, ''].join('\n') };
}

/** Only the person knows some values, so the file has clear blanks for them. */
export const SETTINGS_FILES: Partial<Record<Setup, SettingsFile>> = {
  aws: moduleSettings('aws', ['', '# Every region that you use', 'regions = ["<region>"]']),
  azure: moduleSettings('azure', ['', '# The subscription for the collector itself', 'subscription_id = "<subscription>"', '', '# Azure creates no machine without one. The network of the machine denies SSH', 'ssh_public_key = "<public key>"']),
  gcp: moduleSettings('gcp', ['', '# The project for the collector itself', 'project = "<project>"', '', '# What to read, with everything below it', 'scope = "organizations/<number>"']),
  oci: moduleSettings('oci', ['', '# The tenancy to read, and its home region', 'tenancy_id = "<tenancy>"', 'home_region = "<region>"', '', '# The compartment for the collector itself', 'compartment_id = "<compartment>"']),
  gitlab: containerSettings('collector-gitlab', ['XGRC_GITLAB_URL=https://gitlab.com', 'XGRC_GITLAB_GROUPS=<group>', 'XGRC_GITLAB_TOKEN_FILE=/etc/xgrc/gitlab-token']),
  google: directorySettings('google', ['XGRC_GOOGLE_CUSTOMER_ID=<customer>', 'XGRC_GOOGLE_KEY_FILE=/etc/xgrc/google.json']),
  microsoft: directorySettings('entra', ['XGRC_ENTRA_TENANT_ID=<tenant>', 'XGRC_ENTRA_CLIENT_ID=<application>', 'XGRC_ENTRA_CERTIFICATE_FILE=/etc/xgrc/entra.crt', 'XGRC_ENTRA_KEY_FILE=/etc/xgrc/entra.key']),
  keycloak: directorySettings('keycloak', ['XGRC_KEYCLOAK_URL=<https://your-keycloak>', 'XGRC_KEYCLOAK_REALM=<realm>', 'XGRC_KEYCLOAK_CLIENT_ID=xgrc-directory', 'XGRC_KEYCLOAK_CLIENT_SECRET_FILE=/etc/xgrc/keycloak-secret']),
  'aws-people': directorySettings('aws', ['XGRC_AWS_REGION=<region>']),
  fleet: deviceSettings('fleet', [
    'XGRC_FLEET_URL=<https://your-fleet>',
    'XGRC_FLEET_TOKEN_FILE=/etc/xgrc/fleet-token',
    '',
    '# Remove the # to use one of these. The number is at the end of the address of the policy or label in Fleet',
    '#XGRC_FLEET_SCREEN_LOCK_POLICY=<policy>',
    '#XGRC_FLEET_OS_POLICY=<policy>',
    '# Only laptops with this label, if Fleet manages servers too',
    '#XGRC_FLEET_LABEL=<label>'
  ]),
  intune: deviceSettings('intune', ['XGRC_ENTRA_TENANT_ID=<tenant>', 'XGRC_ENTRA_CLIENT_ID=<application>', 'XGRC_ENTRA_CERTIFICATE_FILE=/etc/xgrc/intune.crt', 'XGRC_ENTRA_KEY_FILE=/etc/xgrc/intune.key']),
  jamf: deviceSettings('jamf', ['XGRC_JAMF_URL=<https://your-company.jamfcloud.com>', 'XGRC_JAMF_CLIENT_ID=<client>', 'XGRC_JAMF_CLIENT_SECRET_FILE=/etc/xgrc/jamf-secret'])
};

export function isPeopleSetup(setup: Setup): setup is PeopleSetup {
  return PEOPLE_SETUPS.some((item) => item === setup);
}

export function isDeviceSetup(setup: Setup): setup is DeviceSetup {
  return DEVICE_SETUPS.some((item) => item === setup);
}

/** The kind of source that the server knows. */
export function kindOf(setup: Setup): NewInvitation['kind'] {
  if (isDeviceSetup(setup)) return DEVICES;

  return isPeopleSetup(setup) ? DIRECTORY : setup;
}

const OWN_KINDS: readonly string[] = SETUPS.map(kindOf);
/** No kind has a dot, so an application with the name of a setup still has an address of its own. */
const APPLICATION_START = 'app.';

/** Where one source of this kind is connected. Every kind that is not ours is an application. */
export function connectId(kind: string): string {
  return OWN_KINDS.includes(kind) ? kind : `${APPLICATION_START}${kind}`;
}

/** The part of the address where somebody names an application that XGRC does not know yet. */
export const NEW_APPLICATION = 'app';
/** The first part of every ID in the rules of an application. The server knows which ones are taken. */
export const APPLICATION_PATTERN = /^[a-z][a-z0-9-]{0,31}$/;

/** The application that an address of the connection is about, or null. */
export function applicationOf(connectId: string): string | null {
  return connectId.startsWith(APPLICATION_START) ? connectId.slice(APPLICATION_START.length) : null;
}

/** How the collector signs in to an application. */
export const APPLICATION_SIGN_INS = ['account', 'token'] as const;
export type ApplicationSignIn = (typeof APPLICATION_SIGN_INS)[number];
const APPLICATION_SECRETS: Readonly<Record<ApplicationSignIn, readonly string[]>> = {
  account: ['XGRC_APP_ISSUER=<https://your-identity-provider>', 'XGRC_APP_CLIENT_ID=<client>', 'XGRC_APP_CLIENT_SECRET_FILE=/etc/xgrc/secret', '# Microsoft Entra ID needs a scope. Remove the #', '#XGRC_APP_TOKEN_SCOPE=<scope>'],
  token: ['XGRC_APP_TOKEN_FILE=/etc/xgrc/token']
};

/** Each application has a directory of its own, because each has a collector with its own key. */
export function applicationDirectory(sourceId: string): string {
  return `/etc/xgrc-${sourceId}`;
}

export function applicationSettings(sourceId: string, signIn: ApplicationSignIn): SettingsFile {
  return { name: 'collector.env', place: applicationDirectory(sourceId), content: () => ['XGRC_KEY_FILE=/etc/xgrc/collector.key', 'XGRC_APP_URL=<https://your-application/v1/xgrc>', ...APPLICATION_SECRETS[signIn], ''].join('\n') };
}

/** The last command reads once. */
export function applicationCommands(sourceId: string, server: string): readonly string[] {
  const directory = applicationDirectory(sourceId);

  return [
    directoryCommand(directory),
    `sudo docker run --rm -i -v ${directory}:/etc/xgrc --env-file ${directory}/collector.env xgrc-collector-app enroll ${server} < ${INVITATION_FILE}`,
    `sudo docker run --rm --name xgrc-collector-${sourceId} --read-only --tmpfs /tmp --cap-drop ALL --security-opt no-new-privileges -v ${directory}:/etc/xgrc --env-file ${directory}/collector.env xgrc-collector-app once`
  ];
}

/** The part about this step. A guide about several products has one for each. */
export const SETUP_GUIDES: Readonly<Record<Setup, GuidePlace>> = {
  aws: { name: 'aws', part: 'connect-an-account' },
  azure: { name: 'azure', part: 'connect-a-tenant' },
  gcp: { name: 'gcp', part: 'connect-an-organization' },
  oci: { name: 'oci', part: 'connect-a-tenancy' },
  github: { name: 'github', part: 'create-the-app' },
  gitlab: { name: 'gitlab', part: 'create-the-token' },
  linux: { name: 'linux', part: 'install' },
  google: { name: 'directory', part: 'google-workspace' },
  microsoft: { name: 'directory', part: 'microsoft-entra' },
  keycloak: { name: 'directory', part: 'keycloak' },
  'aws-people': { name: 'directory', part: 'aws-iam-identity-center' },
  fleet: { name: 'devices', part: 'fleet' },
  intune: { name: 'devices', part: 'microsoft-intune' },
  jamf: { name: 'devices', part: 'jamf-pro' }
};

export const EXAMPLE_SOURCE_IDS: Readonly<Record<Setup, string>> = { aws: 'aws', azure: 'azure', gcp: 'google-cloud', github: 'github', gitlab: 'gitlab', linux: 'server', oci: 'oracle-cloud', google: 'google', microsoft: 'microsoft', keycloak: 'keycloak', 'aws-people': 'aws-people', fleet: 'fleet', intune: 'intune', jamf: 'jamf' };

/** The options of VerifyCommand.java. */
export const VERIFY_COMMAND = {
  base: 'xgrc verify package.zip',
  serverKey: (keyId: string) => `--server-key ${keyId}`,
  sourceKey: (id: string, keyId: string) => `--source-key ${id}=${keyId}`
} as const;
