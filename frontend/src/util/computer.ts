import type { Computer } from '../model/api.gen.ts';
import type { SquareColor } from './square.ts';

export type ComputerState = 'assigned' | 'holderLeft' | 'toWipe' | 'available';

export const COMPUTER_COLORS: Readonly<Record<ComputerState, SquareColor>> = { holderLeft: 'bad', toWipe: 'bad', assigned: 'ok', available: 'empty' };
/** What somebody has to do something about stands first. */
export const COMPUTER_STATES: readonly ComputerState[] = ['holderLeft', 'toWipe', 'available', 'assigned'];

/** A computer goes to another person only after it has come back and is wiped. */
export function stateOfComputer({ holder, returnedOn, wipedOn, holderWorksHere }: Pick<Computer, 'holder' | 'returnedOn' | 'wipedOn' | 'holderWorksHere'>): ComputerState {
  if (returnedOn !== null && wipedOn === null) return 'toWipe';
  if (holder === null) return 'available';

  return holderWorksHere ? 'assigned' : 'holderLeft';
}
