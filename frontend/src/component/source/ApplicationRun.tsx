import { useState } from 'preact/hooks';
import { APPLICATION_SIGN_INS, applicationCommands, applicationDirectory, applicationSettings, type ApplicationSignIn } from '../../constant/collector.ts';
import { APPLICATION_GUIDE } from '../../constant/guides.ts';
import { text } from '../../text/text.ts';
import { Options } from '../form/Fields.tsx';
import { RunStep } from './RunStep.tsx';

/** The program is the same for each application. Only the way to sign in changes its settings. */
export function ApplicationRun({ sourceId, waiting, serverKeyId }: { readonly sourceId: string; readonly waiting: boolean; readonly serverKeyId: string }) {
  const words = text.connect.application;
  const [signIn, setSignIn] = useState<ApplicationSignIn>('account');
  const run = {
    before: words.before[signIn](applicationDirectory(sourceId)),
    settings: applicationSettings(sourceId, signIn),
    commands: applicationCommands(sourceId, window.location.origin),
    after: words.repeat,
    guide: APPLICATION_GUIDE
  };

  return (
    <RunStep run={run} waiting={waiting} serverKeyId={serverKeyId}>
      <div class="form step-part">
        <Options<ApplicationSignIn> label={words.signIn} value={signIn} options={APPLICATION_SIGN_INS.map((way) => [way, words.ways[way]] as const)} onChange={setSignIn} />
      </div>
    </RunStep>
  );
}
