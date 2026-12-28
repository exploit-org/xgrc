import { SIGN_IN_PLACES } from '../../constant/accounts.ts';
import type { AccountPlace } from '../../model/api.gen.ts';
import { useHasRole } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { pathOf } from '../../util/route.ts';
import { Link } from '../common/Link.tsx';
import { Box } from '../common/PageTop.tsx';

/** Without the sign-in of the company nobody learns who left. */
export function NoSignIn({ places }: { readonly places: readonly AccountPlace[] }) {
  const words = text.people.empty;
  const administrator = useHasRole('ADMINISTRATOR');

  if (places.some(({ provider }) => SIGN_IN_PLACES.includes(provider))) return null;

  return (
    <Box tone="ask">
      <p>
        <b>{words.title}</b>
      </p>
      {administrator ? (
        <Link class="button button-main" to={pathOf('connect', { id: 'directory' })}>
          {words.connect}
        </Link>
      ) : (
        <p class="dim">{text.sources.forAdministrator}</p>
      )}
    </Box>
  );
}
