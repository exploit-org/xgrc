import type { RequirementSummary } from '../../model/api.gen.ts';
import { text } from '../../text/text.ts';
import { pathOf } from '../../util/route.ts';
import { COLOR_OF } from '../../util/square.ts';
import { Line, Lines } from '../common/Lines.tsx';
import { Mark, Squares } from '../common/Square.tsx';

export function RequirementLines({ frameworkId, requirements, label }: { readonly frameworkId: string; readonly requirements: readonly RequirementSummary[]; readonly label: string }) {
  return (
    <Lines label={label} class="lines requirements">
      {requirements.map((requirement) => (
        <Line
          key={requirement.id}
          name={`requirement/${requirement.id}`}
          to={pathOf('requirements', { id: frameworkId, part: requirement.id })}
          faded={requirement.exclusion !== null}
          start={<Mark color={COLOR_OF[requirement.status]} title={text.status[requirement.status]} />}
          title={
            <>
              <span class="number dim">{requirement.id}</span> {requirement.summary}
            </>
          }
          detail={detailOf(requirement)}
          end={requirement.exclusion === null && <Squares controls={requirement.controls} />}
        />
      ))}
    </Lines>
  );
}

function detailOf({ exclusion, controls, proof, ownLinks }: RequirementSummary): string {
  const words = text.requirement;

  if (exclusion !== null) return exclusion;
  if (controls.length === 0) return words.noControls;

  return [proof && text.control.proofs[proof], ownLinks && words.ownLinks].filter(Boolean).join(', ');
}
