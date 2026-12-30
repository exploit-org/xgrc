import { useState } from 'preact/hooks';
import { API } from '../../constant/api.ts';
import { APPLICATION_PATTERN, applicationOf, AWS_LIST_COMPLETE_MS, connectId, ENROLL_COMMANDS, EXAMPLE_SOURCE_IDS, INVITATION_FILE, MODULE_FILES, SETTINGS_FILES, SOURCE_ID_PATTERN, isDeviceSetup, isPeopleSetup, kindOf, MODULE_SETUPS, NEW_APPLICATION, SETUP_GUIDES, SETUPS, type Setup } from '../../constant/collector.ts';
import { DEVELOPER_GUIDE } from '../../constant/guides.ts';
import { application, createdInvitation, invitation, source, type Source } from '../../model/api.gen.ts';
import { recordAtOnce } from '../../service/application.ts';
import { router } from '../../service/navigation.ts';
import { useOffice } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { saveFile } from '../../util/download.ts';
import { pathOfGuide } from '../../util/guide.ts';
import { pathOf } from '../../util/route.ts';
import { array } from '../../util/schema.ts';
import { useAction } from '../../util/useAction.ts';
import { usePolling } from '../../util/usePolling.ts';
import { useResource } from '../../util/useResource.ts';
import { WaitingBox } from '../approval/WaitingBox.tsx';
import { Answer, Waiting } from '../common/Answer.tsx';
import { Link } from '../common/Link.tsx';
import { PageTop } from '../common/PageTop.tsx';
import { TextField } from '../form/Fields.tsx';
import { FormFailure } from '../form/Form.tsx';
import { ApplicationRun } from '../source/ApplicationRun.tsx';
import { Choices } from '../source/Choices.tsx';
import { Admission } from '../source/Admission.tsx';
import { FoundAssets } from '../source/FoundAssets.tsx';
import { FoundComputers } from '../source/FoundComputers.tsx';
import { FoundPeople } from '../source/FoundPeople.tsx';
import { RunStep, type Run } from '../source/RunStep.tsx';
import { Step } from '../source/Step.tsx';

const SOURCES = array(source);
const INVITATIONS = array(invitation);
const APPLICATIONS = array(application);

type ConnectPageProps = { readonly kind: string; readonly sourceId: string };

/** The address keeps the invited source, so a reload continues to wait for it. */
export function ConnectPage({ kind: name, sourceId }: ConnectPageProps) {
  const setup = SETUPS.find((item) => item === name);
  const kind = applicationOf(name);

  if (setup) return <Steps key={name} target={targetOf(setup)} sourceId={sourceId} />;
  if (kind) return <ApplicationSteps key={name} id={name} kind={kind} sourceId={sourceId} />;
  if (name === NEW_APPLICATION) return <NewApplication />;

  return <Choices only={name} asked />;
}

/** Only its developer knows the name that begins all IDs in its rules. */
function NewApplication() {
  const words = text.connect;
  const [kind, setKind] = useState('');
  const isGood = APPLICATION_PATTERN.test(kind);

  return (
    <div class="connect">
      <PageTop title={words.newTitle} crumbs={[[text.assets.sources, pathOf('sources')]]} here={words.newTitle} lead={words.newText} />
      <form
        class="form"
        onSubmit={(event) => {
          event.preventDefault();
          if (isGood) router().open(pathOf('connect', { id: connectId(kind) }));
        }}
      >
        <TextField label={words.newName} hint={words.newNameHint} value={kind} problem={kind === '' || isGood ? undefined : words.newNameProblem} onChange={setKind} />
        <button type="submit" class="button button-main" disabled={!isGood}>
          {words.next}
        </button>
        <p class="hint">
          <Link to={pathOfGuide(DEVELOPER_GUIDE)}>{words.forDeveloper}</Link>
        </p>
      </form>
    </div>
  );
}

