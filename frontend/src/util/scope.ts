import type { Source } from '../model/api.gen.ts';
import { text } from '../text/text.ts';

/** An account or an organization, and the region or the part of it. */
type Place = { readonly whole: string; readonly part: string | null };
type Scope = Pick<Source['scopes'][number], 'name' | 'product' | 'place'>;
type Read = Pick<Source, 'kind' | 'kindName'> & { readonly scopes: readonly Scope[] };

const GLOBAL = 'global';
const MAIN_PART = /\/main$/;
/** An OCID has more than 80 characters, and only the last ones differ. */
const OCID_END = 6;

/** Some kinds have a word of their own for the place that they read. For all others the name of the product is enough. */
function placeOf(kind: string, { name: scope, product, place }: Scope): Place {
  const words = text.sources.places;
  const whole = (name: string): Place => ({ whole: name, part: null });
  const [name = scope, server] = scope.split('@');

  switch (kind) {
    case 'aws': {
      const region = scope.slice(place.length + 1);

      return { whole: words.aws(place), part: region === GLOBAL ? words.global : region || null };
    }
    case 'azure':
      return whole(words.azure(scope));
    case 'gcp': {
      const [level, id] = scope.split(':');

      return whole(level && id ? words.gcp(level, id) : scope);
    }
    case 'oci':
      return whole(words.oci(scope.length > OCID_END ? `…${scope.slice(-OCID_END)}` : scope));
    case 'github':
    case 'gitlab':
      return whole(server ? words.on(words[kind](name), server) : words[kind](name));
    case 'linux':
      return whole(words.linux(scope));
    default:
      // Every application has a part with this name, so it says nothing.
      return whole(`${product} ${place.replace(MAIN_PART, '')}`);
  }
}

/** @param scope as a problem names it, such as `000000000000/global` */
export function nameOfScope({ kind, kindName, scopes }: Read, scope: string): string {
  const { whole, part } = placeOf(kind, scopes.find(({ name }) => name === scope) ?? { name: scope, product: kindName, place: scope });

  return part ? `${whole}, ${part}` : whole;
}

/** Every account once, with its regions behind it. */
export function namesOfScopes({ kind }: Pick<Source, 'kind'>, scopes: readonly Scope[]): readonly string[] {
  const places = Map.groupBy(scopes.map((scope) => placeOf(kind, scope)), ({ whole }) => whole);

  return [...places].map(([whole, own]) => {
    const parts = own.flatMap(({ part }) => part ?? []);

    return parts.length > 0 ? `${whole} (${parts.join(', ')})` : whole;
  });
}
