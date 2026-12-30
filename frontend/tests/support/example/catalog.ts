import { readdirSync, readFileSync } from 'node:fs';
import { parse } from 'yaml';
import type { AreaId, DataClass, Instruction, Method, PolicyTemplate, PolicyTopic, RiskProtection, Severity, TaskTemplate } from '../../../src/model/api.gen.ts';

import type { StoredRetention, StoredRules } from './incidentRules.ts';

/** The real catalog of the project, so the example always shows the current controls and requirements. */
const DIRECTORY = new URL('../../../../catalog/src/main/resources/catalog/', import.meta.url);

export type Check = {
  readonly id: string;
  readonly title: string;
  readonly label: string;
  readonly action: string;
  readonly why: string;
  readonly severity: Severity;
  readonly fixes: readonly Instruction[];
  readonly care: string | null;
  readonly fact: string;
  readonly expression: string;
};
export type Control = {
  readonly id: string;
  readonly area: string;
  readonly owner: AreaId;
  readonly title: string;
  readonly objective: string;
  readonly nist?: readonly string[];
  readonly checks: readonly Check[];
};
export type RequirementDefinition = {
  readonly id: string;
  readonly summary: string;
  readonly needs?: readonly string[];
  readonly helps?: readonly string[];
  readonly nist?: readonly string[];
};
export type Section = {
  readonly id: string;
  readonly title: string;
  readonly optional: boolean;
  readonly excludable: boolean;
  readonly requirements: readonly RequirementDefinition[];
};
export type Framework = {
  readonly id: string;
  readonly name: string;
  readonly version: string;
  readonly startsInUse: boolean;
  readonly applicabilityStatement: boolean;
  readonly sections: readonly Section[];
};
export type StoredClass = Omit<DataClass, 'kinds' | 'systems' | 'vendors'>;
export type StoredMethod = Omit<Method, 'risksToRateAgain' | 'waiting' | 'classes'> & { readonly classes: readonly StoredClass[] };
type DataTemplate = { readonly id: string; readonly name: string; readonly description: string; readonly dataClass: string; readonly personal: boolean; readonly owner: AreaId };
export type StoredRiskTemplate = {
  readonly id: string;
  readonly title: string;
  readonly description: string;
  readonly first: boolean;
  readonly protections: readonly RiskProtection[];
  readonly question: string;
  readonly blind: string;
};
export type ScopeQuestionDefinition = {
  readonly id: string;
  readonly text: string;
  readonly whenNo: readonly { readonly frameworkId: string; readonly requirements: readonly string[]; readonly reason: string }[];
};

function readFrom<T>(path: string, key: string): T {
  return parse(readFileSync(new URL(path, DIRECTORY), 'utf8'))[key] as T;
}

function readAll<T>(directory: string, key: string): readonly T[] {
  return readdirSync(new URL(`${directory}/`, DIRECTORY))
    .filter((name) => name.endsWith('.yaml'))
    .sort()
    .flatMap((name) => readFrom<readonly T[]>(`${directory}/${name}`, key));
}

export type AreaDefinition = { readonly id: AreaId; readonly name: string; readonly summary: string };
export type BlankDefinition = { readonly name: string; readonly fill?: 'company_name' | 'owner_name'; readonly area?: AreaId; readonly unit?: 'hours' | 'days'; readonly usual?: readonly string[] };