/** One that XGRC does not know yet has only the short name. */
function ApplicationSteps({ id, kind, sourceId }: { readonly id: string; readonly kind: string; readonly sourceId: string }) {
  return (
    <Answer state={useResource(API.applications, APPLICATIONS)}>
      {(all) => {
        const title = all.find((item) => item.kind === kind)?.name ?? kind;

        return <Steps target={{ id, kind, title, suggestedId: kind, finds: 'things', run: null, expired: text.connect.expired }} sourceId={sourceId} />;
      }}
    </Answer>
  );
}

/** What somebody connects. */
type Target = {
  /** Of the address. */
  readonly id: string;
  readonly kind: string;
  readonly title: string;
  readonly suggestedId: string;
  readonly finds: 'things' | 'people' | 'devices';
  /** Null for an application, whose way depends on its sign-in. */
  readonly run: Run | null;
  readonly expired: string;
};

function targetOf(setup: Setup): Target {
  return {
    id: setup,
    kind: kindOf(setup),
    title: text.connect.names[setup],
    suggestedId: EXAMPLE_SOURCE_IDS[setup],
    finds: isPeopleSetup(setup) ? 'people' : isDeviceSetup(setup) ? 'devices' : 'things',
    run: { before: text.connect.before[setup] ?? [], settings: SETTINGS_FILES[setup] ?? null, commands: ENROLL_COMMANDS[setup](window.location.origin), guide: SETUP_GUIDES[setup], module: MODULE_FILES[setup] },
    expired: MODULE_SETUPS.includes(setup) ? text.connect.expiredModule : text.connect.expired
  };
}

type StepsProps = { readonly target: Target; readonly sourceId: string };

function Steps(props: StepsProps) {
  const sources = useResource(API.sources, SOURCES);

  return <Answer state={sources}>{(all) => <StepList {...props} sources={all} onAsk={sources.reload} />}</Answer>;
}

function StepList({ target, sourceId, sources, onAsk }: StepsProps & { readonly sources: readonly Source[]; onAsk(): void }) {
  const { id, title, suggestedId, finds, run } = target;
  const taken = sources.map((item) => item.id);
  // The commands of an application follow the name, because each source has files of its own.
  const [name, setName] = useState(sourceId || freeName(suggestedId, taken));
  const nameProblem = SOURCE_ID_PATTERN.test(name) ? (taken.includes(name) ? text.problem.idTaken : undefined) : text.connect.sourceNameHint;
  const office = useOffice();
  const known = sources.find((item) => item.id === sourceId);
  const connected = known != null && known.lastObservedAt !== null;
  const waiting = sourceId !== '' && !connected;
  const invitations = useResource(waiting ? API.invitations : null, INVITATIONS);
  const expired = waiting && !known && invitations.data !== null && !invitations.data.some((item) => item.sourceId === sourceId);
  const running = waiting && !expired;
  const counts = known?.state === 'COUNTS';
  // The rules of an application come before its first data.
  const isApplication = run === null;
  const hasRules = known != null && (known.rules !== null || connected);
  const rulesCount = connected || known?.rules === 'IN_USE' || known?.rules === 'ON_SERVER' || known?.rules === 'EARLIER';
  const steps = isApplication ? { rules: 3, count: 4, look: 5 } : { rules: 0, count: 3, look: 4 };
  const serverKeyId = invitations.data?.find((item) => item.sourceId === sourceId)?.serverKeyId ?? '';

  usePolling(running, () => {
    onAsk();
    invitations.reload();
  });

  return (
    <div class="connect">
      <PageTop title={text.connect.title(title)} crumbs={[...(office ? [finds === 'people' ? ([text.people.title, pathOf('people')] as const) : ([text.assets.title, pathOf('assets')] as const)] : []), [text.assets.sources, pathOf('sources')]]} here={title} lead={text.connect.text} />
      <ol class="steps">
        <Step number={1} state={sourceId === '' || expired ? 'now' : 'done'} title={text.connect.save}>
          <Invite target={target} sourceId={sourceId} name={name} problem={nameProblem} expired={expired} onName={setName} />
        </Step>
        <Step number={2} state={connected || (isApplication && hasRules) ? 'done' : running ? 'now' : 'later'} title={text.connect.run}>
          {run ? <RunStep run={run} waiting={running} serverKeyId={serverKeyId} /> : <ApplicationRun sourceId={sourceId || (nameProblem ? freeName(suggestedId, taken) : name)} waiting={running && !hasRules} serverKeyId={serverKeyId} />}
        </Step>
        {isApplication && (
          <Step number={steps.rules} state={rulesCount ? 'done' : hasRules ? 'now' : 'later'} title={text.connect.rules}>
            {hasRules && !connected && <RulesStep kind={target.kind} source={known} counts={rulesCount} />}
          </Step>
        )}
        <Step number={steps.count} state={counts ? 'done' : connected ? 'now' : 'later'} title={text.connect.count}>
          {connected && known.state === 'WAITING' && <Admission source={known} />}
          {connected && known.waiting && <WaitingBox waiting={known.waiting} locked />}
        </Step>
        {office && counts && finds === 'people' && <FoundPeople />}
        {office && counts && finds === 'devices' && <FoundComputers />}
        {office && counts && finds === 'things' && <FoundAssets sourceId={sourceId} growing={id === 'aws' && Date.now() - Date.parse(known.registeredAt) < AWS_LIST_COMPLETE_MS} />}
        {office && !counts && (
          <Step number={steps.look} state="later" title={{ things: text.connect.look, people: text.connect.lookPeople, devices: text.connect.lookDevices }[finds]}>
            {null}
          </Step>
        )}
      </ol>
    </div>
  );
}

