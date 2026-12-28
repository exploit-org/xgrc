export type PolicyQuestion = {
  readonly ask: string;
  /** What small companies often answer. It is shown and never filled in by itself. */
  readonly usual: string;
};

/** The company is known from the sign-in, so nobody has to type it. */
export const COMPANY_PLACE = 'company';

/** One label for each empty place of the policy templates in the catalog. */
export const POLICY_QUESTIONS: Readonly<Record<string, PolicyQuestion>> = {
  'security lead': { ask: 'Security lead (role)', usual: 'co-founder' },
  'deputy security lead': { ask: 'Deputy security lead (role)', usual: 'backend lead' },
  'engineering lead': { ask: 'Engineering lead (role)', usual: 'backend lead' },
  'privacy contact': { ask: 'Privacy contact (role)', usual: 'operations manager' },
  'security contact': { ask: 'Internal security contact', usual: 'the #security channel' },
  'public security address': { ask: 'Public security address', usual: 'security@ your domain' },
  'ticket system': { ask: 'Ticket system', usual: 'GitHub Issues' },
  'password manager': { ask: 'Password manager', usual: '1Password' },
  'key management service': { ask: 'Key management service', usual: 'AWS KMS' },
  'status page': { ask: 'Status page', usual: 'status. your domain' },
  'first response time': { ask: 'First response time (hours)', usual: '4' },
  'alert response time': { ask: 'Alert response time (hours)', usual: '4' },
  'change notice period': { ask: 'Change notice period (days)', usual: '14' },
  'privacy response time': { ask: 'Privacy response time (days)', usual: '30' },
  'customer data deletion period': { ask: 'Customer data deletion period (days)', usual: '30' },
  'backup retention limit': { ask: 'Backup retention limit (days)', usual: '35' }
};

/** A new place in the catalog is asked by its own name until it gets a label here. */
export function questionFor(place: string): PolicyQuestion {
  return POLICY_QUESTIONS[place] ?? { ask: place, usual: '' };
}
