/** Who may do what. Roles come from the sign-in of the company, so this page shows and does not change them. */
export const accessText = {
  access: {
    title: 'Access',
    tabs: { people: 'People', owners: 'Owners', responsibilities: 'Responsibilities', accounts: 'Accounts', access: 'Access', reviews: 'Access reviews' },
    roles: { ADMINISTRATOR: 'Administrator', LEAD: 'Security lead', APPROVER: 'Approver', AUDITOR: 'Auditor' },
    employee: 'Employee',
    /** One line about a person. */
    short: { ADMINISTRATOR: 'administrator', LEAD: 'security lead', APPROVER: 'approver', AUDITOR: 'auditor' },
    does: {
      ADMINISTRATOR: 'Connects and turns off sources',
      LEAD: 'Manages systems, risks, policies and tasks',
      APPROVER: 'Approves changes of others that lower protection',
      AUDITOR: 'Reads everything until a set day'
    },
    employeeDoes: 'Reads policies, works on own items',
    group: 'Group in the company sign-in',
    nobody: 'Nobody',
    who: 'Role assignments',
    since: (day: string) => `since ${day}`,
    decider: 'decides on high risks',
    auditors: 'Auditors',
    openUntil: (day: string) => `access until ${day}`,
    ended: (day: string) => `ended on ${day}`,
    closed: 'no access yet',
    openedBy: (name: string) => `granted by ${name}`,
    open: 'Grant access',
    close: 'Revoke now',
    until: 'Access until',
    save: 'Grant access',
    opened: 'Access granted',
    closedNow: 'Access revoked',
    changes: 'Role changes',
    noChanges: 'No changes.',
    got: (roles: string) => `added: ${roles}`,
    lost: (roles: string) => `removed: ${roles}`,
    own: 'Self-approved changes',
    noOwn: 'None.',
    alone: 'There is no second approver. Assign the Approver role to somebody else.',
    ignoredTitle: 'Auditor role ignored',
    ignored: 'An auditor cannot hold another role. Remove one of them in the company sign-in.',
    shut: { title: 'No access yet', ask: (names: readonly string[]) => `Ask ${names.join(' or ')} to grant access.`, askNobody: 'Ask the person who invited you.', again: 'Check again' },
    over: { title: 'Your access has ended', why: 'The company recorded that you left.', ask: (names: readonly string[]) => `If this is wrong, ask ${names.join(' or ')}.`, askNobody: 'If this is wrong, ask the person who runs security.' },
    auditorHome: { until: (day: string) => `Read access until ${day}`, tasks: 'Your tasks' }
  }
};
