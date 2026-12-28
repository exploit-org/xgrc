import { useState } from 'preact/hooks';
import { API } from '../../constant/api.ts';
import { incidentDetail, taskDetail, type Task } from '../../model/api.gen.ts';
import { RequestFailure } from '../../model/failure.ts';
import { api, record } from '../../service/application.ts';
import { say } from '../../service/toast.ts';
import { text } from '../../text/text.ts';
import { toDay } from '../../util/calendar.ts';
import { itemPath } from '../../util/path.ts';
import { formatDay } from '../../util/time.ts';
import { useAction } from '../../util/useAction.ts';
import { Box } from '../common/PageTop.tsx';
import { FormFailure } from '../form/Form.tsx';
import { CorrectionForm } from '../incident/CorrectionForm.tsx';

const MISSING = 'CORRECTION_MISSING';

/** The second look at a correction. When it did not work, something else has to follow, and this asks for it at once. */
export function DidItWork({ task }: { readonly task: Task }) {
  const words = text.correction;
  const action = useAction();
  const [another, setAnother] = useState(false);
  const incidentId = task.incident?.id;
  const checkOn = task.completion?.checkOn ?? null;
  // That it failed can show at once. That it helps needs the time that somebody has planned.
  const early = checkOn !== null && checkOn > toDay(Date.now());
  const answer = (worked: boolean) => record('POST', itemPath(API.tasks, task.id, 'check'), taskDetail, { revision: task.revision, worked });

  const failed = () =>
    action.run(async () => {
      try {
        await answer(false);
      } catch (cause) {
        if (!(cause instanceof RequestFailure) || cause.code !== MISSING) throw cause;

        setAnother(true);
      }
    });

  return (
    <Box tone={early ? 'soft' : 'ask'}>
      <p>
        <b>{early ? words.workedFrom(formatDay(checkOn!)) : words.worked}</b>
      </p>
      {another && incidentId ? (
        <CorrectionForm
          label={words.another}
          owner={task.owner ?? undefined}
          revision={async () => (await api.read(itemPath(API.incidents, incidentId), incidentDetail)).revision}
          incidentId={incidentId}
          onSaved={() => answer(false)}
          onClose={() => setAnother(false)}
        />
      ) : (
        <div class="buttons">
          {!early && (
            <button type="button" class="button button-main" disabled={action.busy} onClick={() => void action.run(async () => void ((await answer(true)) && say(words.yes)))}>
              {words.yes}
            </button>
          )}
          <button type="button" class="button" disabled={action.busy} onClick={() => void failed()}>
            {words.no}
          </button>
        </div>
      )}
      <FormFailure failure={action.failure} />
    </Box>
  );
}
