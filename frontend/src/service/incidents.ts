import { createContext } from 'preact';
import { useContext } from 'preact/hooks';
import { API } from '../constant/api.ts';
import { incidentDetail, incidentRules, retention as retentionSchema, type IncidentChange, type IncidentDetail, type IncidentRules, type IncidentRulesChange, type Retention, type RetentionChange } from '../model/api.gen.ts';
import { itemPath } from '../util/path.ts';
import { amend } from './amend.ts';
import { record } from './application.ts';

/** The server compares texts by their content, so an unchanged one stays the same text. */
function toIncidentChange({ revision, erasedTexts, summary, description, data, personalData, times, awareAt, cause, causeUnknown, lessons, noCorrections }: IncidentDetail): IncidentChange {
  const { title, severity, lead, systems } = summary;

  return {
    revision,
    erasedTexts,
    title: title.text,
    description: description?.text ?? null,
    severity: severity?.id ?? null,
    lead: lead && { personId: lead.personId, name: lead.name },
    systems: systems.map(({ id }) => id),
    data: data.map(({ id }) => id),
    personalData,
    times,
    awareAt,
    cause: cause?.text ?? null,
    causeUnknown,
    lessons: lessons?.text ?? null,
    noCorrections: noCorrections?.text ?? null,
    reason: null
  };
}

export function changeIncident(incident: IncidentDetail, change: Partial<IncidentChange>): Promise<IncidentDetail | null> {
  return amend({ path: pathOfIncident(incident), schema: incidentDetail, current: toIncidentChange(incident), change, toChange: toIncidentChange });
}

/** Everything that happens to an incident apart from its values, such as a note or its end. */
export function actOn(incident: IncidentDetail, action: string, body: object): Promise<IncidentDetail | null> {
  return record('POST', `${pathOfIncident(incident)}/${action}`, incidentDetail, body);
}

function pathOfIncident({ summary }: IncidentDetail): string {
  return itemPath(API.incidents, summary.id);
}

function toRulesChange({ revision, severities, duties }: IncidentRules): IncidentRulesChange {
  return {
    revision,
    severities: severities.map(({ incidents: _used, ...level }) => level),
    duties: duties.map(({ incidents: _used, ...duty }) => duty),
    reason: null
  };
}

export function changeRules(rules: IncidentRules, change: Partial<IncidentRulesChange>): Promise<IncidentRules | null> {
  return amend({ path: API.incidentRules, schema: incidentRules, current: toRulesChange(rules), change, toChange: toRulesChange });
}

function toRetentionChange({ revision, files, incidents, leavers }: Retention): RetentionChange {
  return { revision, files, incidents, leavers, reason: null };
}

export function changeRetention(retention: Retention, change: Partial<RetentionChange>): Promise<Retention | null> {
  return amend({ path: API.retention, schema: retentionSchema, current: toRetentionChange(retention), change, toChange: toRetentionChange });
}

/** Which value of the page is being changed. A link to something that is missing opens its form. */
export type Editing = { readonly part: string | null; edit(part: string | null): void };

export const EditingContext = createContext<Editing>({ part: null, edit: () => {} });

export function useEditing(): Editing {
  return useContext(EditingContext);
}
