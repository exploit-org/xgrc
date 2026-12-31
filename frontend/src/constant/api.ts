export const API = {
  me: '/v1/me',
  home: '/v1/home',
  myWork: '/v1/my-work',
  start: '/v1/start',
  areas: '/v1/areas',
  findings: '/v1/findings',
  assets: '/v1/assets',
  systems: '/v1/systems',
  data: '/v1/data',
  computers: '/v1/computers',
  readComputers: '/v1/read-computers',
  vendors: '/v1/vendors',
  vendorSuggestions: '/v1/vendor-suggestions',
  method: '/v1/method',
  riskTemplates: '/v1/risk-templates',
  risks: '/v1/risks',
  usualRisks: '/v1/risks/usual',
  controls: '/v1/controls',
  controlDecisions: '/v1/control-decisions',
  requirements: '/v1/requirements',
  scopes: '/v1/scopes',
  frameworks: '/v1/frameworks',
  responsibilities: '/v1/responsibilities',
  applicability: '/v1/applicability',
  people: '/v1/people',
  accounts: '/v1/accounts',
  accountAssignments: '/v1/accounts/assignments',
  policyTopics: '/v1/policy-topics',
  policyTemplates: '/v1/policy-templates',
  policyFiles: '/v1/policy-files',
  policies: '/v1/policies',
  usualPolicies: '/v1/policies/usual',
  policyBlanks: '/v1/policy-blanks',
  policyApprovals: '/v1/policy-approvals',
  taskTemplates: '/v1/task-templates',
  tasks: '/v1/tasks',
  usualTasks: '/v1/tasks/usual',
  sources: '/v1/sources',
  applications: '/v1/applications',
  invitations: '/v1/invitations',
  observations: '/v1/observations',
  handbook: '/v1/handbook',
  auditPackage: '/v1/audit-package',
  ownerships: '/v1/ownerships',
  proposals: '/v1/proposals',
  evidenceFiles: '/v1/evidence-files',
  privateTexts: '/v1/private-texts',
  incidents: '/v1/incidents',
  incidentSystems: '/v1/incident-systems',
  incidentRules: '/v1/incident-rules',
  incidentStatements: '/v1/incident-statements',
  retention: '/v1/retention',
  retentionClock: '/v1/retention/clock',
  accessReviews: '/v1/access-reviews',
  holds: '/v1/holds',
  access: '/v1/access',
  linkDrafts: '/v1/link-drafts',
  linkWork: '/v1/link-work',
  aiEntrance: '/v1/ai-entrance'
} as const;

export const SIGN_OUT_PATH = '/auth/logout';
/** Browsers do not send this header from another site, so it stops forged requests. */
export const REQUEST_HEADER = 'X-XGRC-Request';
export const REQUEST_HEADER_VALUE = '1';
export const REQUEST_TIMEOUT_MS = 30_000;
/** Files and packages can be large. */
export const TRANSFER_TIMEOUT_MS = 600_000;
export const SLOW_AFTER_MS = 5_000;
export const REFRESH_AFTER_MS = 60_000;
export const POLL_EVERY_MS = 3_000;
/** While a page shows a finding that somebody has fixed. The source itself looks only every few hours. */
export const POLL_CHECKED_MS = 10_000;
export const SIGN_IN_RETRY_MS = 30_000;
export const ENVELOPE_TYPE = 'application/vnd.xgrc.observation.v1+json';
