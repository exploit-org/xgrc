import { text } from '../../text/text.ts';
import { pathOf } from '../../util/route.ts';
import { Link } from '../common/Link.tsx';
import { PageTop } from '../common/PageTop.tsx';

export function MissingPage() {
  return (
    <>
      <PageTop title={text.missing.title} />
      <Link class="button" to={pathOf('home')}>
        {text.missing.back}
      </Link>
    </>
  );
}
