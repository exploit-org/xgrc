import { API } from '../../constant/api.ts';
import { dataDetail } from '../../model/api.gen.ts';
import { text } from '../../text/text.ts';
import { itemPath } from '../../util/path.ts';
import { useResource } from '../../util/useResource.ts';
import { Answer } from '../common/Answer.tsx';
import { OwnerName } from '../common/Avatar.tsx';
import { Fact, Facts } from '../common/Facts.tsx';
import { Icon } from '../common/Icon.tsx';
import { NameLinks } from '../common/NameLinks.tsx';
import { PeekFrame } from './PeekFrame.tsx';

const MOST = 8;

export function DataPeek({ id }: { readonly id: string }) {
  const words = text.assets.data;
  const state = useResource(itemPath(API.data, id), dataDetail);

  return (
    <PeekFrame peek={{ kind: 'data', id }} icon={<Icon name="database" />} title={state.data?.summary.name ?? ''}>
      <Answer state={state}>
        {({ summary: { className, owner, ownOwner, systems, vendors } }) => (
          <Facts>
            <Fact name={words.dataClass}>{className}</Fact>
            <Fact name={text.common.owner}>
              <OwnerName owner={owner} asked={ownOwner !== null} />
            </Fact>
            <Fact name={words.systems}>{systems.length > 0 ? <NameLinks page="systems" items={systems} most={MOST} /> : <span class="dim">{words.nowhere}</span>}</Fact>
            <Fact name={words.vendors}>{vendors.length > 0 ? <NameLinks page="vendors" items={vendors} most={MOST} /> : <span class="dim">{words.nowhere}</span>}</Fact>
          </Facts>
        )}
      </Answer>
    </PeekFrame>
  );
}
