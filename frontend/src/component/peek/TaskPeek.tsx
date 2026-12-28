import { API } from '../../constant/api.ts';
import { taskDetail } from '../../model/api.gen.ts';
import { text } from '../../text/text.ts';
import { itemPath } from '../../util/path.ts';
import { useResource } from '../../util/useResource.ts';
import { Answer } from '../common/Answer.tsx';
import { OwnerName } from '../common/Avatar.tsx';
import { Day } from '../common/Day.tsx';
import { Fact, Facts } from '../common/Facts.tsx';
import { Icon } from '../common/Icon.tsx';
import { PeekFrame } from './PeekFrame.tsx';

export function TaskPeek({ id }: { readonly id: string }) {
  const words = text.task;
  const state = useResource(itemPath(API.tasks, id), taskDetail);

  return (
    <PeekFrame peek={{ kind: 'task', id }} icon={<Icon name="person" />} title={state.data?.task.title ?? ''}>
      <Answer state={state}>
        {({ task, template }) => (
          <>
            <p class="lead">{template?.purpose}</p>
            <Facts>
              <Fact name={words.owner}>
                <OwnerName owner={task.owner} asked={task.ownOwner !== null} />
              </Fact>
              <Fact name={words.next}>
                <Day value={task.dueBy} />
              </Fact>
              <Fact name={words.last}>{task.completion ? task.completion.result : words.never}</Fact>
            </Facts>
          </>
        )}
      </Answer>
    </PeekFrame>
  );
}
