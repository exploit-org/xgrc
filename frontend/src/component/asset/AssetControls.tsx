import { API } from '../../constant/api.ts';
import { decision as decisionSchema, type AssetControl } from '../../model/api.gen.ts';
import { record } from '../../service/application.ts';
import { useLead, useOffice } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { itemPath } from '../../util/path.ts';
import { pathOf } from '../../util/route.ts';
import { byUrgency, COLOR_OF } from '../../util/square.ts';
import { formatDay } from '../../util/time.ts';
import { useAction } from '../../util/useAction.ts';
import { Line, Lines } from '../common/Lines.tsx';
import { agoOf } from '../common/Names.tsx';
import { Mark } from '../common/Square.tsx';

/** What protects the asset. Each line says what the machine knows and how old that is. */
export function AssetControls({ controls }: { readonly controls: readonly AssetControl[] }) {
  const office = useOffice();
  const words = text.assets.asset;

  if (controls.length === 0) return <p class="dim">{words.noControls}</p>;

  function pageOf({ findingId, controlId }: AssetControl): string | undefined {
    if (findingId) return pathOf('findings', { id: findingId });

    return office ? pathOf('controls', { id: controlId }) : undefined;
  }

  function detailOf({ note, checkedAt, decision }: AssetControl): string {
    if (decision?.kind === 'EXCEPTION' && decision.until) return `${words.exceptionUntil(formatDay(decision.until))}: ${decision.reason}`;

    return note ?? (checkedAt ? words.checked(agoOf(checkedAt)) : '');
  }

  return (
    <Lines label={words.controls}>
      {controls.toSorted(byUrgency).map((control) => (
        <Line
          key={control.controlId}
          name={`control/${control.controlId}`}
          to={pageOf(control)}
          start={<Mark color={COLOR_OF[control.status]} />}
          title={control.title}
          detail={detailOf(control)}
          end={control.status === 'NOT_APPLICABLE' && control.decision ? <AppliesAgain control={control} /> : text.status[control.status]}
        />
      ))}
    </Lines>
  );
}

function AppliesAgain({ control: { decision, status } }: { readonly control: AssetControl }) {
  const lead = useLead();
  const action = useAction();

  if (!lead || !decision) return <>{text.status[status]}</>;

  const close = () => action.run(async () => void (await record('PUT', itemPath(API.controlDecisions, decision.id), decisionSchema, { revision: decision.revision, reason: decision.reason, until: decision.until, closed: true })));

  return (
    <button type="button" class="link quiet above" disabled={action.busy} onClick={() => void close()}>
      {text.assets.asset.applies}
    </button>
  );
}
