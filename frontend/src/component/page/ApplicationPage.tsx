import { API } from '../../constant/api.ts';
import { applicationRules, type ApplicationRules, type OfferedRules, type RulesDecision } from '../../model/api.gen.ts';
import { useLead, useOffice } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { itemPath } from '../../util/path.ts';
import { pathOf } from '../../util/route.ts';
import { useResource } from '../../util/useResource.ts';
import { Answer } from '../common/Answer.tsx';
import { Moment } from '../common/Day.tsx';
import { Fact, Facts, More } from '../common/Facts.tsx';
import { Box, PageTop, Section } from '../common/PageTop.tsx';
import { UnlinkedNote } from '../framework/LinkNotes.tsx';
import { OfferedCard } from '../source/OfferedCard.tsx';

/** The rules that an application brings about itself, and what people answered. */
export function ApplicationPage({ kind }: { readonly kind: string }) {
  return <Answer state={useResource(itemPath(API.applications, kind), applicationRules)}>{(rules) => <Rules rules={rules} />}</Answer>;
}

function Rules({ rules }: { readonly rules: ApplicationRules }) {
  const { kind, name, onServer, inUse, unusable, offered, problems, decisions } = rules;
  const words = text.applications;
  const office = useOffice();
  const lead = useLead();
  const waiting = offered.filter(({ state }) => state === 'WAITING');
  const others = offered.filter(({ state }) => state !== 'WAITING');
  const isEmpty = !inUse && offered.length === 0 && problems.length === 0 && !onServer;

  return (
    <>
      <PageTop title={name} crumbs={[...(office ? [[text.assets.title, pathOf('assets')] as const] : []), [text.assets.sources, pathOf('sources')]]} here={name} lead={text.sources.reported} />
      {onServer && (
        <Box tone="ask">
          <p>
            <b>{words.onServer}</b>
          </p>
          <p>{words.onServerNext}</p>
        </Box>
      )}
      {unusable && !onServer && (
        <Box tone="bad">
          <p>
            <b>{words.unusable}</b>
          </p>
          <p>{unusable}</p>
        </Box>
      )}
      {problems.map(({ sourceId, problem }) => (
        <Box key={sourceId} tone="bad">
          <p>
            <b>{words.problem(sourceId)}</b>
          </p>
          <p>{problem}</p>
          <p class="dim">{inUse ? words.problemNextKept : words.problemNext}</p>
        </Box>
      ))}
      {isEmpty && <p class="empty">{words.empty}</p>}
      {waiting.length > 0 && (
        <div class="proposals">
          {waiting.map((version) => (
            <OfferedCard key={version.digest} version={version} rules={rules} />
          ))}
        </div>
      )}
      {inUse && lead && <UnlinkedNote application={kind} />}
      {inUse && !onServer && <InUse rules={rules} decision={inUse} />}
      {others.length > 0 && <Others versions={others} rules={rules} />}
      {decisions.length > 0 && <History decisions={decisions} kind={kind} />}
    </>
  );
}

function InUse({ rules: { inUseBy }, decision: { person, at, digest } }: { readonly rules: ApplicationRules; readonly decision: RulesDecision }) {
  const words = text.applications;

  return (
    <Section title={words.inUse}>
      <Facts>
        <Fact name={words.approvedBy}>
          {person}, <Moment value={at} />
        </Fact>
        <Fact name={words.sources}>{inUseBy.length > 0 ? inUseBy.join(', ') : words.noSource}</Fact>
        <Fact name={words.digest}>
          <code>{digest}</code>
        </Fact>
      </Facts>
    </Section>
  );
}

/** Nobody is asked about these again. An application that went back to an earlier version still needs a way to use it. */
function Others({ versions, rules }: { readonly versions: readonly OfferedRules[]; readonly rules: ApplicationRules }) {
  const words = text.applications;

  return (
    <Section title={words.others}>
      {versions.map((version) => (
        <More key={version.digest} title={`${words.states[version.state]}, ${version.sources.join(', ')}`}>
          <OfferedCard version={version} rules={rules} />
        </More>
      ))}
    </Section>
  );
}

function History({ decisions, kind }: { readonly decisions: readonly RulesDecision[]; readonly kind: string }) {
  const words = text.applications;

  return (
    <Section title={text.approvals.decided}>
      <ul class="plain" aria-label={`${text.approvals.decided}: ${kind}`}>
        {decisions.map(({ digest, agreed, person, at }) => (
          <li key={`${at}/${digest}`}>
            {agreed ? words.approved : words.rejected} {words.by} {person}, <Moment value={at} /> <code class="dim">{digest.slice(0, 12)}</code>
          </li>
        ))}
      </ul>
    </Section>
  );
}
