import type { AccountPlace } from '../../model/api.gen.ts';
import { useHasRole } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { explainProblem } from '../../util/problem.ts';
import { pathOf } from '../../util/route.ts';
import { Line, Lines } from '../common/Lines.tsx';
import { Link } from '../common/Link.tsx';
import { Ago } from '../common/Names.tsx';
import { Section } from '../common/PageTop.tsx';
import { AccountMark } from '../person/AccountMark.tsx';

/** AWS never tells it, and then the list of what a place keeps to itself says so already. */
const SECOND_FACTOR_UNKNOWN = 'SECOND_FACTOR_UNKNOWN';

/** Where the accounts come from, when it was read, and what a place keeps to itself. */
export function AccountPlaces({ places }: { readonly places: readonly AccountPlace[] }) {
  const words = text.people;
  const administrator = useHasRole('ADMINISTRATOR');

  function detailOf({ problem, hidden }: AccountPlace) {
    const isSaid = problem === SECOND_FACTOR_UNKNOWN && hidden.includes('SECOND_FACTOR');

    return (
      <>
        {problem && !isSaid && <span class="open-question">{words.places.incomplete(explainProblem(problem, text.sources.reasons))} </span>}
        {hidden.length > 0 && words.places.silent(hidden.map((what) => words.places.hidden[what]).join(', '))}
      </>
    );
  }

  return (
    <Section
      title={words.places.title}
      action={
        administrator && (
          <Link class="button small" to={pathOf('connect', { id: 'directory' })}>
            {words.places.more}
          </Link>
        )
      }
    >
      <Lines label={words.places.title}>
        {places.map((place) => (
          <Line
            key={`${place.sourceId}/${place.provider}/${place.place}`}
            name={`place/${place.sourceId}/${place.place}`}
            start={<AccountMark account={{ ...place, state: 'ACTIVE' }} silent />}
            title={
              <>
                {words.providers[place.provider]} <span class="dim">{place.place}</span>
              </>
            }
            detail={detailOf(place)}
            end={<Ago value={place.readAt} />}
          />
        ))}
      </Lines>
    </Section>
  );
}
