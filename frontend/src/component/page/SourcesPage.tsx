import { useState } from 'preact/hooks';
import { API } from '../../constant/api.ts';
import { connectId } from '../../constant/collector.ts';
import { source as sourceSchema, type Source } from '../../model/api.gen.ts';
import { record } from '../../service/application.ts';
import { useHasRole, useOffice } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { itemPath } from '../../util/path.ts';
import { explainProblem } from '../../util/problem.ts';
import { nameOfScope } from '../../util/scope.ts';
import { pathOf } from '../../util/route.ts';
import { array } from '../../util/schema.ts';
import type { SquareColor } from '../../util/square.ts';
import { useAction } from '../../util/useAction.ts';
import { useResource } from '../../util/useResource.ts';
import { WaitingBox } from '../approval/WaitingBox.tsx';
import { Answer } from '../common/Answer.tsx';
import { Moment } from '../common/Day.tsx';
import { More } from '../common/Facts.tsx';
import { Link } from '../common/Link.tsx';
import { Line, Lines } from '../common/Lines.tsx';
import { agoOf } from '../common/Names.tsx';
import { Box, PageTop } from '../common/PageTop.tsx';
import { Reported } from '../common/Reported.tsx';
import { Mark } from '../common/Square.tsx';
import { Admissions, Removal } from '../source/Admission.tsx';
import { FormFailure } from '../form/Form.tsx';

const SOURCES = array(sourceSchema);
/** Enough to know what kind of source it is. */
const FIRST_FACTS = 3;

/** Every source, what it sees, and what nobody knows while one of them is silent. */
export function SourcesPage() {
  const administrator = useHasRole('ADMINISTRATOR');
  const words = text.sources;
  const office = useOffice();

  return (
    <>
      <PageTop title={words.title} crumbs={office ? [[text.assets.title, pathOf('assets')]] : []} here={text.assets.sources}>
        {administrator && (
          <Link class="button" to={pathOf('connect')}>
            {words.connect}
          </Link>
        )}
      </PageTop>
      <Answer state={useResource(API.sources, SOURCES)}>
        {(sources) => (
          <>
            {sources.length === 0 && <p class="empty">{words.empty}</p>}
            <SourceLines sources={sources} />
            <NewRules sources={sources} />
            {sources.filter(({ waiting }) => waiting !== null).map((source) => (
              <WaitingBox key={source.id} waiting={source.waiting} locked named />
            ))}
            {administrator && <Admissions sources={sources.filter(({ state, rules, scopes }) => state === 'WAITING' && (rules === null || scopes.length > 0))} />}
            {administrator && sources.filter(({ state, waiting }) => state === 'REVOKED' && !waiting).map((source) => <Removal key={source.id} source={source} />)}
            {sources.filter(isSilent).map((source) => (
              <SilentBox key={source.id} source={source} />
            ))}
            {sources
              .filter(({ problems, revokedAt }) => problems.length > 0 && !revokedAt)
              .map((source) => (
                <Box key={source.id} tone="ask">
                  <b>
                    {source.kindName} {source.id}: {words.problems}
                  </b>
                  <ul class="plain">
                    {source.problems.map((problem) => (
                      <li key={problem}>{explainProblem(problem, words.reasons, (scope) => nameOfScope(source, scope))}</li>
                    ))}
                  </ul>
                </Box>
              ))}
            {sources.length > 0 && (
              <More title={text.common.details}>
                {sources.map((source) => (
                  <Technical key={source.id} source={source} />
                ))}
              </More>
            )}
          </>
        )}
      </Answer>
    </>
  );
}

function isSilent({ silent, state }: Source): boolean {
  return silent && state === 'COUNTS';
}

function colorOf(source: Source): SquareColor {
  if (source.state === 'REMOVED') return 'empty';
  if (source.state !== 'COUNTS') return 'wait';
  if (!source.lastObservedAt) return 'none';

  return isSilent(source) ? 'bad' : 'ok';
}

