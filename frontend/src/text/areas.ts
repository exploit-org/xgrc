import { plural } from './plural.ts';

/** "AWS", "AWS and GitHub", "AWS, GitHub and Google". */
export function listOf(names: readonly string[]): string {
  return names.length < 2 ? names.join() : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
}

/** Who answers for the five areas, and the first day of a company. */
export const areasText = {
  owners: {
    title: 'Owners',
    areas: 'Areas',
    systems: 'Systems',
    choose: 'Choose',
    transfer: 'Transfer',
    transferOf: (name: string) => `Transfer: ${name}`,
    chooseFor: (name: string) => `Choose an owner: ${name}`,
    given: (area: string, person: string) => `${area}: ${person}`,
    moves: (controls: number, findings: number) => `${plural(controls, 'control', 'controls')} and ${plural(findings, 'open finding', 'open findings')} move to the new owner.`,
    notSeen: 'hasn’t seen it yet',
    notAccepted: 'not accepted yet',
    from: (area: string) => `owner of ${area}`,
    refused: (name: string, reason: string) => `Not ${name}: ${reason}`,
    group: (role: string, group: string) => `Needs the role ${role}. Group ${group} in the company sign-in`,
    youOwn: (areas: readonly string[]) => `You own ${listOf(areas)}.`,
    notYours: 'Not yours?',
    notMine: 'Not mine',
    notMineWhy: 'Reason',
    notMineHint: 'I only pay the invoices',
    handedBack: (area: string) => `${area} goes back to the security lead`,
    find: 'Name',
    more: (count: number) => `${count} more`,
    addPerson: '+ Person',
    runsSecurity: 'Runs security',
    decides: 'Has the final decision',
    because: { YOU: 'You', APPROVER: 'Approver', ADMINISTRATOR: 'Administrator' },
    administratorIn: (places: readonly string[]) => `Administrator in ${listOf(places)}`,
    controls: (count: number) => plural(count, 'control', 'controls'),
    counts: ({ working, broken, planned, unseen, nothing }: { readonly working: number; readonly broken: number; readonly planned: number; readonly unseen: number; readonly nothing: number }) =>
      [`${working} working`, broken > 0 && `${broken} broken`, planned > 0 && `${planned} planned`, unseen > 0 && `${unseen} without a source`, nothing > 0 && `${nothing} nothing to check`].filter(Boolean).join(', '),
    allWorking: (working: number, all: number) => `${working} of ${all} controls working`
  },
  start: {
    title: 'Owners',
    without: (count: number) => (count === 1 ? 'control without an owner' : 'controls without an owner'),
    continue: 'Continue',
    of: (count: number, all: number) => `${count} of ${all}`,
    summary: 'Summary',
    after: 'After the start',
    tasks: (count: number) => `${plural(count, 'recurring task gets', 'recurring tasks get')} a date`,
    policies: (count: number) => `${plural(count, 'policy gets', 'policies get')} a draft`,
    blanks: (count: number, security: string, decisions: string) => (count === 0 ? `${decisions} approves the policies` : `${security} fills in ${plural(count, 'blank', 'blanks')}, ${decisions} approves the policies`),
    start: 'Start',
    back: 'Back'
  }
};
