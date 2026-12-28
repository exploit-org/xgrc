import type { PersonDetail } from '../../model/api.gen.ts';
import { changePerson } from '../../service/people.ts';
import { useLead } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { laptopsOf } from '../../util/computer.ts';
import { ComputerLines } from '../asset/ComputerLines.tsx';
import { WaitingBox } from '../approval/WaitingBox.tsx';
import { Fact, Facts } from '../common/Facts.tsx';
import { Section } from '../common/PageTop.tsx';
import { TextField, YesNo } from '../form/Fields.tsx';
import { InlineForm } from '../form/InlineForm.tsx';
import { TaskLines } from '../task/TaskLines.tsx';
import { FindingLines } from '../work/FindingLines.tsx';
import { AccountList } from './AccountList.tsx';
import { PersonActions } from './PersonActions.tsx';
import { PersonAttention } from './PersonAttention.tsx';
import { ResponsibilityLines } from './ResponsibilityLines.tsx';

/** One person, next to the list and on their own page: what is wrong, where they can get in, and what is theirs. */
export function PersonView({ person }: { readonly person: PersonDetail }) {
  const words = text.people;
  const lead = useLead();
  const { summary, findings, tasks, waiting } = person;
  const laptops = laptopsOf(person.computers, person.readComputers);
  // What repeats has its own list with the next day.
  const owns = person.responsibilities.filter(({ kind }) => kind !== 'TASK');
  const busy = owns.length + tasks.length > 0;

  return (
    <>
      <WaitingBox waiting={waiting} locked />
      <PersonAttention person={person} busy={busy} />
      <Section title={words.accounts.title}>
        <AccountList person={summary} locked={waiting !== null} />
      </Section>
      {lead && !waiting && <PersonActions person={person} busy={busy} />}
      {laptops.length > 0 && (
        <Section title={text.assets.tabs.computers} count={laptops.length}>
          <ComputerLines laptops={laptops} label={text.assets.tabs.computers} own />
        </Section>
      )}
      {owns.length > 0 && (
        <Section title={words.owns} count={owns.length}>
          <ResponsibilityLines items={owns} label={words.owns} personId={summary.id} />
        </Section>
      )}
      {findings.length > 0 && (
        <Section title={words.fixes} count={findings.length}>
          <FindingLines findings={findings} label={words.fixes} own />
        </Section>
      )}
      {tasks.length > 0 && (
        <Section title={words.tasks} count={tasks.length}>
          <TaskLines tasks={tasks} label={words.tasks} own />
        </Section>
      )}
      {lead && summary.active && (
        <div class="section">
          <PersonFacts person={person} />
        </div>
      )}
    </>
  );
}

function PersonFacts({ person }: { readonly person: PersonDetail }) {
  const words = text.people;
  const { engineer, githubName } = person.summary;

  return (
    <Facts>
      <Fact
        name={words.engineer}
        edit={(close) => (
          <InlineForm initial={engineer} onSave={(next) => changePerson(person, { engineer: next })} onClose={close}>
            {(next, set) => (
              <>
                <YesNo label={words.engineer} value={next} onChange={set} />
                <p class="hint">{words.engineerHint}</p>
              </>
            )}
          </InlineForm>
        )}
      >
        {engineer ? text.common.yes : text.common.no}
      </Fact>
      <Fact
        name={words.github}
        edit={(close) => (
          <InlineForm initial={githubName ?? ''} onSave={(next) => changePerson(person, { githubName: next.trim() || null })} onClose={close}>
            {(next, set) => <TextField label={words.github} hint={words.githubHint} value={next} onChange={set} />}
          </InlineForm>
        )}
      >
        {githubName ?? <span class="dim">{words.noGithub}</span>}
      </Fact>
    </Facts>
  );
}
