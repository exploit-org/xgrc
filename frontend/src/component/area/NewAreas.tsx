import type { NewArea } from '../../model/api.gen.ts';
import { text } from '../../text/text.ts';
import { pathOf } from '../../util/route.ts';
import { Link } from '../common/Link.tsx';

/** What the person has just got, in one line. Nobody has to accept it, and the link leads to where it can be given back. */
export function NewAreas({ areas }: { readonly areas: readonly NewArea[] }) {
  const words = text.owners;

  if (areas.length === 0) return null;

  return (
    <p class="new-areas dim">
      {words.youOwn(areas.map(({ name }) => name))}{' '}
      <Link class="link quiet" to={pathOf('people', { tab: 'owners' })}>
        {words.notYours}
      </Link>
    </p>
  );
}
