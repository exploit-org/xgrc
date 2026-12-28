import type { Area, AreaCounts, AreaId, AreaSuggestion, Start, StartArea } from '../../../src/model/api.gen.ts';
import { AREAS, BLANKS, CONTROLS, POLICY_TEMPLATES, TASK_TEMPLATES } from './catalog.ts';
import { isReader, type ExamplePerson } from './people.ts';
import { blankNamesIn } from './PolicyBook.ts';
import type { States } from './states.ts';

const NEEDED_ROLES = { security: { role: 'LEAD', group: 'xgrc-leads' }, decisions: { role: 'APPROVER', group: 'xgrc-approvers' } } as const;
const NOT_SEEN: readonly string[] = ['NO_SOURCE', 'SOURCE_SILENT'];
const WORST_FIRST = ['BROKEN', 'STALE', 'UNKNOWN', 'PROVEN', 'NOTHING_TO_CHECK', 'NOT_APPLICABLE'];
const PLACES = { AWS: 'AWS', AWS_IDENTITY_CENTER: 'AWS', GITHUB: 'GitHub', GOOGLE: 'Google', GITLAB: 'GitLab', KEYCLOAK: 'Keycloak', ENTRA: 'Microsoft', GOOGLE_CLOUD: 'Google Cloud', ORACLE_CLOUD: 'Oracle Cloud' } as const;
/** Whoever runs these runs the technology. */
const TECHNICAL: readonly string[] = ['AWS', 'GitHub', 'GitLab', 'Google Cloud', 'Oracle Cloud'];

/** The five areas, and what a new company starts with. */
export class AreaViews {
  private readonly states: States;

  constructor(states: States) {
    this.states = states;
  }

  private get company() {
    return this.states.company;
  }

  list(viewer: ExamplePerson): readonly Area[] {
    return AREAS.map(({ id }) => this.area(id, viewer));
  }

  /** All five for a person with a role, otherwise their own. */
  visible(viewer: ExamplePerson): readonly Area[] {
    return isReader(viewer) ? this.list(viewer) : this.company.areas.of(viewer.id).map((id) => this.area(id, viewer));
  }

  area(id: AreaId, viewer: ExamplePerson): Area {
    const { name, summary } = AREAS.find((item) => item.id === id)!;
    const { revision, owner, since, seenAt, refusal } = this.company.areas.get(id);
    const mine = owner !== null && owner.personId === viewer.id;
    const sees = mine || isReader(viewer);
    const controls = this.controlsOf(id).map((control) => this.states.summary(control.id));

    return {
      id,
      name,
      summary,
      revision,
      owner,
      since,
      seen: seenAt !== null,
      // Why somebody does not want an area is for the lead and the person who said it.
      refusal: viewer.roles.includes('LEAD') || refusal?.name === viewer.name ? refusal : null,
      missingRole: this.missingRole(id),
      mine,
      mayChange: mine || viewer.roles.includes('LEAD'),
      counts: sees ? countsOf(controls) : null,
      openFindings: sees ? this.states.findings().filter(({ areaId, state }) => areaId === id && state !== 'EXCEPTION').length : null,
      controls: sees ? controls.toSorted((a, b) => WORST_FIRST.indexOf(a.status) - WORST_FIRST.indexOf(b.status)).map(({ id: controlId, title, status, unknown }) => ({ controlId, title, status, unknown })) : null
    };
  }

  start(viewer: ExamplePerson, needed: boolean): Start {
    const missing = this.missingPolicies();
    const open = missing.flatMap(({ text }) => blankNamesIn(text)).filter((name) => BLANKS.find((blank) => blank.name === name)?.fill === undefined);

    return {
      needed,
      areas: AREAS.map(({ id, name, summary }): StartArea => ({ id, name, summary, revision: this.company.areas.get(id).revision, owner: this.company.areas.ownerOf(id), controls: this.controlsOf(id).map((control) => ({ id: control.id, name: control.title })), suggestions: this.suggestionsFor(id, viewer) })),
      tasks: this.missingTasks().length,
      policies: missing.length,
      blanks: new Set(open).size
    };
  }

  missingTasks() {
    return TASK_TEMPLATES.filter(({ topic }) => !this.company.tasks.has(topic));
  }

  missingPolicies() {
    return POLICY_TEMPLATES.filter(({ id, text }) => !this.company.policies.all().some((policy) => policy.id === id || (policy.versions[0] ?? policy.draft)?.text.topics.some((topic) => text.topics.includes(topic))));
  }

  private controlsOf(id: AreaId) {
    return CONTROLS.filter(({ owner }) => owner === id);
  }

  private missingRole(id: AreaId): Area['missingRole'] {
    const needed = NEEDED_ROLES[id as keyof typeof NEEDED_ROLES];
    const personId = this.company.areas.ownerOf(id)?.personId;

    return needed && personId && !this.company.people.get(personId)?.roles.includes(needed.role) ? needed : null;
  }

  private suggestionsFor(id: AreaId, viewer: ExamplePerson): readonly AreaSuggestion[] {
    const active = [...this.company.people.values()].filter((person) => person.active);
    const approver = active.find(({ id: personId, roles }) => roles.includes('APPROVER') && !roles.includes('ADMINISTRATOR') && personId !== viewer.id);

    if (id === 'security') return [{ personId: viewer.id, name: viewer.name, reason: 'YOU', places: [] }];
    if (id === 'decisions') return approver ? [{ personId: approver.id, name: approver.name, reason: 'APPROVER', places: [] }] : [];
    if (id !== 'technology') return [];

    return active
      .map(({ id: personId, name }) => ({ personId, name, reason: 'ADMINISTRATOR' as const, places: this.placesOf(personId) }))
      .filter(({ places }) => places.length > 0)
      .toSorted((a, b) => b.places.length - a.places.length)
      .slice(0, 2);
  }

  private placesOf(personId: string): readonly string[] {
    const own = this.company.book.accountsOf(personId).filter(({ administrator, state = 'ACTIVE' }) => administrator === 'YES' && state === 'ACTIVE');

    return [...new Set(own.map(({ provider }) => PLACES[provider]))].filter((place) => TECHNICAL.includes(place));
  }
}

function countsOf(controls: readonly ReturnType<States['summary']>[]): AreaCounts {
  const count = (...statuses: readonly string[]) => controls.filter(({ status }) => statuses.includes(status)).length;
  const unseen = controls.filter(({ unknown }) => unknown !== null && NOT_SEEN.includes(unknown.reason)).length;

  return { working: count('PROVEN'), broken: count('BROKEN'), planned: count('UNKNOWN', 'STALE') - unseen, unseen, nothing: count('NOTHING_TO_CHECK', 'NOT_APPLICABLE') };
}
