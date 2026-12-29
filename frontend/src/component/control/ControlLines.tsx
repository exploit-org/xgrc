import type { ComponentChildren } from 'preact';
import { API } from '../../constant/api.ts';
import { controlDetail, type ControlSummary } from '../../model/api.gen.ts';
import { text } from '../../text/text.ts';
import { pathOf } from '../../util/route.ts';
import { COLOR_OF } from '../../util/square.ts';
import { pathOfTarget } from '../../util/target.ts';
import { formatDay } from '../../util/time.ts';
import { useAhead } from '../../util/useAhead.ts';
import { OwnerPicture } from '../common/Avatar.tsx';
import { Line, Lines } from '../common/Lines.tsx';
import { Link } from '../common/Link.tsx';
import { Mark } from '../common/Square.tsx';

type ControlLinesProps = {
  readonly controls: readonly ControlSummary[];
  readonly label: string;
  readonly peek?: boolean;
  /** What stands before the way a control is proven. */
  noteOf?(control: ControlSummary): string;
  /** A sentence about it, so it stands at the end. */
  reasonOf?(control: ControlSummary): string;
  endOf?(control: ControlSummary): ComponentChildren;
};

export function ControlLines({ controls, label, peek = false, noteOf, reasonOf, endOf }: ControlLinesProps) {
  const ahead = useAhead(API.controls, controlDetail);

  return (
    <Lines label={label} shift={controls.map(({ id }) => id).join()}>
      {controls.map((control) => (
        <Line
          key={control.id}
          name={`control/${control.id}`}
          to={peek ? undefined : pathOf('controls', { id: control.id })}
          peek={{ kind: 'control', id: control.id }}
          ahead={ahead(control.id)}
          start={<Mark color={COLOR_OF[control.status]} />}
          title={control.title}
          detail={[noteOf?.(control), detailOf(control), reasonOf?.(control)].filter(Boolean).join(', ')}
          end={
            endOf?.(control) ?? (
              <>
                {control.unknown ? <Unknown unknown={control.unknown} /> : text.status[control.status]}
                {(control.owner ?? control.doneBy) && <OwnerPicture owner={control.owner ?? control.doneBy} asked={control.ownOwner !== null} />}
              </>
            )
          }
        />
      ))}
    </Lines>
  );
}

/** How it is proven, and where it fails or when it is due. */
function detailOf({ proof, behind, failing, places, nextProofAt, unknown }: ControlSummary): string {
  const words = text.control;
  const extra = behind === 'TASK' && nextProofAt && !unknown ? words.due(formatDay(nextProofAt)) : failing > 0 ? words.failing(failing, places) : null;

  return [words.proofs[proof], extra].filter(Boolean).join(', ');
}

/** The reason, and the page where somebody changes it. The line itself leads to the control. */
function Unknown({ unknown: { reason, dueBy, target } }: { readonly unknown: NonNullable<ControlSummary['unknown']> }) {
  const words = reason === 'DATE_SET' && dueBy ? text.unknown.dueBy(formatDay(dueBy)) : text.unknown[reason];
  const path = target.kind === 'CONTROL' ? undefined : pathOfTarget(target);

  return path ? (
    <Link class="link above" to={path}>
      {words}
    </Link>
  ) : (
    <span>{words}</span>
  );
}
