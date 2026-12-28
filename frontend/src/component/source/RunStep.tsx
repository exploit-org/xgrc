import { ENROLL_COMMANDS, guidePath, isDeviceSetup, isPeopleSetup, SETTINGS_FILES, type Setup } from '../../constant/collector.ts';
import { text } from '../../text/text.ts';
import { saveFile } from '../../util/download.ts';
import { Waiting } from '../common/Answer.tsx';
import { CopyButton } from '../common/CopyButton.tsx';

type RunStepProps = { readonly kind: Setup; readonly waiting: boolean; readonly serverKeyId: string };

export function RunStep({ kind, waiting, serverKeyId }: RunStepProps) {
  const command = ENROLL_COMMANDS[kind](window.location.origin).join('\n');
  const before = text.connect.before[kind];

  return (
    <>
      {before && (
        <ol class="step-list step-part">
          {before.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      )}
      <Settings kind={kind} />
      <div class="command">
        <code>{command}</code>
        <CopyButton value={command} />
      </div>
      <p class="hint">
        {text.connect.guide}: <code>{guidePath(kind)}</code>
        {(isPeopleSetup(kind) || isDeviceSetup(kind)) && `, ${text.connect.kinds[kind]}`}
      </p>
      {serverKeyId && (
        <p class="hint">
          {text.connect.serverKey}: <code>{serverKeyId}</code>
        </p>
      )}
      {waiting && <Waiting>{text.connect.waiting}</Waiting>}
    </>
  );
}

/** Some values only the person knows, so the file has clear blanks for them. */
function Settings({ kind }: { readonly kind: Setup }) {
  const words = text.connect;
  const file = SETTINGS_FILES[kind];

  if (!file) return null;

  const save = () => saveFile(new Blob([file.content(window.location.origin)], { type: 'text/plain' }), file.name);

  return (
    <div class="step-part">
      <button type="button" class="button" onClick={save}>
        {words.settings(file.name)}
      </button>
      <p class="hint">{words.settingsHint(file.place)}</p>
    </div>
  );
}
