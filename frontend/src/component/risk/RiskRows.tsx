import { API } from '../../constant/api.ts';
import { riskDetail, type RiskSummary } from '../../model/api.gen.ts';
import { text } from '../../text/text.ts';
import { formatDay } from '../../util/time.ts';
import { useAhead } from '../../util/useAhead.ts';
import { OwnerPicture } from '../common/Avatar.tsx';
import { Icon } from '../common/Icon.tsx';
import { Line, Lines, useFold } from '../common/Lines.tsx';
import { RiskMeter } from './RiskMeter.tsx';

const FOLD = { most: 12, first: 10 };
const MOST_SYSTEMS = 3;

/** Risks of one group, the highest first and then the one that is due first. */
export function RiskRows({ risks, label }: { readonly risks: readonly RiskSummary[]; readonly label: string }) {
  const ahead = useAhead(API.risks, riskDetail);
  const { shown, more } = useFold(
    risks.toSorted((a, b) => b.position.rank - a.position.rank || Number(b.overdue) - Number(a.overdue) || (a.dueBy ?? '9').localeCompare(b.dueBy ?? '9')),
    false,
    FOLD
  );

  return (
    <>
      <Lines label={label} class="lines risks" shift={shown.map(({ id }) => id).join()}>
        {shown.map((risk) => {
          const { now, rank, ranks, aboveLimit } = risk.position;

          return (
            <Line
              key={risk.id}
              name={`risk/${risk.id}`}
              peek={{ kind: 'risk', id: risk.id }}
              ahead={ahead(risk.id)}
              start={<Icon name="risk" />}
              title={risk.title}
              detail={
                <>
                  {detailOf(risk)}
                  <span class="phone-only">
                    <Treatment risk={risk} />
                  </span>
                </>
              }
              end={
                <>
                  <span class="risk-treatment">
                    <Treatment risk={risk} />
                  </span>
                  <RiskMeter level={now} rank={rank} ranks={ranks} aboveLimit={aboveLimit} />
                  <OwnerPicture owner={risk.owner} asked={risk.ownOwner !== null} />
                </>
              }
            />
          );
        })}
      </Lines>
      {more}
    </>
  );
}

function Treatment({ risk: { treatment, dueBy, overdue } }: { readonly risk: RiskSummary }) {
  return (
    <>
      {text.risks.treatments[treatment]}
      {dueBy && <span class={overdue ? 'problem' : 'dim'}> {formatDay(dueBy)}</span>}
    </>
  );
}

function detailOf({ systems, systemCount, lacking }: RiskSummary): string {
  if (lacking > 0 && systemCount > MOST_SYSTEMS) return text.risks.lacking(lacking, systemCount);
  if (systemCount > MOST_SYSTEMS) return text.assets.data.systemCount(systemCount);

  return systems.map(({ name }) => name).join(', ');
}
