/** What the AI of the lead has written after the CRM was connected. */
export const AI_SUGGESTIONS = [
  { frameworkId: 'iso27001', requirementId: 'A.8.10', controlId: 'crm.exports-deleted', needed: true, reason: 'The requirement asks to delete data that nobody needs any more. This shows it for every export.' },
  { frameworkId: 'iso27001', requirementId: 'A.8.12', controlId: 'crm.exports-deleted', needed: false, reason: 'A copy that is gone cannot leak.' },
  { frameworkId: 'soc2', requirementId: 'CC6.1', controlId: 'crm.customer-admins-protected', needed: false, reason: 'It protects the sign-in of administrators outside of the company.' },
  { frameworkId: 'soc2', requirementId: null, controlId: 'crm.exports-deleted', needed: false, reason: 'The privacy criteria would fit, and the audit leaves them out.' }
] as const;
