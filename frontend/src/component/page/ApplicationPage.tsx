import { API } from '../../constant/api.ts';
import { connectId } from '../../constant/collector.ts';
import { applicationRules, source as sourceSchema, type ApplicationRules, type OfferedRules, type RulesDecision, type Source } from '../../model/api.gen.ts';
import { useHasRole, useLead, useOffice } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { itemPath } from '../../util/path.ts';
import { isWithoutRules } from '../../util/problem.ts';
import { pathOf } from '../../util/route.ts';
import { array } from '../../util/schema.ts';
import { COLOR_OF } from '../../util/square.ts';
import { useResource } from '../../util/useResource.ts';
import { WaitingBox } from '../approval/WaitingBox.tsx';
import { Answer } from '../common/Answer.tsx';
import { Moment } from '../common/Day.tsx';
import { Fact, Facts, More } from '../common/Facts.tsx';
import { Link } from '../common/Link.tsx';
import { Line, Lines } from '../common/Lines.tsx';
import { Box, PageTop, Section } from '../common/PageTop.tsx';
import { Mark } from '../common/Square.tsx';
import { UnlinkedNote } from '../framework/LinkNotes.tsx';
import { Admissions } from '../source/Admission.tsx';
import { OfferedCard } from '../source/OfferedCard.tsx';
import { SourceGaps } from '../source/SourceGaps.tsx';
import { Installations } from '../source/SourceLines.tsx';

const SOURCES = array(sourceSchema);

/** What an application brings to the company, how its installations are, and what waits for an answer. */
export function ApplicationPage({ kind }: { readonly kind: string }) {
  return <Answer state={useResource(itemPath(API.applications, kind), applicationRules)}>{(rules) => <Rules rules={rules} />}</Answer>;
}

function Rules({ rules }: { readonly rules: ApplicationRules }) {
  const { kind, name, onServer, inUse, controls, unusable, offered, problems, decisions, mayDecide } = rules;
  const words = text.applications;
  const office = useOffice();
  const lead = useLead();
  const own = useResource(API.sources, SOURCES).data?.filter((source) => source.kind === kind);
  const strangers = inUse ? (own ?? []).filter(({ state }) => state === 'WAITING' || state === 'PROPOSED').map(({ id }) => id) : [];
  const waiting = offered.filter(({ state }) => state === 'WAITING');
  const others = offered.filter(({ state }) => state !== 'WAITING');
  /** Another part of the page already says what is wrong with the rules, and what to do. */
  const isExplained = unusable !== null || (mayDecide && waiting.length > 0);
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
      {mayDecide && <Waiting versions={waiting} rules={rules} strangers={strangers} />}
      {own && <Things sources={own} />}
      {own?.filter((source) => !(isExplained && isWithoutRules(source))).map((source) => (
        <SourceGaps key={source.id} source={source} withRules />
      ))}
      <Controls controls={controls} />
      {inUse && lead && <UnlinkedNote application={kind} />}
      {own && <Sources kind={kind} own={own} />}
      {!mayDecide && <Waiting versions={waiting} rules={rules} strangers={strangers} />}
      {others.length > 0 && <Others versions={others} rules={rules} strangers={strangers} />}
      {decisions.length > 0 && <Decisions decisions={decisions} inUse={onServer ? null : inUse} />}
    </>
  );
}

/** @property strangers sources of the application that nobody has approved, although its rules are in use */
type VersionsProps = { readonly versions: readonly OfferedRules[]; readonly rules: ApplicationRules; readonly strangers: readonly string[] };

/** It stands first only for somebody who can answer. */
function Waiting({ versions, rules, strangers }: VersionsProps) {
  if (versions.length === 0) return null;

  return (
    <Section title={text.applications.newRules}>
      <div class="proposals">
        {versions.map((version) => (
          <OfferedCard key={version.digest} version={version} rules={rules} strangers={strangers} />
        ))}
      </div>
    </Section>
  );
}

/** What the application brings to the company. Whoever only connects sources sees the states without the pages. */
function Controls({ controls }: { readonly controls: ApplicationRules['controls'] }) {
  const words = text.applications;
  const office = useOffice();

  if (controls.length === 0) return null;

  return (
    <Section title={words.controls} count={controls.length}>
      <Lines label={words.controls}>
        {controls.map(({ controlId, title, status }) => (
          <Line key={controlId} name={controlId} to={office ? pathOf('controls', { id: controlId }) : undefined} start={<Mark color={COLOR_OF[status]} />} title={title} end={text.status[status]} />
        ))}
      </Lines>
    </Section>
  );
}

function Things({ sources }: { readonly sources: readonly Source[] }) {
  const things = [...new Set(sources.flatMap(({ sees }) => sees))];

  if (things.length === 0) return null;

  return (
    <Facts>
      <Fact name={text.applications.has}>{things.join(', ')}</Fact>
    </Facts>
  );
}

function Sources({ kind, own }: { readonly kind: string; readonly own: readonly Source[] }) {
  const words = text.applications;
  const administrator = useHasRole('ADMINISTRATOR');

  return (
    <Section title={words.installations} action={administrator && <Link to={pathOf('connect', { id: connectId(kind) })}>{text.connect.anotherInstallation}</Link>}>
      {own.length > 0 ? <Installations sources={own} /> : <p class="empty">{words.noSource}</p>}
      {own.filter(({ waiting }) => waiting !== null).map((source) => (
        <WaitingBox key={source.id} waiting={source.waiting} locked named />
      ))}
      {administrator && <Admissions sources={own.filter(({ state, lastObservedAt }) => state === 'WAITING' && lastObservedAt !== null)} />}
    </Section>
  );
}

/** Nobody is asked about these again. An application that went back to an earlier version still needs a way to use it. */
function Others({ versions, rules, strangers }: VersionsProps) {
  const words = text.applications;

  return (
    <Section title={words.others}>
      {versions.map((version) => (
        <More key={version.digest} title={`${words.states[version.state]}, ${version.sources.join(', ')}`}>
          <OfferedCard version={version} rules={rules} strangers={strangers} />
        </More>
      ))}
    </Section>
  );
}

/** Only an auditor needs to know exactly which file it was. */
function Decisions({ decisions, inUse }: { readonly decisions: readonly RulesDecision[]; readonly inUse: RulesDecision | null }) {
  const words = text.applications;

  return (
    <More title={words.history}>
      <ul class="plain technical" aria-label={words.history}>
        {decisions.map(({ digest, agreed, person, at }) => (
          <li key={`${at}/${digest}`}>
            {agreed ? words.approved : words.rejected} {words.by} {person}, <Moment value={at} />
            {inUse?.at === at && <b> {words.rulesInUse}</b>}
            <br />
            <code>
              {words.digest} {digest}
            </code>
          </li>
        ))}
      </ul>
    </More>
  );
}
