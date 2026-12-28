import { useState } from 'preact/hooks';
import { API } from '../../constant/api.ts';
import { namedLink, type DutyRule, type IncidentRules, type IncidentRulesChange } from '../../model/api.gen.ts';
import { changeRules } from '../../service/incidents.ts';
import { text } from '../../text/text.ts';
import { startOf, toDeadline } from '../../util/duty.ts';
import { array } from '../../util/schema.ts';
import { useResource } from '../../util/useResource.ts';
import { Box } from '../common/PageTop.tsx';
import { Mark } from '../common/Square.tsx';
import { InlineForm } from '../form/InlineForm.tsx';
import { DutyRuleForm, type DutyDraft } from './DutyRuleForm.tsx';

const SYSTEMS = array(namedLink);
const NEW = 'new';
const EMPTY: DutyDraft = { id: null, name: '', whom: '', note: null, minutes: null, startsAt: 'AWARE', when: { personalData: false, systems: [], minSeverity: null }, inUse: true };

type DutyRulesProps = { readonly rules: IncidentRules; readonly mayChange: boolean };
type Open = { readonly id: string; readonly form: 'edit' | 'switch' };

/** Laws and contracts that say who is told and when. The ones that are switched off are common ones to choose from. */
export function DutyRules({ rules, mayChange }: DutyRulesProps) {
  const words = text.rules;
  const systems = useResource(API.incidentSystems, SYSTEMS).data ?? [];
  const [open, setOpen] = useState<Open | null>(null);
  const close = () => setOpen(null);
  const duties: IncidentRulesChange['duties'] = rules.duties.map(({ incidents: _used, ...duty }) => duty);
  const replace = (duty: DutyDraft) => duties.map((item) => (item.id === duty.id ? duty : item));
  const save = (next: IncidentRulesChange['duties'], reason: string | null) => changeRules(rules, { duties: next, reason });

  return (
    <>
      <ul class="lines duty-rules" aria-label={words.duties}>
        {rules.duties.toSorted((a, b) => Number(b.inUse) - Number(a.inUse)).map(({ incidents, ...duty }) => (
          <li key={duty.id}>
            <div class="line" data-faded={!duty.inUse || undefined}>
              <span class="line-start">
                <Mark color={duty.inUse ? 'ok' : 'empty'} />
              </span>
              <span class="line-title">
                {duty.name}
                {duty.note && <span class="dim">{duty.note}</span>}
              </span>
              <span class="line-detail">{describe(duty, rules, systems)}</span>
              <span class="line-end">
                {!mayChange && !duty.inUse && words.off}
                {mayChange && (
                  <>
                    <button type="button" class="link quiet" aria-expanded={open?.id === duty.id && open.form === 'switch'} onClick={() => setOpen({ id: duty.id, form: 'switch' })}>
                      {duty.inUse ? words.turnOff : words.turnOn}
                      <span class="visually-hidden"> {duty.name}</span>
                    </button>
                    <button type="button" class="link quiet" aria-expanded={open?.id === duty.id && open.form === 'edit'} onClick={() => setOpen({ id: duty.id, form: 'edit' })}>
                      {text.common.change}
                      <span class="visually-hidden"> {duty.name}</span>
                    </button>
                  </>
                )}
              </span>
            </div>
            {open?.id === duty.id && (
              <Box>
                {open.form === 'edit' ? (
                  <DutyRuleForm duty={duty} levels={rules.severities} systems={systems} onSave={(next, reason) => save(replace(next), reason)} onRemove={incidents === 0 ? (reason) => save(duties.filter(({ id }) => id !== duty.id), reason) : null} onClose={close} />
                ) : (
                  <InlineForm initial={null} action={duty.inUse ? words.turnOff : words.turnOn} needsReason={() => duty.inUse} onSave={(_none, reason) => save(replace({ ...duty, inUse: !duty.inUse }), reason)} onClose={close}>
                    {() => null}
                  </InlineForm>
                )}
              </Box>
            )}
          </li>
        ))}
      </ul>
      {open?.id === NEW && (
        <Box>
          <DutyRuleForm duty={EMPTY} levels={rules.severities} systems={systems} onSave={(next, reason) => save([...duties, next], reason)} onRemove={null} onClose={close} />
        </Box>
      )}
      {mayChange && open?.id !== NEW && (
        <button type="button" class="button after-lines" onClick={() => setOpen({ id: NEW, form: 'edit' })}>
          {words.addDuty}
        </button>
      )}
    </>
  );
}

/** The rule as one short line: how long, from when, and for what. */
function describe({ minutes, startsAt, when }: Omit<DutyRule, 'incidents'>, { severities }: IncidentRules, systems: readonly { readonly id: string; readonly name: string }[]): string {
  const words = text.rules;
  const { unit, amount } = toDeadline(minutes);
  const time = unit === 'soon' ? words.asSoon : `${words.within} ${amount} ${words[unit].toLowerCase()}`;
  const level = severities.find(({ id }) => id === when.minSeverity);
  const cases = [when.personalData && words.cases.personal, level && words.fromLevel(level.name), when.systems.length > 0 && systems.filter(({ id }) => when.systems.includes(id)).map(({ name }) => name).join(', ')].filter(Boolean);

  return [`${time} ${words.startsShort[startOf(startsAt, when.personalData)]}`, ...(cases.length > 0 ? cases : [words.cases.all])].join(', ');
}
