import { API } from '../../constant/api.ts';
import { personDetail } from '../../model/api.gen.ts';
import { text } from '../../text/text.ts';
import { itemPath } from '../../util/path.ts';
import { pathOf } from '../../util/route.ts';
import { useResource } from '../../util/useResource.ts';
import { Answer } from '../common/Answer.tsx';
import { PageTop } from '../common/PageTop.tsx';
import { PersonView } from '../person/PersonView.tsx';
import { aboutPerson, nameOf } from '../person/person-name.ts';

export function PersonPage({ id }: { readonly id: string }) {
  const words = text.people;

  return (
    <Answer state={useResource(itemPath(API.people, id), personDetail)}>
      {(person) => (
        <>
          <PageTop title={nameOf(person.summary)} crumbs={[[words.title, pathOf('people')]]} here={words.crumb} lead={aboutPerson(person.summary)} />
          <PersonView person={person} />
        </>
      )}
    </Answer>
  );
}
