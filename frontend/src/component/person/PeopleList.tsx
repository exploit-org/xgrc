import type { PersonSummary } from '../../model/api.gen.ts';
import type { Route } from '../../model/route.ts';
import { router } from '../../service/navigation.ts';
import { text } from '../../text/text.ts';
import { isIn, matchesPerson, partsOfPeople, PEOPLE_FILTERS, sharedNames, type PeopleFilter } from '../../util/account.ts';
import { changeRoute } from '../../util/route.ts';
import { More } from '../common/Facts.tsx';
import { Section } from '../common/PageTop.tsx';
import { PeopleLines } from './PeopleLines.tsx';

/** A long company stays fast, because nobody reads five hundred lines. The search looks through all of them. */
const FOLD = { most: 80, first: 60 };

/** Who needs somebody now, then everybody else, and at the end those who left properly. */
export function PeopleList({ people, route }: { readonly people: readonly PersonSummary[]; readonly route: Route }) {
  const words = text.people;
  const filter = PEOPLE_FILTERS.find((name) => name === route.tab) ?? 'all';
  const shared = sharedNames(people);
  const chosen = people.filter((person) => isIn(person, filter) && matchesPerson(person, route.query));
  const { urgent, others, left } = partsOfPeople(chosen);
  const isWhole = filter === 'all' && route.query.trim() === '';

  return (
    <>
      {people.some(({ accounts }) => accounts.length > 0) && <Filters value={filter} onChange={(name) => router().replace(changeRoute(route, { tab: name === 'all' ? '' : name }))} />}
      {chosen.length === 0 && <p class="empty">{route.query ? text.common.noMatch : words.noFilterMatch[filter]}</p>}
      {!isWhole && chosen.length > 0 && <PeopleLines people={[...urgent, ...others, ...left]} label={words.title} shared={shared} fold={FOLD} />}
      {isWhole && urgent.length > 0 && (
        <Section title={words.urgent}>
          <PeopleLines people={urgent} label={words.urgent} shared={shared} />
        </Section>
      )}
      {isWhole && others.length > 0 && (
        <Section title={urgent.length > 0 ? words.others : words.title} count={others.length}>
          <PeopleLines people={others} label={words.others} shared={shared} calm fold={FOLD} />
        </Section>
      )}
      {isWhole && left.length > 0 && (
        <More title={`${words.leftBefore}: ${left.length}`}>
          <PeopleLines people={left} label={words.leftBefore} shared={shared} calm fold={FOLD} />
        </More>
      )}
    </>
  );
}

function Filters({ value, onChange }: { readonly value: PeopleFilter; onChange(value: PeopleFilter): void }) {
  const words = text.people;

  return (
    <div class="filters">
      <div class="tabs" role="group" aria-label={words.filter}>
        {PEOPLE_FILTERS.map((name) => (
          <button key={name} type="button" class="filter" aria-pressed={value === name} onClick={() => onChange(name)}>
            {words.filters[name]}
          </button>
        ))}
      </div>
    </div>
  );
}
