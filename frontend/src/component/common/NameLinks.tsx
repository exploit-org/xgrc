import type { NamedLink } from '../../model/api.gen.ts';
import type { PageName } from '../../model/route.ts';
import { text } from '../../text/text.ts';
import { pathOf } from '../../util/route.ts';
import { Link } from './Link.tsx';

type NameLinksProps = {
  readonly page: Extract<PageName, 'systems' | 'vendors' | 'data'>;
  readonly items: readonly NamedLink[];
  /** With more than this the rest is only a number. */
  readonly most?: number;
};

/** Names with links and commas between them. */
export function NameLinks({ page, items, most = items.length }: NameLinksProps) {
  return (
    <>
      {items.slice(0, most).map(({ id, name }, index) => (
        <span key={id}>
          {index > 0 && ', '}
          <Link to={pathOf(page, { id })}>{name}</Link>
        </span>
      ))}
      {items.length > most && <span class="dim">, {text.common.more(items.length - most)}</span>}
    </>
  );
}
