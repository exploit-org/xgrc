import type { AssetLocation } from '../model/api.gen.ts';
import { text } from '../text/text.ts';

/** Every server is an account of its own, and its name stands there already. */
const HOST = 'linux';

const accountOf = ({ account, accountName }: AssetLocation) => accountName ?? account;

/** Such as "AWS, us-east-1". A page about one thing names its account too, because a command runs in one of them. */
export function nameOfLocation(location: AssetLocation, thing: string): string {
  const { kind, region, account, accountName } = location;
  const product = text.assets.sourceNames[kind] ?? kind;
  const own = kind === HOST || account === thing ? null : accountName ? `${accountName} (${account})` : account;

  return [product, region, own].filter(Boolean).join(', ');
}

/** In a list, only what tells two apart: the account stands there when the list has another one of the same service. */
export function accountsIn(locations: readonly AssetLocation[]): (location: AssetLocation) => string | null {
  const isAlone = ({ kind, account }: AssetLocation) => locations.every((other) => other.kind !== kind || other.account === account);

  return (location) => (location.kind === HOST || isAlone(location) ? null : accountOf(location));
}
