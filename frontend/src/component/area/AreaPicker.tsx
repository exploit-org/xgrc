import { useState } from 'preact/hooks';
import { API } from '../../constant/api.ts';
import { personSummary, type AreaId, type AreaSuggestion, type PersonSummary } from '../../model/api.gen.ts';
import { useLead } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { otherSide } from '../../util/area.ts';
import { hasWords } from '../../util/filters.ts';
import { certainFirst, peopleNamed } from '../../util/person.ts';
import { array } from '../../util/schema.ts';
import { useResource } from '../../util/useResource.ts';
import { Answer } from '../common/Answer.tsx';
import { Avatar } from '../common/Avatar.tsx';
import { Box } from '../common/PageTop.tsx';
import { NewPersonForm } from '../person/NewPersonForm.tsx';

const PEOPLE = array(personSummary);
/** As many as fit at one look. Everybody else is found by name. */
const MOST = 9;

export type AreaPickerProps = {
  readonly areaId: AreaId;
  readonly name: string;
  readonly chosen: string | null;
  /** Who runs security cannot have the final decision, and the other way round. */
  readonly holders: Partial<Readonly<Record<AreaId, string>>>;
  readonly suggestions?: readonly AreaSuggestion[];
  readonly busy?: boolean;
  onChoose(person: PersonSummary): void;
};

/** Suggestions first, each with its reason. Nobody is chosen without a click. */
export function AreaPicker(props: AreaPickerProps) {
  return <Answer state={useResource(API.people, PEOPLE)}>{(people) => <Choice {...props} people={people.filter(({ active }) => active)} />}</Answer>;
}

function Choice({ areaId, name, chosen, holders, suggestions = [], busy = false, onChoose, people }: AreaPickerProps & { readonly people: readonly PersonSummary[] }) {
  const words = text.owners;
  const lead = useLead();
  const [query, setQuery] = useState('');
  const [adding, setAdding] = useState(false);
  const suggestionOf = ({ id }: PersonSummary) => suggestions.find(({ personId }) => personId === id);
  const blocked = holders[otherSide(areaId) ?? areaId];
  const found = certainFirst(people).filter(({ name: own, email }) => hasWords([own, email], query)).toSorted((a, b) => Number(suggestionOf(b) !== undefined) - Number(suggestionOf(a) !== undefined));
  const shown = found.slice(0, MOST);

  return (
    <div class="pick-area">
      {people.length > MOST && <input class="search" type="search" aria-label={words.find} placeholder={words.find} value={query} autoComplete="off" onInput={(event) => setQuery(event.currentTarget.value)} />}
      <div class="pick" role="group" aria-label={name}>
        {shown.map((person) => {
          const suggestion = suggestionOf(person);
          const isBlocked = otherSide(areaId) !== null && person.id === blocked;
          const note = isBlocked ? (areaId === 'decisions' ? words.runsSecurity : words.decides) : suggestion && reasonOf(suggestion);

          return (
            <button key={person.id} type="button" class="pick-one" data-suggested={suggestion !== undefined || undefined} disabled={isBlocked || busy} aria-pressed={person.id === chosen} onClick={() => onChoose(person)}>
              <Avatar name={person.name} silent />
              <span>
                <b>{person.name}</b>
                {peopleNamed(person.name, people).length > 1 && person.email && <small>{person.email}</small>}
                {note && <small>{note}</small>}
              </span>
            </button>
          );
        })}
      </div>
      {found.length === 0 && <p class="dim">{text.common.noMatch}</p>}
      <p class="pick-more">
        {found.length > MOST && <span class="dim">{words.more(found.length - MOST)}</span>}
        {lead && !adding && (
          <button type="button" class="link quiet" onClick={() => setAdding(true)}>
            {words.addPerson}
          </button>
        )}
      </p>
      {adding && (
        <Box>
          <NewPersonForm onAdded={onChoose} onClose={() => setAdding(false)} />
        </Box>
      )}
    </div>
  );
}

function reasonOf({ reason, places }: AreaSuggestion): string {
  return reason === 'ADMINISTRATOR' && places.length > 0 ? text.owners.administratorIn(places) : text.owners.because[reason];
}
