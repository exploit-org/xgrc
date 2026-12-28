import type { Computer, ComputerReading, ReadComputer } from '../model/api.gen.ts';
import type { SquareColor } from './square.ts';

export type ComputerState = 'assigned' | 'holderLeft' | 'toWipe' | 'nobody' | 'unclear' | 'available';
/** What a tool says that somebody has to repair. */
export type ComputerProblem = 'disk' | 'lock' | 'system' | 'contact';

/** One laptop of the company, whether people recorded it, a tool manages it, or both. */
export type Laptop = {
  readonly id: string;
  readonly record: Computer | null;
  readonly read: ReadComputer | null;
};

export const COMPUTER_COLORS: Readonly<Record<ComputerState, SquareColor>> = { holderLeft: 'bad', toWipe: 'bad', nobody: 'bad', unclear: 'empty', assigned: 'ok', available: 'empty' };
/** What somebody has to do something about stands first. */
export const COMPUTER_STATES: readonly ComputerState[] = ['holderLeft', 'toWipe', 'nobody', 'unclear', 'available', 'assigned'];
export const COMPUTER_PROBLEMS: readonly ComputerProblem[] = ['disk', 'lock', 'system', 'contact'];
/** Each page has the ways to repair it. */
export const PROBLEM_CONTROLS: Readonly<Record<ComputerProblem, string>> = { disk: 'devices.disk-encryption', lock: 'devices.screen-lock', system: 'devices.os-version', contact: 'devices.contact' };

/** The server says which record and which reading are one laptop, so none is there twice. */
export function laptopsOf(records: readonly Computer[], read: readonly ReadComputer[]): readonly Laptop[] {
  const byRecord = new Map(read.map((item) => [item.computerId, item]));

  return [...records.map((record) => ({ id: record.id, record, read: byRecord.get(record.id) ?? null })), ...read.filter(({ computerId }) => computerId === null).map((item) => ({ id: item.id, record: null, read: item }))];
}

/** A computer goes to another person only after it has come back and is wiped. */
export function stateOfComputer({ holder, returnedOn, wipedOn, holderWorksHere }: Pick<Computer, 'holder' | 'returnedOn' | 'wipedOn' | 'holderWorksHere'>): ComputerState {
  if (returnedOn !== null && wipedOn === null) return 'toWipe';
  if (holder === null) return 'available';

  return holderWorksHere ? 'assigned' : 'holderLeft';
}

export function stateOfLaptop({ record, read }: Laptop): ComputerState {
  const state = record && stateOfComputer(record);

  // The tool names somebody who left and has used it since the record, whatever the record says.
  if (read && !read.personWorksHere) return 'holderLeft';
  if (state === 'available' && read?.assigned === false) return 'nobody';
  if (state) return state;
  if (read?.assigned === false) return 'nobody';

  return read?.assigned ? 'assigned' : 'unclear';
}

/** Whoever has it, by the record first. */
export function holderOf({ record, read }: Laptop) {
  return record ? record.holder : (read?.person ?? null);
}

/** What one of the tools does not say is no problem that somebody could repair. */
export function problemsOf({ read }: Laptop): readonly ComputerProblem[] {
  const bad: Readonly<Record<ComputerProblem, (reading: ComputerReading) => boolean>> = { disk: ({ diskEncryption }) => diskEncryption === 'off', lock: ({ screenLock }) => screenLock === 'off', system: ({ osAccepted }) => osAccepted === 'no', contact: ({ silent }) => silent };

  return COMPUTER_PROBLEMS.filter((problem) => read?.readings.some(bad[problem]));
}
