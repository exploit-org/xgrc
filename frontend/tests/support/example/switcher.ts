import './switcher.css';

const VIEWS = {
  dana: 'Lead: Dana',
  anna: 'Approver: Anna',
  oskar: 'Auditor: Oskar',
  kaan: 'Administrator: Kaan',
  theo: 'Employee: Theo, owns the shop',
  sofia: 'Employee: Sofia, owns nothing',
  mira: 'Two roles: Mira',
  lena: 'Auditor without access: Lena',
  jonas: 'Has left: Jonas',
  quiet: 'Small company without incidents',
  large: 'Large company',
  empty: 'First run, one person with all roles',
  start: 'Before the start: Dana',
  started: 'After the start, as Theo',
  decides: 'After the start, as Anna'
} as const;

/** A small bar of the example, outside of the interface. A real installation does not have it. */
const bar = document.createElement('details');
const title = document.createElement('summary');

bar.className = 'example-views';
title.textContent = 'Example';
bar.append(title, ...Object.entries(VIEWS).map(([view, name]) => linkTo(view, name)));
document.body.append(bar);

function linkTo(view: string, name: string): HTMLAnchorElement {
  const link = document.createElement('a');

  link.href = `/example/${view}`;
  link.textContent = name;

  return link;
}
