import { readFileSync } from 'node:fs';

const CONTRACT = readFileSync(new URL('../../../openapi.yaml', import.meta.url), 'utf8');

/** Every kind of thing that the server can name, from the contract itself. */
export const TARGET_KINDS = /\n {4}Target:\n(?:.*\n)*? {8}kind: \{ type: string, enum: \[([^\]]*)\]/
  .exec(CONTRACT)[1]
  .split(', ');

/** One of each in the example. A new kind needs a line here, and with it a page. */
export const EXAMPLE_TARGETS = {
  AREA: 'technology',
  START: '',
  POLICY_BLANKS: '',
  POLICY_APPROVALS: '',
  PROPOSALS: '',
  ASSET: 'a-edge',
  SYSTEM: 'shop',
  VENDOR: 'stripe',
  RISK: 'stolen-sign-in',
  POLICY: 'access-control',
  TASK: 'restore-test',
  SOURCE: 'aws-production',
  APPLICATION: 'crm',
  CONTROL: 'continuity.restore',
  REQUIREMENT: 'soc2/CC6.1',
  FINDING: 'a-orders.aws.rds-backups',
  COMPUTER: 'laptop',
  METHOD: '',
  APPLICABILITY: 'iso27001',
  SCOPE: 'soc2',
  PERSON: 'dana',
  ACCOUNTS: 'google-dana-tinybarge-example',
  DATA: 'customer-data',
  FRAMEWORK: 'soc2',
  INCIDENT: 'inc-1',
  INCIDENT_RULES: '',
  RETENTION: '',
  HOLD: 'hold-1',
  EVIDENCE: 'sha256',
  ACCESS_REVIEW: 'review-2'
};

/** A text or a file is a part of other pages and has none of its own. */
export const WITHOUT_PAGE = ['EVIDENCE'];
