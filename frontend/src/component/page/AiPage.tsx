import { useState } from 'preact/hooks';
import { AI_PROGRAMS, setupOf, type AiProgram } from '../../constant/ai.ts';
import { API } from '../../constant/api.ts';
import { AI_GUIDE } from '../../constant/guides.ts';
import { aiEntrance, type AiEntrance } from '../../model/api.gen.ts';
import { recordAtOnce } from '../../service/application.ts';
import { text } from '../../text/text.ts';
import { pathOfGuide } from '../../util/guide.ts';
import { useResource } from '../../util/useResource.ts';
import { Answer } from '../common/Answer.tsx';
import { CopyButton } from '../common/CopyButton.tsx';
import { Moment } from '../common/Day.tsx';
import { Fact, Facts } from '../common/Facts.tsx';
import { Link } from '../common/Link.tsx';
import { PageTop, Section } from '../common/PageTop.tsx';
import { AreaField, Options } from '../form/Fields.tsx';
import { InlineForm } from '../form/InlineForm.tsx';

/** How a person works with XGRC in a chat, and for the administrator the switch that allows it. */
export function AiPage() {
  const words = text.ai;

  return (
    <>
      <PageTop title={words.title} lead={words.lead} />
      <Answer state={useResource(API.aiEntrance, aiEntrance)}>
        {(entrance) => (
          <>
            {entrance.open ? <Setup clientId={entrance.clientIds[0]!} /> : <Closed mayChange={entrance.mayChange} />}
            {entrance.mayChange && <Setting key={entrance.revision} entrance={entrance} />}
            <Section title={words.limits}>
              <p>{words.rights}</p>
              <p>{words.data}</p>
            </Section>
          </>
        )}
      </Answer>
    </>
  );
}

function Closed({ mayChange }: { readonly mayChange: boolean }) {
  const words = text.ai;

  return (
    <p class="empty">
      {words.closedText} {!mayChange && words.askAdministrator}
    </p>
  );
}

/** The first client is the one for programs on a computer. The others belong to programs that keep a secret. */
function Setup({ clientId }: { readonly clientId: string }) {
  const words = text.ai;
  const [program, setProgram] = useState<AiProgram>('claude');
  const address = `${window.location.origin}/mcp`;
  const setup = setupOf(program, address, clientId);

  return (
    <div class="form ai-setup">
      <Options<AiProgram> label={words.program} value={program} options={AI_PROGRAMS.map((name) => [name, words.programs[name]] as const)} onChange={setProgram} />
      <p class="hint">{words.where[program]}</p>
      {setup === null ? (
        <Facts>
          <Fact name={words.address}>
            <code>{address}</code>
          </Fact>
          <Fact name={words.client}>
            <code>{clientId}</code>
          </Fact>
        </Facts>
      ) : (
        <div class="command">
          <code>{setup}</code>
          <CopyButton value={setup} />
        </div>
      )}
      <p>
        {words.signIn} {words.tryIt}
      </p>
    </div>
  );
}

function clientsIn(value: string): readonly string[] {
  return [...new Set(value.split(/\s+/).filter(Boolean))];
}

function Setting({ entrance: { open, clientIds, revision, changedBy, changedAt } }: { readonly entrance: AiEntrance }) {
  const words = text.ai;

  return (
    <Section title={words.setting}>
      <p>
        {open ? words.on : words.closed}
        {changedBy && changedAt && (
          <span class="dim">
            , {words.by(changedBy)}, <Moment value={changedAt} />
          </span>
        )}
      </p>
      <InlineForm
        initial={clientIds.join('\n')}
        action={open ? words.turnOff : words.turnOn}
        quiet={open}
        check={(value) => (!open && clientsIn(value).length === 0 ? words.needClient : undefined)}
        onSave={(value) => recordAtOnce('PUT', API.aiEntrance, aiEntrance, { revision, open: !open, clientIds: open ? clientIds : clientsIn(value) })}
      >
        {(value, set, problem) => (open ? <ClientList clientIds={clientIds} /> : <AreaField label={words.clients} hint={words.clientsHint} value={value} problem={problem} onChange={set} />)}
      </InlineForm>
      <p class="hint">
        <Link to={pathOfGuide(AI_GUIDE)}>{text.connect.guide}</Link>
      </p>
    </Section>
  );
}

function ClientList({ clientIds }: { readonly clientIds: readonly string[] }) {
  return (
    <Facts>
      <Fact name={text.ai.clients}>
        <code>{clientIds.join(', ')}</code>
      </Fact>
    </Facts>
  );
}
