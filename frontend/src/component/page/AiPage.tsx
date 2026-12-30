import { useState } from 'preact/hooks';
import { AI_GUIDE, AI_PROGRAMS, setupOf, type AiProgram } from '../../constant/ai.ts';
import { API } from '../../constant/api.ts';
import { aiEntrance, type AiEntrance } from '../../model/api.gen.ts';
import { recordAtOnce } from '../../service/application.ts';
import { text } from '../../text/text.ts';
import { useResource } from '../../util/useResource.ts';
import { Answer } from '../common/Answer.tsx';
import { CopyButton } from '../common/CopyButton.tsx';
import { Moment } from '../common/Day.tsx';
import { Fact, Facts } from '../common/Facts.tsx';
import { PageTop, Section } from '../common/PageTop.tsx';
import { AreaField, Options, SelectField } from '../form/Fields.tsx';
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
            {entrance.open ? <Setup clientIds={entrance.clientIds} /> : <Closed mayChange={entrance.mayChange} />}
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

function Setup({ clientIds }: { readonly clientIds: readonly string[] }) {
  const words = text.ai;
  const [program, setProgram] = useState<AiProgram>('claude');
  const [picked, setPicked] = useState(clientIds[0]!);
  const clientId = clientIds.includes(picked) ? picked : clientIds[0]!;
  const address = `${window.location.origin}/mcp`;
  const setup = setupOf(program, address, clientId);

  return (
    <div class="form ai-setup">
      <Options<AiProgram> label={words.program} value={program} options={AI_PROGRAMS.map((name) => [name, words.programs[name]] as const)} onChange={setProgram} />
      {clientIds.length > 1 && <SelectField label={words.client} value={clientId} options={clientIds.map((id) => [id, id] as const)} onChange={setPicked} />}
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
        <>
          <p class="hint">{words.where[program]}</p>
          <div class="command">
            <code>{setup}</code>
            <CopyButton value={setup} />
          </div>
        </>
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
        check={(value) => (!open && clientsIn(value).length === 0 ? words.needClient : undefined)}
        onSave={(value) => recordAtOnce('PUT', API.aiEntrance, aiEntrance, { revision, open: !open, clientIds: open ? clientIds : clientsIn(value) })}
      >
        {(value, set, problem) => (open ? <ClientList clientIds={clientIds} /> : <AreaField label={words.clients} hint={words.clientsHint} value={value} problem={problem} onChange={set} />)}
      </InlineForm>
      <p class="hint">
        {words.guide}: <code>{AI_GUIDE}</code>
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
