import type { ComponentChildren } from 'preact';
import { API } from '../../constant/api.ts';
import { incidentRules, namedLink, type IncidentDetail } from '../../model/api.gen.ts';
import { changeIncident, useEditing } from '../../service/incidents.ts';
import { useOffice } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { formatLocal } from '../../util/moment.ts';
import { array } from '../../util/schema.ts';
import { useAction } from '../../util/useAction.ts';
import { useResource } from '../../util/useResource.ts';
import { OwnerName } from '../common/Avatar.tsx';
import { Written } from '../common/Content.tsx';
import { Fact, Facts } from '../common/Facts.tsx';
import { NameLinks } from '../common/NameLinks.tsx';
import { DataChecks } from '../data/DataChecks.tsx';
import { DataTags } from '../data/DataTags.tsx';
import { AreaField, Options, TextField } from '../form/Fields.tsx';
import { FormFailure } from '../form/Form.tsx';
import { InlineForm } from '../form/InlineForm.tsx';
import { ManyOf } from '../form/ManyOf.tsx';
import { OwnerForm } from '../form/OwnerForm.tsx';
import { PersonalDataForm } from './PersonalDataForm.tsx';

const SYSTEMS = array(namedLink);

type FormProps = { readonly incident: IncidentDetail; onClose(): void };
type PartProps = { readonly part: string; readonly name: string; readonly mayChange: boolean; readonly form: (close: () => void) => ComponentChildren; readonly children: ComponentChildren };

/** One value of the incident. A link to something missing can open its form from somewhere else. */
export function Part({ part, name, mayChange, form, children }: PartProps) {
  const { part: open, edit } = useEditing();

  return (
    <Fact name={name} edit={mayChange && form} opened={{ open: open === part, set: (next) => edit(next ? part : null) }}>
      {children}
    </Fact>
  );
}

export function IncidentFacts({ incident, mayChange }: { readonly incident: IncidentDetail; readonly mayChange: boolean }) {
  const words = text.incident;
  const { summary, description, data, personalData, awareAt } = incident;
  const { severity, lead, systems } = summary;
  const none = <span class="dim">{text.common.notSaid}</span>;

  return (
    <Facts>
      <Part part="description" name={words.description} mayChange={mayChange} form={(close) => <DescriptionForm incident={incident} onClose={close} />}>
        {description ? <Written content={description} /> : none}
      </Part>
      <Part part="severity" name={text.incidents.level} mayChange={mayChange} form={(close) => <LevelForm incident={incident} onClose={close} />}>
        {severity?.name ?? none}
      </Part>
      <Part part="lead" name={text.incidents.lead} mayChange={mayChange} form={(close) => <OwnerForm owner={lead} label={words.assess.lead} needed onSave={(next) => changeIncident(incident, { lead: next })} onClose={close} />}>
        <OwnerName owner={lead} />
      </Part>
      <Part part="systems" name={text.incidents.systems} mayChange={mayChange} form={(close) => <SystemsForm incident={incident} onClose={close} />}>
        {systems.length > 0 ? <NameLinks page="systems" items={systems} most={6} /> : none}
      </Part>
      <Part part="data" name={words.data} mayChange={mayChange} form={(close) => <DataForm incident={incident} onClose={close} />}>
        <DataTags data={data} />
        {mayChange && <Suggested incident={incident} />}
      </Part>
      <Part part="personalData" name={words.personal.label} mayChange={mayChange} form={(close) => <PersonalDataForm incident={incident} onClose={close} />}>
        {words.personal[personalData]}
        {personalData === 'YES' && awareAt && <span class="dim">{`. ${words.personal.aware} ${formatLocal(awareAt)}`}</span>}
      </Part>
    </Facts>
  );
}

function DescriptionForm({ incident, onClose }: FormProps) {
  const words = text.incident;
  const title = incident.summary.title.text ?? '';

  return (
    <InlineForm
      initial={{ title, description: incident.description?.text ?? '' }}
      check={(value) => (value.title.trim() === '' && title !== '' ? text.problem.required : undefined)}
      onSave={(value) => changeIncident(incident, { title: value.title.trim() || null, description: value.description.trim() || null })}
      onClose={onClose}
    >
      {(value, set, problem) => (
        <>
          <TextField label={words.contents.title} value={value.title} problem={problem} onChange={(next) => set({ ...value, title: next })} />
          <AreaField label={words.description} placeholder={text.incidentReport.detailsHint} value={value.description} onChange={(description) => set({ ...value, description })} />
        </>
      )}
    </InlineForm>
  );
}

function LevelForm({ incident, onClose }: FormProps) {
  const office = useOffice();
  const levels = useResource(office ? API.incidentRules : null, incidentRules).data?.severities ?? [];
  const own = incident.summary.severity;
  const known = levels.length > 0 ? levels : own ? [{ ...own, description: '' }] : [];

  return (
    <InlineForm<string | null> initial={own?.id ?? null} check={(severity) => (severity === null ? text.problem.choose : undefined)} onSave={(severity, reason) => changeIncident(incident, { severity, reason })} onClose={onClose}>
      {(value, set, problem) => (
        <>
          <Options label={text.incidents.level} value={value} problem={problem} options={known.map(({ id, name }) => [id, name])} onChange={(next) => set(next)} />
          <p class="hint">{known.find(({ id }) => id === value)?.description}</p>
        </>
      )}
    </InlineForm>
  );
}

function SystemsForm({ incident, onClose }: FormProps) {
  const systems = useResource(API.incidentSystems, SYSTEMS).data ?? [];

  return (
    <InlineForm initial={incident.summary.systems.map(({ id }) => id) as readonly string[]} onSave={(next, reason) => changeIncident(incident, { systems: next, reason })} onClose={onClose}>
      {(value, set) => <ManyOf label={text.incidents.systems} items={systems} value={value} onChange={set} />}
    </InlineForm>
  );
}

function DataForm({ incident, onClose }: FormProps) {
  return (
    <InlineForm initial={incident.data.map(({ id }) => id) as readonly string[]} onSave={(data, reason) => changeIncident(incident, { data, reason })} onClose={onClose}>
      {(value, set) => <DataChecks label={text.incident.data} value={value} onChange={set} />}
    </InlineForm>
  );
}

/** Data of the affected systems that nobody has named here yet. */
function Suggested({ incident }: { readonly incident: IncidentDetail }) {
  const action = useAction();
  const { suggestedData, data } = incident;

  if (suggestedData.length === 0) return null;

  const add = () => action.run(async () => void (await changeIncident(incident, { data: [...data, ...suggestedData].map(({ id }) => id) })));

  return (
    <div class="suggested">
      <span class="dim">{text.incident.suggested(suggestedData.map(({ name }) => name).join(', '))}</span>{' '}
      <button type="button" class="link quiet" disabled={action.busy} onClick={() => void add()}>
        {text.common.add}
      </button>
      <FormFailure failure={action.failure} />
    </div>
  );
}
