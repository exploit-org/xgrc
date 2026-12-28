import { text } from '../text/text.ts';

/** An account or an organization, and the region or the part of it. */
type Place = { readonly whole: string; readonly part: string | null };

const GLOBAL = 'global';
/** An OCID has more than 80 characters, and only the last ones differ. */
const OCID_END = 6;

/** The API names a scope as its collector does, such as `000000000000/global`. */
function placeOf(kind: string, scope: string): Place {
  const words = text.sources.places;
  const whole = (name: string): Place => ({ whole: name, part: null });
  const [first = scope, second] = scope.split('/');
  const [name = scope, server] = scope.split('@');

  switch (kind) {
    case 'aws':
      return { whole: words.aws(first), part: second === GLOBAL ? words.global : (second ?? null) };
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
    case 'directory':
    case 'devices':
      return whole(second && words[kind][second] ? `${words[kind][second]} ${first}` : scope);
    default:
      return whole(scope);
  }
}

export function nameOfScope(kind: string, scope: string): string {
  const { whole, part } = placeOf(kind, scope);

  return part ? `${whole}, ${part}` : whole;
}

/** Every account once, with its regions behind it. */
export function namesOfScopes(kind: string, scopes: readonly string[]): readonly string[] {
  const places = Map.groupBy(scopes.map((scope) => placeOf(kind, scope)), ({ whole }) => whole);

  return [...places].map(([whole, own]) => {
    const parts = own.flatMap(({ part }) => part ?? []);

    return parts.length > 0 ? `${whole} (${parts.join(', ')})` : whole;
  });
}
