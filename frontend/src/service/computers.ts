import { API } from '../constant/api.ts';
import { computer as computerSchema, type Computer, type NewComputer } from '../model/api.gen.ts';
import { itemPath } from '../util/path.ts';
import { record } from './application.ts';

export function addComputer(computer: NewComputer): Promise<Computer | null> {
  return record('POST', API.computers, computerSchema, computer);
}

/** Changes only the given values of a computer. */
export function changeComputer({ id, revision, model, serialNumber, holder, issuedOn, returnedOn, wipedOn }: Computer, change: Partial<NewComputer>): Promise<Computer | null> {
  return record('PUT', itemPath(API.computers, id), computerSchema, { revision, model, serialNumber, holderId: holder?.personId ?? null, issuedOn, returnedOn, wipedOn, ...change });
}
