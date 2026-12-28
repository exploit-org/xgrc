import { API } from '../../constant/api.ts';
import { home, myWork } from '../../model/api.gen.ts';
import { useOffice } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { useResource } from '../../util/useResource.ts';
import { Section } from '../common/PageTop.tsx';
import { FirstItem } from './FirstItem.tsx';
import { Calm } from './WorkView.tsx';

/** When nothing is left to do on a page, it leads to the next thing. */
export function NextItem() {
  const office = useOffice();
  const forOffice = useResource(office ? API.home : null, home).data?.work;
  const own = useResource(office ? null : API.myWork, myWork).data?.work;
  const work = forOffice ?? own;
  const next = work?.todo[0];

  if (!work) return null;

  return next ? (
    <Section title={text.home.next}>
      <FirstItem key={next.id} item={next} />
    </Section>
  ) : (
    <Calm />
  );
}
