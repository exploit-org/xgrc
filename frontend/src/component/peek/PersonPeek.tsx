import { API } from '../../constant/api.ts';
import { personDetail } from '../../model/api.gen.ts';
import { itemPath } from '../../util/path.ts';
import { useResource } from '../../util/useResource.ts';
import { Answer } from '../common/Answer.tsx';
import { Avatar } from '../common/Avatar.tsx';
import { PersonView } from '../person/PersonView.tsx';
import { aboutPerson, nameOf } from '../person/person-name.ts';
import { PeekFrame } from './PeekFrame.tsx';

export function PersonPeek({ id }: { readonly id: string }) {
  const state = useResource(itemPath(API.people, id), personDetail);
  const summary = state.data?.summary;

  return (
    <PeekFrame peek={{ kind: 'person', id }} icon={<Avatar name={summary && !summary.erased ? summary.name : null} />} title={summary ? nameOf(summary) : ''}>
      <Answer state={state}>
        {(person) => (
          <>
            <p class="dim">{aboutPerson(person.summary)}</p>
            <PersonView person={person} />
          </>
        )}
      </Answer>
    </PeekFrame>
  );
}
