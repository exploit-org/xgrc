import type { ComponentChildren } from 'preact';
import type { SettingsFile } from '../../constant/collector.ts';
import { text } from '../../text/text.ts';
import { saveFile } from '../../util/download.ts';
import { Waiting } from '../common/Answer.tsx';
import { CopyButton } from '../common/CopyButton.tsx';

/** How one collector gets to work. */
export type Run = {
  readonly before: readonly string[];
  readonly settings: SettingsFile | null;
  readonly commands: readonly string[];
  /** What to do after the commands, when they do not already do it. */
  readonly after?: string;
  readonly guide: string;
  /** The part of a guide that is about several products. */
  readonly guidePart?: string;
};

type RunStepProps = { readonly run: Run; readonly waiting: boolean; readonly serverKeyId: string; readonly children?: ComponentChildren };

/** @param children a choice that changes the rest */
export function RunStep({ run: { before, settings, commands, after, guide, guidePart }, waiting, serverKeyId, children }: RunStepProps) {
  const command = commands.join('\n');

  return (
    <>
      {children}
      {before.length > 0 && (
        <ol class="step-list step-part">
          {before.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      )}
      {settings && <Settings file={settings} />}
      <div class="command">
        <code>{command}</code>
        <CopyButton value={command} />
      </div>
      {after && <p class="hint">{after}</p>}
      <p class="hint">
        {text.connect.guide}: <code>{guide}</code>
        {guidePart && `, ${guidePart}`}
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
function Settings({ file }: { readonly file: SettingsFile }) {
  const words = text.connect;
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
