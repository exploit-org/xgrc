import { API } from '../../constant/api.ts';
import { controlDetail } from '../../model/api.gen.ts';
import { itemPath } from '../../util/path.ts';
import { useResource } from '../../util/useResource.ts';
import { NextStepBox } from '../control/NextStepBox.tsx';
import { ControlFacts } from '../control/ControlFacts.tsx';
import { Answer } from '../common/Answer.tsx';
import { Icon } from '../common/Icon.tsx';
import { PeekFrame } from './PeekFrame.tsx';

export function ControlPeek({ id }: { readonly id: string }) {
  const state = useResource(itemPath(API.controls, id), controlDetail);

  return (
    <PeekFrame peek={{ kind: 'control', id }} icon={<Icon name="check" />} title={state.data?.summary.title ?? ''}>
      <Answer state={state}>
        {(control) => (
          <>
            <NextStepBox control={control} />
            <ControlFacts control={control} />
          </>
        )}
      </Answer>
    </PeekFrame>
  );
}
