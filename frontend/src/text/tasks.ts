import { plural } from './plural.ts';

/** Work that repeats, and the meetings that it fits into. */
export const tasksText = {
  task: {
    crumb: 'Recurring task',
    owner: 'Done by',
    every: 'Frequency',
    next: 'Next due',
    due: 'Due',
    results: 'Result',
    last: 'Last done',
    never: 'never',
    how: 'Steps',
    accepted: 'Good evidence',
    rejected: 'Not accepted as evidence',
    record: 'Record result',
    result: 'Result',
    resultHint: 'What you found and what you changed',
    where: 'Evidence',
    whereHint: 'Link to the ticket or folder',
    nextBy: 'Next due',
    tooLate: 'Later than the frequency allows',
    earlier: 'Earlier results',
    session: 'Meeting',
    close: 'Stop this task',
    closeText: 'The task leaves all lists. Earlier results are kept.',
    plan: 'Schedule',
    scheduled: 'Scheduled',
    planTitle: 'New recurring task',
    first: 'First due',
    intervals: { 1: 'Monthly', 3: 'Quarterly', 6: 'Every 6 months', 12: 'Yearly' } as Readonly<Record<number, string>>
  },
  session: {
    names: { 'quarterly-check': 'Quarterly review', 'leadership-hour': 'Management review', 'engineering-drill': 'Engineering drill', people: 'Yearly training', 'independent-check': 'Independent review' } as Readonly<Record<string, string>>,
    lead: (count: number, every: string) => `${plural(count, 'task', 'tasks')}, ${every.toLowerCase()}`,
    tab: 'Recurring tasks',
    tasks: (count: number) => plural(count, 'task', 'tasks'),
    notPlanned: 'not scheduled',
    open: (count: number) => `${count} not scheduled`,
    planAll: (count: number) => `Schedule ${count}`,
    planText: (count: number) => `${plural(count, 'task is', 'tasks are')} not scheduled`,
    write: 'Record results',
    save: (count: number) => (count === 0 ? 'Save' : `Save ${plural(count, 'result', 'results')}`),
    nothing: 'Enter at least one result',
    saved: (count: number) => `${plural(count, 'result', 'results')} saved`
  }
};