function SourceLines({ sources }: { readonly sources: readonly Source[] }) {
  const words = text.sources;

  function endOf(source: Source): string {
    if (source.rules === 'UNUSABLE') return words.rulesBad;
    if (source.rules === 'WAITING' && !source.lastObservedAt) return words.rulesWait;
    if (!source.lastObservedAt) return words.never;
    if (source.state !== 'COUNTS') return words.states[source.state];

    return isSilent(source) ? words.silentFor(agoOf(source.lastObservedAt)) : agoOf(source.lastObservedAt);
  }

  return (
    <Lines label={words.title}>
      {sources.map((source) => (
        <Line
          key={source.id}
          name={`source/${source.id}`}
          faded={source.state === 'REMOVED'}
          to={source.application ? pathOf('applications', { id: source.kind }) : undefined}
          start={<Mark color={colorOf(source)} />}
          title={
            <>
              {source.kindName} <span class="dim">{source.id}</span> <Reported by={source.application} />
            </>
          }
          detail={source.sees.length > 0 && words.sees(source.sees.slice(0, FIRST_FACTS), source.sees.length - FIRST_FACTS)}
          end={endOf(source)}
        />
      ))}
    </Lines>
  );
}

/** Rules that wait, once for each application, however many instances bring them. */
function NewRules({ sources }: { readonly sources: readonly Source[] }) {
  const words = text.applications;
  const approver = useHasRole('APPROVER');
  const label = approver ? words.review : words.open;
  const kinds = new Map(sources.filter(({ rules }) => rules === 'WAITING').map((source) => [source.kind, source]));
  const isFirst = [...kinds.keys()].every((kind) => sources.every((source) => source.kind !== kind || !source.lastObservedAt));

  if (kinds.size === 0) return null;

  return (
    <Box tone="ask">
      <p>
        <b>{words.waitTitle([...kinds.values()].map(({ kindName }) => kindName))}</b>
      </p>
      <p>{isFirst ? words.waitFirst : words.waitText}</p>
      <div class="buttons">
        {[...kinds].map(([kind, { kindName }]) => (
          <Link key={kind} class={approver ? 'button' : 'link'} to={pathOf('applications', { id: kind })}>
            {kinds.size === 1 ? label : `${label}: ${kindName}`}
          </Link>
        ))}
      </div>
    </Box>
  );
}

function SilentBox({ source: { id, kind, kindName, blindControls } }: { readonly source: Source }) {
  const administrator = useHasRole('ADMINISTRATOR');
  const { silentSteps, again } = text.source;

  return (
    <Box tone="bad">
      <p>
        <b>{text.sources.silentTitle(kindName, id)}</b>
      </p>
      <ol class="step-list">
        <li>{silentSteps.first}</li>
        <li>{silentSteps.second}</li>
      </ol>
      {blindControls.length > 0 && <p>{text.sources.blind(blindControls.map(({ title }) => title))}</p>}
      {administrator && (
        <Link class="button" to={pathOf('connect', { id: connectId(kind) })}>
          {again}
        </Link>
      )}
    </Box>
  );
}

function Technical({ source: { id, keyId, registeredBy, registeredAt, revokedAt, sees } }: { readonly source: Source }) {
  const administrator = useHasRole('ADMINISTRATOR');

  return (
    <div class="technical">
      <b>{id}</b>
      {sees.length > 0 && (
        <span>
          {text.sources.all}: {sees.join(', ')}
        </span>
      )}
      <span class="dim">
        {text.source.by} {registeredBy}, <Moment value={registeredAt} />
      </span>
      <code>
        {text.source.key} {keyId}
      </code>
      {administrator && !revokedAt && <Revoke id={id} />}
    </div>
  );
}

/** Asked twice, because the source needs a new invitation to come back. */
function Revoke({ id }: { readonly id: string }) {
  const action = useAction();
  const [asked, setAsked] = useState(false);
  const revoke = () => action.run(async () => void (await record('POST', itemPath(API.sources, id, 'revocation'), sourceSchema, undefined)));

  if (!asked)
    return (
      <button type="button" class="link quiet" onClick={() => setAsked(true)}>
        {text.source.revoke}
      </button>
    );

  return (
    <>
      <p class="hint">{text.source.revokeText}</p>
      <div class="buttons">
        <button type="button" class="button" disabled={action.busy} onClick={() => void revoke()}>
          {text.source.revoke}
        </button>
        <button type="button" class="button" onClick={() => setAsked(false)}>
          {text.common.cancel}
        </button>
      </div>
      <FormFailure failure={action.failure} />
    </>
  );
}
