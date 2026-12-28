import { createContext } from 'preact';
import { useContext } from 'preact/hooks';
import type { AreaId, CurrentUser, Method, OwnerInput } from '../model/api.gen.ts';

const NOBODY: CurrentUser = { personId: null, subject: '', name: '', roles: [], isOwner: false, organization: '', decider: false, auditorRoleIgnored: false, accessUntil: null, accessContacts: [], accessEnded: false, waitingForMe: 0, areas: [], startNeeded: false };
/** They read everything that belongs to the work on security. */
const READERS: readonly Role[] = ['LEAD', 'APPROVER', 'AUDITOR'];

export type Role = CurrentUser['roles'][number];

export const UserContext = createContext<CurrentUser>(NOBODY);
/** The names of levels and kinds of data. Null for somebody who looks after nothing. */
export const MethodContext = createContext<Method | null>(null);

export function useUser(): CurrentUser {
  return useContext(UserContext);
}

/** The signed-in person as the owner of something new. */
export function useMyself(): OwnerInput {
  const { personId, name } = useContext(UserContext);

  return { personId, name };
}

export function useHasRole(role: Role): boolean {
  return useContext(UserContext).roles.includes(role);
}

/** Runs the work: writes down, changes and proposes. Everybody else sees the same pages without the buttons. */
export function useLead(): boolean {
  return useHasRole('LEAD');
}

/** The owner of an area has the rights of an owner for everything in it. */
export function useRunsArea(id: AreaId): boolean {
  const { roles, areas } = useContext(UserContext);

  return roles.includes('LEAD') || areas.includes(id);
}

/** Who sees everything, and with it the pages about standards. */
export function useOffice(): boolean {
  return isReader(useContext(UserContext));
}

/** The role of an auditor opens nothing until the lead has said until when. */
export function isShutOut({ roles, accessUntil }: CurrentUser): boolean {
  return roles.includes('AUDITOR') && accessUntil === null;
}

export function isReader({ roles }: CurrentUser): boolean {
  return READERS.some((role) => roles.includes(role));
}

export function useMethod(): Method | null {
  return useContext(MethodContext);
}

/** An owner sees, writes down results and hands over. Everything else is changed by the person who runs security. */
export function useIsOwner(owner: { readonly subject: string | null } | null): boolean {
  const { subject } = useContext(UserContext);

  return owner?.subject === subject;
}

/** Whether the person may put something without a system into one of the systems that they see. */
export function useMaySort(): boolean {
  const user = useContext(UserContext);

  return user.roles.includes('LEAD') || user.isOwner;
}
