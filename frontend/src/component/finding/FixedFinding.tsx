import type { FindingDetail, Repair } from '../../model/api.gen.ts';
import { useOffice } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { nameOfLocation } from '../../util/location.ts';
import { formatDuration, minutesBetween } from '../../util/moment.ts';
import { shortName } from '../../util/name.ts';
import { pathOf } from '../../util/route.ts';
import { formatNearDay } from '../../util/time.ts';
import { Avatar, OwnerName } from '../common/Avatar.tsx';
import { Moment } from '../common/Day.tsx';
import { Link } from '../common/Link.tsx';
import { agoOf } from '../common/Names.tsx';
import { PageTop, type Crumb } from '../common/PageTop.tsx';
import { Mark } from '../common/Square.tsx';
import { NextItem } from '../work/NextItem.tsx';
import { WhereItIs } from './WhereItIs.tsx';

type FixedFindingProps = { readonly detail: FindingDetail; readonly repair: Repair; readonly crumbs: readonly Crumb[] };

/**
 * Somebody ran the command and comes back. Only a source makes it green, so the page says which one saw it and when.
 * Something that no longer exists was never repaired, and stays grey.
 */
export function FixedFinding({ detail: { finding }, repair: { seenAt, sourceId, kind, gone }, crumbs }: FixedFindingProps) {
  const words = text.finding;
  const office = useOffice();
  const { action, subject, assetName, location, controlId, owner, since, dueBy } = finding;
  const source = words.provider(text.assets.sourceNames[kind] ?? kind, sourceId);

  return (
    <>
      <PageTop
        title={words.title(action, shortName(subject))}
        crumbs={crumbs}
        here={words.crumb}
        lead={
          <>
            <WhereItIs finding={finding} />. {nameOfLocation(location, assetName)}
          </>
        }
      />
      <section class="fixed-box" data-gone={gone || undefined}>
        <div role="status">
          <h2>
            <Mark color={gone ? 'empty' : 'ok'} /> {gone ? words.gone : words.fixed}
          </h2>
          <p>
            {(gone ? words.goneBy : words.fixedBy)(source, agoOf(seenAt))}. <span class="dim"><Moment value={seenAt} /></span>
          </p>
        </div>
        <div class="who-when">
          {owner && <Avatar name={owner.name} silent />}
          {owner && <OwnerName owner={owner} asked={false} />}
          <span class="dim">{words.openFor(formatDuration(minutesBetween(since, seenAt)), formatNearDay(dueBy, Date.now()))}</span>
        </div>
        {office && (
          <Link class="button" to={pathOf('controls', { id: controlId })}>
            {words.toControl}
          </Link>
        )}
      </section>
      <NextItem />
    </>
  );
}
