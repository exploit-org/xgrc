import type { CurrentUser, Person } from '../../../src/model/api.gen.ts';

export type Role = CurrentUser['roles'][number];
export type ExamplePerson = Person & {
  readonly id: string;
  readonly roles: readonly Role[];
  readonly email: string;
  readonly active: boolean;
};

const person = (id: string, name: string, roles: readonly Role[], active = true): ExamplePerson => ({
  id,
  subject: `subject-${id}`,
  name,
  roles,
  email: `${id}@tinybarge.example`,
  active
});

/** Every role alone, one person with two of them, two employees, an auditor before the access, and somebody who has left. */
export const PEOPLE = {
  dana: person('dana', 'Dana Weiss', ['LEAD']),
  mira: person('mira', 'Mira Okafor', ['ADMINISTRATOR', 'APPROVER']),
  theo: person('theo', 'Theo Brandt', []),
  anna: person('anna', 'Anna Kraus', ['APPROVER']),
  sofia: person('sofia', 'Sofia Reyes', []),
  kaan: person('kaan', 'Kaan Aydin', ['ADMINISTRATOR']),
  oskar: person('oskar', 'Oskar Holm', ['AUDITOR']),
  lena: person('lena', 'Lena Vogt', ['AUDITOR']),
  jonas: person('jonas', 'Jonas Lind', [], false)
} as const satisfies Readonly<Record<string, ExamplePerson>>;

export type PersonId = keyof typeof PEOPLE;

/** In a company of one person, that person has everything. */
export const ALONE: readonly Role[] = ['ADMINISTRATOR', 'LEAD', 'APPROVER'];

/** Without the roles, as documents of the ledger name people. */
export function asPerson({ subject, name }: Person): Person {
  return { subject, name };
}

export function isReader({ roles }: Pick<ExamplePerson, 'roles'>): boolean {
  return roles.some((role) => role !== 'ADMINISTRATOR');
}
