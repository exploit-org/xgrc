import { useEffect, useState } from 'preact/hooks';
import { API, POLL_CHECKED_MS } from '../../constant/api.ts';
import { findingDetail, type Finding, type FindingDetail } from '../../model/api.gen.ts';
import { router } from '../../service/navigation.ts';
import { useIsOwner, useLead, useOffice } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { dueState } from '../../util/due.ts';
import { nameOfLocation } from '../../util/location.ts';
import { shortName } from '../../util/name.ts';
import { itemPath } from '../../util/path.ts';
import { pathOf } from '../../util/route.ts';
import { isWebAddress } from '../../util/safe-link.ts';
import { formatNearDay } from '../../util/time.ts';
import { usePolling } from '../../util/usePolling.ts';
import { useResource } from '../../util/useResource.ts';
import { WaitingBox } from '../approval/WaitingBox.tsx';
import { Answer } from '../common/Answer.tsx';
import { Avatar, OwnerName } from '../common/Avatar.tsx';
import { useFold } from '../common/Lines.tsx';
import { agoOf, sourceNames } from '../common/Names.tsx';
import { Box, PageTop } from '../common/PageTop.tsx';
import { State } from '../common/Square.tsx';
import { AssignForm } from '../finding/AssignForm.tsx';
import { Exception, FindingAnswers } from '../finding/FindingAnswers.tsx';
import { FixedFinding } from '../finding/FixedFinding.tsx';
import { More } from '../common/Facts.tsx';
import { Instructions } from '../finding/Instructions.tsx';
import { WhereItIs } from '../finding/WhereItIs.tsx';
import { NextItem } from '../work/NextItem.tsx';
import { RequirementLinks } from '../work/RequirementLinks.tsx';

const FOLD = { most: 12, first: 10 };

/** @param item which of the failed ones the fixes name. Empty for the first one */
export function FindingPage({ id, item }: { readonly id: string; readonly item: string }) {
  const path = itemPath(API.findings, id);
  const state = useResource(item ? `${path}?${new URLSearchParams({ item }).toString()}` : path, findingDetail);
  const [last, setLast] = useState<FindingDetail | null>(null);
  const isItemOver = item !== '' && state.failure?.kind === 'notFound';

  usePolling(state.data?.finding.state === 'CHECKING', state.reload, POLL_CHECKED_MS);

  // The address names something that no longer fails. The finding itself knows whether anything is left.
  useEffect(() => {
    if (isItemOver) router().replace(pathOf('findings', { id }));
  }, [isItemOver]);

  if (state.data && state.data !== last) setLast(state.data);
  if (isItemOver && last) return <Content detail={last} item="" />;

  // Another item of the same finding keeps the page in its place until its fixes are there.
  return (
    <Answer state={state} known={last && <Content detail={last} item={item} />}>
      {(detail) => <Content detail={detail} item={item} />}
    </Answer>
  );
}

function useHomeCrumb(): readonly [string, string] {
  return [useOffice() ? text.nav.home : text.nav.work, pathOf('home')];
}

function Content({ detail, item }: { readonly detail: FindingDetail; readonly item: string }) {
  const words = text.finding;
  const crumbs = [useHomeCrumb()];
  const { fixed } = detail;

  if (fixed) return <FixedFinding detail={detail} repair={fixed} crumbs={crumbs} />;

  const { finding, fixes, recheck, care, fixesFor, seenBy, exception, requirements, waiting } = detail;
  const { action, why, subject, state } = finding;
  const source = sourceNames(seenBy)[0] ?? '';
  const isChecking = state === 'CHECKING';

  return (
    <>
      <PageTop title={words.title(action, shortName(subject))} crumbs={crumbs} here={words.crumb} lead={<Place detail={detail} />} />
      <WhoAndWhen finding={finding} mayAssign={!waiting} />
      <p>{why}</p>
      {isChecking && (
        <Box>
          <div role="status">
            <State color="wait">
              <b>{words.checking}</b>
            </State>
            <p class="dim">{words.checkingText(source)}</p>
          </div>
        </Box>
      )}
      {state === 'EXCEPTION' && exception && <Exception exception={exception} />}
      <WaitingBox waiting={waiting} locked />
      <Ticket finding={finding} />
      {!isChecking && (
        <>
          <FailedItems detail={detail} item={item} />
          <Instructions key={fixesFor ?? ''} ways={fixes} care={care} />
          {recheck.length > 0 && (
            <More title={text.answer.recheck}>
              <Instructions ways={recheck} />
            </More>
          )}
          <FindingAnswers detail={detail} />
        </>
      )}
      {(isChecking || state === 'EXCEPTION') && <NextItem />}
      {requirements && requirements.length > 0 && (
        <div class="hint required-by">
          {words.requiredBy}: <RequirementLinks items={requirements} />
        </div>
      )}
    </>
  );
}

