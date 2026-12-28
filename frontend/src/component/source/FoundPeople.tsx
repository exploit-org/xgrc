import { API } from '../../constant/api.ts';
import { accounts, personSummary } from '../../model/api.gen.ts';
import { text } from '../../text/text.ts';
import { pathOf } from '../../util/route.ts';
import { array } from '../../util/schema.ts';
import { usePolling } from '../../util/usePolling.ts';
import { useResource } from '../../util/useResource.ts';
import { Link } from '../common/Link.tsx';
import { Step } from './Step.tsx';

const PEOPLE = array(personSummary);

/** How many people the sign-in knows, and the accounts that still need a name. */
export function FoundPeople() {
  const words = text.connect;
  const { data, reload } = useResource(API.people, PEOPLE);
  const strays = useResource(API.accounts, accounts).data?.strays.length ?? 0;
  const known = data?.filter((person) => person.accounts.length > 0).length ?? 0;

  usePolling(known === 0, reload);

  return (
    <Step number={4} state="now" title={words.foundPeople(known)}>
      {strays > 0 && <p class="lead">{words.strays(strays)}</p>}
      <div class="buttons after-lines">
        <Link class="button button-main" to={pathOf('people', { tab: strays > 0 ? 'accounts' : '' })}>
          {strays > 0 ? words.toStrays : words.toPeople}
        </Link>
        <Link class="button" to={pathOf('connect', { id: 'directory' })}>
          {words.more}
        </Link>
      </div>
    </Step>
  );
}
