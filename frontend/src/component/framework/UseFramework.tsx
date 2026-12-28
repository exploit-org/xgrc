import type { Framework } from '../../model/api.gen.ts';
import { openPage } from '../../service/pages.ts';
import { changeScope } from '../../service/scopes.ts';
import { useLead } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { useAction } from '../../util/useAction.ts';
import { FormFailure } from '../form/Form.tsx';

/** One person may start with a framework. To stop takes two. */
export function UseFramework({ framework: { id, name } }: { readonly framework: Framework }) {
  const lead = useLead();
  const action = useAction();
  const start = () =>
    action.run(async () => {
      await changeScope(id, () => ({ inUse: true }));
      openPage('frameworks', { id });
    });

  if (!lead) return null;

  return (
    <>
      <button type="button" class="button small" disabled={action.busy} onClick={() => void start()}>
        {text.frameworks.use}
        <span class="visually-hidden"> {name}</span>
      </button>
      <FormFailure failure={action.failure} />
    </>
  );
}