/** The connection makes it. The page only leads there. */
function Ticket({ finding: { ticketUrl } }: { readonly finding: Finding }) {
  if (!ticketUrl || !isWebAddress(ticketUrl)) return null;

  return (
    <p>
      {text.finding.ticket}:{' '}
      <a class="link" href={ticketUrl} target="_blank" rel="noopener noreferrer">
        {ticketUrl.replace(/^https?:\/\//, '')}
      </a>
    </p>
  );
}

function Place({ detail: { finding, seenBy } }: { readonly detail: FindingDetail }) {
  const { assetName, location } = finding;
  const [first] = seenBy;
  const place = nameOfLocation(location, assetName);

  return (
    <>
      <WhereItIs finding={finding} />. {first ? text.finding.found(place, agoOf(first.lastSeenAt)) : place}
    </>
  );
}

/** Who does it, how dangerous it is, until when, and since when it is open. */
function WhoAndWhen({ finding, mayAssign }: { readonly finding: Finding; readonly mayAssign: boolean }) {
  const words = text.finding;
  const lead = useLead();
  const { owner, severity, dueBy, since, state, systemId } = finding;
  const own = useIsOwner(owner);
  const [open, setOpen] = useState(false);
  const now = Date.now();
  const day = formatNearDay(dueBy, now);
  const due = state === 'EXCEPTION' ? words.until(day) : { today: words.dueToday, later: words.due(day), overdue: words.overdue(day) }[dueState(dueBy, now)];
  // The owner of a control is chosen only by the lead.
  const mayGive = mayAssign && (lead || (own && systemId !== null));

  return (
    <>
      <div class="who-when">
        <Avatar name={owner?.name ?? null} silent />
        <OwnerName owner={owner} asked={false} />
        <span class="dim">
          <b>{text.severity[severity]}</b>, {due}, {words.since(formatNearDay(since, now))}
        </span>
        {mayGive && (
          <button type="button" class="link quiet" aria-expanded={open} onClick={() => setOpen(!open)}>
            {words.assign}
          </button>
        )}
      </div>
      {open && mayGive && <AssignForm finding={finding} onClose={() => setOpen(false)} />}
    </>
  );
}

/** Such as the people without a second factor. The fixes name one of them at a time. */
function FailedItems({ detail: { finding, failedItems, fixesFor, fixes }, item }: { readonly detail: FindingDetail; readonly item: string }) {
  const words = text.finding;
  const { shown, more } = useFold(failedItems, false, FOLD);
  const isNamed = failedItems.length > 1 && fixesFor !== null && fixes.some(({ text: content }) => content.includes(fixesFor));
  const isAsset = failedItems.length === 1 && failedItems[0] === finding.assetName;
  const choose = (name: string) => router().replace(pathOf('findings', { id: finding.id, filters: { item: name } }));

  if (failedItems.length === 0 || isAsset) return null;

  return (
    <div class="failed-items">
      <span class="dim">{words.failed}</span>
      {shown.map((name) =>
        isNamed ? (
          <button key={name} type="button" class="button small" aria-pressed={name === (item || fixesFor)} onClick={() => choose(name)}>
            {name}
          </button>
        ) : (
          <span key={name}>{name}</span>
        )
      )}
      {more}
    </div>
  );
}