export const AREAS = readFrom<readonly AreaDefinition[]>('templates/areas.yaml', 'areas');
export const BLANKS = readFrom<readonly BlankDefinition[]>('templates/blanks.yaml', 'policyBlanks');
/** An application that XGRC knows only by its own file. */
export const APPLICATION = { kind: 'crm', name: 'Customer CRM' } as const;
const APPLICATION_FILE = '../../../../../collector-app/src/testFixtures/resources/applications/crm-controls.yaml';
export const CONTROLS = [...readAll<Control>('controls', 'controls'), ...readFrom<readonly Control[]>(APPLICATION_FILE, 'controls')];
/** Titles of the codes in the catalog, by code. */
export const NIST_TITLES: ReadonlyMap<string, string> = new Map(readFileSync(new URL('nist/sp800-53.txt', DIRECTORY), 'utf8').split('\n').filter((line) => line !== '' && !line.startsWith('#')).map((line) => [line.slice(0, line.indexOf(' ')), line.slice(line.indexOf(' ') + 1)]));
export const CHECKS = CONTROLS.flatMap((control) => control.checks.map((check) => ({ ...check, ...repairOf(check), controlId: control.id, areaId: control.owner })));
export const POLICY_TEMPLATES = readFrom<readonly PolicyTemplate[]>('templates/policies.yaml', 'policyTemplates').map(complete);
export const TASK_TEMPLATES = readFrom<readonly TaskTemplate[]>('templates/tasks.yaml', 'taskTemplates');
export const RISK_TEMPLATES = readFrom<readonly StoredRiskTemplate[]>('templates/risks.yaml', 'riskTemplates');
const { data, ...method } = readFrom<Omit<StoredMethod, 'revision' | 'decider'> & { readonly data: readonly DataTemplate[] }>('templates/method.yaml', 'method');

export const METHOD = method;
export const DATA_TEMPLATES = data;
export const SCOPE_QUESTIONS = readFrom<readonly ScopeQuestionDefinition[]>('templates/method.yaml', 'scopeQuestions');
export const POLICY_TOPICS = readFrom<readonly PolicyTopic[]>('templates/topics.yaml', 'policyTopics').map(({ topic, title, questions }) => ({
  topic,
  title,
  questions: questions.map(({ id, text }) => ({ id, text }))
}));
/** SOC 2 first, as most startups start with it. */
export const FRAMEWORKS = [...readAll<Framework>('frameworks', 'frameworks')].sort((a, b) => b.id.localeCompare(a.id));

/** What applies while the company has recorded nothing of its own. */
export const INCIDENT_RULES = readFrom<Omit<StoredRules, 'revision'>>('templates/incidents.yaml', 'incidentRules');
export const RETENTION = readFrom<Omit<StoredRetention, 'revision'>>('templates/retention.yaml', 'retention');

/** The catalog writes words in lower case, and the API in upper case. */
function repairOf({ severity, fixes, care }: Check): Pick<Check, 'severity' | 'fixes' | 'care'> {
  const upper = <T extends string>(word: string | null | undefined) => (word?.toUpperCase() ?? null) as T;

  return { severity: upper(severity), care: care ?? null, fixes: fixes.map(({ name, kind, language, text }) => ({ name, kind: upper<Instruction['kind']>(kind), language: upper<'SHELL' | 'TERRAFORM'>(language), text: text.trim() })) };
}

/** The server fills in what a source reported, and only when it is one plain word. The example knows only the item. */
export function fixesFor(checkId: string, item: string | null): readonly Instruction[] {
  const { fixes, placeholders = {} } = CHECKS.find(({ id }) => id === checkId)! as Check & { readonly placeholders?: Readonly<Record<string, string>> };
  const value = (place: string) => (place === 'item' && item !== null && /^[A-Za-z0-9][A-Za-z0-9._/:@+=-]*$/.test(item) ? item : `<${placeholders[place]}>`);

  return fixes.map((fix) => ({ ...fix, text: fix.text.replace(/\$\{([^{}]*)\}/g, (_, place: string) => value(place)) }));
}

export function isOfApplication(controlId: string): boolean {
  return controlId.startsWith(`${APPLICATION.kind}.`);
}

export function controlOf(id: string): Control {
  const control = CONTROLS.find((item) => item.id === id);

  if (!control) throw new Error(`The catalog has no control ${id}`);

  return control;
}

/** The API sends every field. The catalog leaves out what is empty. */
function complete({ first = false, text, ...template }: PolicyTemplate): PolicyTemplate {
  const { body } = text;

  if (body.format !== 'RULES') return { ...template, first, text };

  const sections = body.sections.map(({ title, why = null, statements }) => ({
    title,
    why,
    statements: statements.map(({ id, text: words, controls = [], howTo = null }) => ({ id, text: words, controls, howTo }))
  }));

  return { ...template, first, text: { ...text, body: { ...body, sections } } };
}

export function protectionsOf(template: string | null): readonly RiskProtection[] {
  return RISK_TEMPLATES.find(({ id }) => id === template)?.protections ?? [];
}
