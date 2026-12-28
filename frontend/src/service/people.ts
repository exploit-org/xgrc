import { API } from '../constant/api.ts';
import { accounts, personDetail, type AccountAssignment, type PersonChange, type PersonDetail } from '../model/api.gen.ts';
import { itemPath } from '../util/path.ts';
import { record, recordAtOnce } from './application.ts';

/** Everything about a person goes to the server together, so one answer never clears another one. */
export function changePerson({ summary: { id, leftOn, engineer, githubName } }: PersonDetail, change: Partial<PersonChange>) {
  return record('PUT', itemPath(API.people, id), personDetail, { leftOn, engineer, githubName, ...change });
}

export function assignAccount(id: string, assignment: AccountAssignment) {
  return record('PUT', itemPath(API.accounts, id), accounts, assignment);
}

/** All accounts of the first entry go to the second one. */
export function joinPeople(id: string, into: string, reason: string | null) {
  return record('POST', itemPath(API.people, id, 'joining'), personDetail, { into, reason });
}

/** Two entries only look like one person. Nobody is asked about them again. */
export function tellApart(id: string, other: string) {
  return recordAtOnce('POST', itemPath(API.people, id, 'difference'), personDetail, { other });
}

/** The person works here, although an account is closed. */
export function keepPerson(id: string, reason: string) {
  return record('POST', itemPath(API.people, id, 'staying'), personDetail, { reason });
}

export function erasePerson(id: string, reason: string) {
  return record('POST', itemPath(API.people, id, 'erasure'), personDetail, { reason });
}