/** Somebody has to read what the application says about itself. After that the collector has to come again. */
function RulesStep({ kind, source: { rules, rulesProblem }, counts }: { readonly kind: string; readonly source: Source; readonly counts: boolean }) {
  const words = text.connect;

  if (counts)
    return (
      <>
        <p>{words.rulesAgain}</p>
        <Waiting>{words.waiting}</Waiting>
      </>
    );

  return (
    <>
      {rules === 'UNUSABLE' && rulesProblem && <p class="problem">{rulesProblem}</p>}
      <p>
        <Link class="button button-main" to={pathOf('applications', { id: kind })}>
          {rules === 'WAITING' ? text.applications.review : text.applications.open}
        </Link>
      </p>
      {rules === 'WAITING' && <p class="hint">{text.applications.waitFirst}</p>}
    </>
  );
}

type InviteProps = { readonly target: Target; readonly sourceId: string; readonly name: string; readonly problem: string | undefined; readonly expired: boolean; onName(name: string): void };

/** The code goes only into the file of the person. The page neither shows nor keeps it. */
function Invite({ target, sourceId, name, problem, expired, onName }: InviteProps) {
  const action = useAction();
  const save = () =>
    action.run(async () => {
      const { code } = await recordAtOnce('POST', API.invitations, createdInvitation, { sourceId: name, kind: target.kind });

      saveFile(new Blob([code], { type: 'text/plain' }), INVITATION_FILE);
      router().replace(pathOf('connect', { id: target.id, tab: name }));
    });

  if (sourceId !== '' && !expired)
    return (
      <p>
        <code>{INVITATION_FILE}</code> <span class="dim">{sourceId}</span>
      </p>
    );

  return (
    <>
      <TextField label={text.connect.sourceName} value={name} problem={problem} onChange={onName} />
      {expired && <p class="problem">{target.expired}</p>}
      <button type="button" class="button button-main" disabled={action.busy || problem !== undefined} onClick={() => void save()}>
        {text.connect.download}
      </button>
      <p class="hint">{text.connect.once}</p>
      <FormFailure failure={action.failure} />
    </>
  );
}

function freeName(name: string, taken: readonly string[]): string {
  let number = 2;

  if (!taken.includes(name)) return name;

  while (taken.includes(`${name}-${number}`)) number++;

  return `${name}-${number}`;
}
