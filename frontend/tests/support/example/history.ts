import type { DecidedProposal } from '../../../src/model/api.gen.ts';
import { controlOf } from './catalog.ts';
import type { PersonId, Role } from './people.ts';

type Step = { readonly person: PersonId; readonly daysAgo: number; readonly from: readonly Role[]; readonly to: readonly Role[] };

/** How the roles of the example came to be, the newest first. The last step of each person gives the roles of today. */
export const ROLE_STEPS: readonly Step[] = [
  { person: 'lena', daysAgo: 1, from: [], to: ['AUDITOR'] },
  { person: 'oskar', daysAgo: 6, from: [], to: ['AUDITOR'] },
  { person: 'kaan', daysAgo: 24, from: [], to: ['ADMINISTRATOR'] },
  { person: 'dana', daysAgo: 74, from: ['LEAD', 'APPROVER'], to: ['LEAD'] },
  { person: 'mira', daysAgo: 74, from: ['ADMINISTRATOR'], to: ['ADMINISTRATOR', 'APPROVER'] },
  { person: 'anna', daysAgo: 80, from: [], to: ['APPROVER'] },
  { person: 'mira', daysAgo: 83, from: [], to: ['ADMINISTRATOR'] },
  { person: 'dana', daysAgo: 83, from: [], to: ['LEAD', 'APPROVER'] }
];

type Past<T> = Omit<T, 'proposedAt' | 'decidedAt'> & { readonly daysAgo: number };

/** Answers of the last weeks: a yes, a no with a reason, and one from the time when there was no second person. */
export const DECIDED: readonly Past<DecidedProposal>[] = [
  {
    id: 'p-old-3',
    author: 'Dana Weiss',
    daysAgo: 3,
    items: [
      {
        kind: 'TASK',
        target: { kind: 'TASK', id: 'restore-test' },
        name: 'Try to restore a backup',
        reasons: ['TASK_LESS_OFTEN'],
        why: null,
        changes: [{ field: 'intervalMonths', from: '12', to: '24' }]
      }
    ],
    confirmed: false,
    decidedBy: 'Anna Kraus',
    comment: 'Once in two years is too late to learn that a backup is empty',
    ownReason: null
  },
  {
    id: 'p-old-2',
    author: 'Dana Weiss',
    daysAgo: 30,
    items: [{ kind: 'CONTROL_DECISION', target: { kind: 'ASSET', id: 'a-account' }, name: `${controlOf('access.key-rotation').title}: tinybarge-main`, reasons: ['CONTROL_DECIDED'], why: 'The old billing program needs this key until it moves in February', changes: [{ field: 'kind', from: null, to: 'EXCEPTION' }] }],
    confirmed: true,
    decidedBy: 'Anna Kraus',
    comment: null,
    ownReason: null
  },
  {
    id: 'p-old-1',
    author: 'Dana Weiss',
    daysAgo: 82,
    items: [{ kind: 'SYSTEM', target: { kind: 'SYSTEM', id: 'site' }, name: 'Website', reasons: ['LEFT_OUT_OF_AUDIT'], why: 'It holds only public pages', changes: [{ field: 'audited', from: 'true', to: 'false' }] }],
    confirmed: true,
    decidedBy: 'Dana Weiss',
    comment: null,
    ownReason: 'There were only two of us then'
  }
];
