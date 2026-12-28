import type { VendorDetail } from '../../model/api.gen.ts';
import { changeVendor } from '../../service/vendors.ts';
import { text } from '../../text/text.ts';
import { asSentence } from '../../util/sentence.ts';
import { formatDay } from '../../util/time.ts';
import { useAction } from '../../util/useAction.ts';
import { Box } from '../common/PageTop.tsx';
import { State } from '../common/Square.tsx';
import { FormFailure } from '../form/Form.tsx';

const STEPS = ['accessRemoved', 'dataDeleted'] as const;

/** The company has left this vendor. What is still open there is done with one click, and so is the way back. */
export function Left({ vendor, mayChange }: { readonly vendor: VendorDetail; readonly mayChange: boolean }) {
  const words = text.vendors.left;
  const action = useAction();
  const { exit } = vendor.state;

  if (!exit) return null;

  const change = (next: typeof exit | null) => void action.run(async () => void (await changeVendor(vendor, { exit: next })));

  return (
    <Box tone={STEPS.every((step) => exit[step]) ? 'soft' : 'ask'}>
      <p>
        <b>{asSentence(words.since(formatDay(exit.endedOn)))}</b> {asSentence(exit.notes)}
      </p>
      <ul class="plain">
        {STEPS.map((step) => (
          <li key={step}>
            <State color={exit[step] ? 'ok' : 'bad'}>{exit[step] ? words.done[step] : words.open[step]}</State>{' '}
            {mayChange && !exit[step] && (
              <button type="button" class="button small" disabled={action.busy} onClick={() => change({ ...exit, [step]: true })}>
                {words.finish[step]}
              </button>
            )}
          </li>
        ))}
      </ul>
      {mayChange && (
        <button type="button" class="link quiet" disabled={action.busy} onClick={() => change(null)}>
          {words.back}
        </button>
      )}
      <FormFailure failure={action.failure} />
    </Box>
  );
}
