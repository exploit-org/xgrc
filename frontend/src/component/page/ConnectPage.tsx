import { useState } from 'preact/hooks';
import { API } from '../../constant/api.ts';
import { AWS_LIST_COMPLETE_MS, EXAMPLE_SOURCE_IDS, INVITATION_FILE, SOURCE_ID_PATTERN, isDeviceSetup, isPeopleSetup, kindOf, MODULE_SETUPS, SETUPS, type Setup } from '../../constant/collector.ts';
import { createdInvitation, invitation, source, type Source } from '../../model/api.gen.ts';
import { recordAtOnce } from '../../service/application.ts';
import { router } from '../../service/navigation.ts';
import { useOffice } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { saveFile } from '../../util/download.ts';
import { pathOf } from '../../util/route.ts';
import { array } from '../../util/schema.ts';
import { useAction } from '../../util/useAction.ts';
import { usePolling } from '../../util/usePolling.ts';
import { useResource } from '../../util/useResource.ts';
import { WaitingBox } from '../approval/WaitingBox.tsx';
import { Answer } from '../common/Answer.tsx';
import { PageTop } from '../common/PageTop.tsx';
import { TextField } from '../form/Fields.tsx';
import { FormFailure } from '../form/Form.tsx';
import { Choices } from '../source/Choices.tsx';
import { Admission } from '../source/Admission.tsx';
import { FoundAssets } from '../source/FoundAssets.tsx';
import { FoundComputers } from '../source/FoundComputers.tsx';
import { FoundPeople } from '../source/FoundPeople.tsx';
import { RunStep } from '../source/RunStep.tsx';
import { Step } from '../source/Step.tsx';

const SOURCES = array(source);
const INVITATIONS = array(invitation);

type ConnectPageProps = { readonly kind: string; readonly sourceId: string };

/** The address keeps the invited source, so a reload continues to wait for it. */
export function ConnectPage({ kind: name, sourceId }: ConnectPageProps) {
  const sources = useResource(API.sources, SOURCES);
  const kind = SETUPS.find((item) => item === name);

  if (!kind) return <Choices only={name} />;

  return <Answer state={sources}>{(all) => <Steps key={kind} kind={kind} sourceId={sourceId} sources={all} onAsk={sources.reload} />}</Answer>;
}

type StepsProps = { readonly kind: Setup; readonly sourceId: string; readonly sources: readonly Source[]; onAsk(): void };

function Steps({ kind, sourceId, sources, onAsk }: StepsProps) {
  const office = useOffice();
  const known = sources.find((item) => item.id === sourceId);
  const connected = known != null && known.lastObservedAt !== null;
  const waiting = sourceId !== '' && !connected;
  const invitations = useResource(waiting ? API.invitations : null, INVITATIONS);
  const expired = waiting && !known && invitations.data !== null && !invitations.data.some((item) => item.sourceId === sourceId);
  const running = waiting && !expired;
  const counts = known?.state === 'COUNTS';
  const forPeople = isPeopleSetup(kind);
  const forDevices = isDeviceSetup(kind);
  const serverKeyId = invitations.data?.find((item) => item.sourceId === sourceId)?.serverKeyId ?? '';

  usePolling(running, () => {
    onAsk();
    invitations.reload();
  });

  return (
    <div class="connect">
      <PageTop title={text.connect.title(text.connect.names[kind])} crumbs={[...(office ? [forPeople ? ([text.people.title, pathOf('people')] as const) : ([text.assets.title, pathOf('assets')] as const)] : []), [text.assets.sources, pathOf('sources')]]} here={text.connect.names[kind]} lead={text.connect.text} />
      <ol class="steps">
        <Step number={1} state={sourceId === '' || expired ? 'now' : 'done'} title={text.connect.save}>
          <Invite kind={kind} sourceId={sourceId} taken={sources.map(({ id }) => id)} expired={expired} />
        </Step>
        <Step number={2} state={connected ? 'done' : running ? 'now' : 'later'} title={text.connect.run}>
          <RunStep kind={kind} waiting={running} serverKeyId={serverKeyId} />
        </Step>
        <Step number={3} state={counts ? 'done' : connected ? 'now' : 'later'} title={text.connect.count}>
          {connected && known.state === 'WAITING' && <Admission source={known} />}
          {connected && known.waiting && <WaitingBox waiting={known.waiting} locked />}
        </Step>
        {office && counts && forPeople && <FoundPeople />}
        {office && counts && forDevices && <FoundComputers />}
        {office && counts && !forPeople && !forDevices && <FoundAssets sourceId={sourceId} growing={kind === 'aws' && Date.now() - Date.parse(known.registeredAt) < AWS_LIST_COMPLETE_MS} />}
        {office && !counts && (
          <Step number={4} state="later" title={forDevices ? text.connect.lookDevices : forPeople ? text.connect.lookPeople : text.connect.look}>
            {null}
          </Step>
        )}
      </ol>
    </div>
  );
}

type InviteProps = { readonly kind: Setup; readonly sourceId: string; readonly taken: readonly string[]; readonly expired: boolean };

/** The code goes only into the file of the person. The page neither shows nor keeps it. */
function Invite({ kind, sourceId, taken, expired }: InviteProps) {
  const action = useAction();
  const [name, setName] = useState(sourceId || freeName(EXAMPLE_SOURCE_IDS[kind], taken));
  const problem = SOURCE_ID_PATTERN.test(name) ? (taken.includes(name) ? text.problem.idTaken : undefined) : text.connect.sourceNameHint;
  const save = () =>
    action.run(async () => {
      const { code } = await recordAtOnce('POST', API.invitations, createdInvitation, { sourceId: name, kind: kindOf(kind) });

      saveFile(new Blob([code], { type: 'text/plain' }), INVITATION_FILE);
      router().replace(pathOf('connect', { id: kind, tab: name }));
    });

  if (sourceId !== '' && !expired)
    return (
      <p>
        <code>{INVITATION_FILE}</code> <span class="dim">{sourceId}</span>
      </p>
    );

  return (
    <>
      <TextField label={text.connect.sourceName} value={name} problem={problem} onChange={setName} />
      {expired && <p class="problem">{MODULE_SETUPS.includes(kind) ? text.connect.expiredModule : text.connect.expired}</p>}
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
