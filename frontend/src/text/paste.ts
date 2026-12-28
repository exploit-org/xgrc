import { plural } from './plural.ts';

/** Rows from a spreadsheet. */
export const pasteText = {
  paste: {
    open: 'Import table',
    titles: { computer: 'Import laptops', vendor: 'Import vendors' },
    label: 'Paste rows from a spreadsheet',
    placeholder: { computer: 'MacBook Pro 14; C02X1; Theo Brandt', vendor: 'Slack; chat; Dana Weiss' },
    header: 'The first row has column names',
    column: (number: number, sample: string) => `Column ${number}: ${sample}`,
    noColumn: 'Same for all rows',
    forAll: (field: string) => `${field}, for all rows`,
    fields: { serial: 'Serial number', model: 'Model', holder: 'Assigned to', issuedOn: 'Issued on', name: 'Name', purpose: 'Purpose', owner: 'Owner' },
    preview: 'Preview',
    ready: (count: number) => `${plural(count, 'row', 'rows')} ready`,
    wrong: (count: number) => `${plural(count, 'row', 'rows')} with a problem, not imported`,
    problems: {
      missing: (field: string) => `Missing: ${field}`,
      tooLong: (field: string) => `Too long: ${field}`,
      nobody: (name: string) => `"${name}" is not in the list of people`,
      twice: 'Duplicate row',
      known: 'Already exists',
      day: (value: string) => `Use the format 2026-03-12 instead of "${value}"`
    },
    action: (count: number) => (count === 0 ? 'Import' : `Import ${count}`),
    progress: (done: number, total: number) => `${done} of ${total}`,
    finished: (count: number) => `${count} imported`,
    failed: (count: number) => `${count} not imported`
  }
};
