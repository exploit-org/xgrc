import { API } from '../../constant/api.ts';
import { retention, type ClockDoubt } from '../../model/api.gen.ts';
import { recordAtOnce } from '../../service/application.ts';
import { text } from '../../text/text.ts';
import { formatDay } from '../../util/time.ts';
import { useAction } from '../../util/useAction.ts';
import { Box } from '../common/PageTop.tsx';
import { FormFailure } from '../form/Form.tsx';

type ClockBoxProps = { readonly doubt: ClockDoubt | null; readonly mayConfirm: boolean };

/** Nothing brings deleted content back, so a clock that jumped has to be right before anything is deleted. */
export function ClockBox({ doubt, mayConfirm }: ClockBoxProps) {
  const words = text.rules.clock;
  const { busy, failure, run } = useAction();

  if (!doubt) return null;

  const clock = formatDay(doubt.clock);
  const compared = formatDay(doubt.compared);

  if (doubt.problem === 'LEDGER_AHEAD')
    return (
      <Box tone="ask">
        <p>
          <b>{words.title}</b>
        </p>
        <p>{words.ahead(clock, compared)}</p>
        <p>{words.aheadFix}</p>
      </Box>
    );

  return (
    <Box tone="ask">
      <p>
        <b>{words.title}</b>
      </p>
      <p>{words.jumped(clock, compared)}</p>
      <p>{words.wrong}</p>
      <p>{words.right}</p>
      {mayConfirm && (
        <button type="button" class="button" disabled={busy} onClick={() => void run(async () => void (await recordAtOnce('POST', API.retentionClock, retention, { clock: doubt.clock })))}>
          {words.confirm(clock)}
        </button>
      )}
      <FormFailure failure={failure} />
    </Box>
  );
}
