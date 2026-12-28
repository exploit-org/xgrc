import { EMPTY_PLACE_PATTERN } from '../constant/register.ts';
import type { PolicyDraftInput, PolicySection, PolicyStatement, PolicyText } from '../model/api.gen.ts';
import { sectionsOf, statementsOf } from './policy-text.ts';

/** Everything that an editor changes. The revision belongs to the way of saving. */
export type EditorValue = Omit<PolicyDraftInput, 'revision'>;
/** A sentence on the page, such as "rule/AC-3" or "section/2", and where the cursor goes in it. */
export type Focus = { readonly place: string; readonly start: number; readonly end: number };
export type EmptyPlace = Focus & { readonly name: string };

const MOST_LETTERS = 4;
const FEWEST_LETTERS = 2;
/** What stands for a missing name, so nobody approves it by mistake. */
const MISSING_NAME = '[[Name]]';
const MISSING_SECTION = '[[Section]]';

export const rulePlace = (id: string) => `rule/${id}`;
export const sectionPlace = (index: number) => `section/${index}`;
export const whyPlace = (index: number) => `why/${index}`;

function withSections(text: PolicyText, next: readonly PolicySection[]): PolicyText {
  return text.body.format === 'RULES' ? { ...text, body: { ...text.body, sections: next } } : text;
}

function numberOf({ id }: PolicyStatement): number {
  return Number(id.slice(id.indexOf('-') + 1));
}

/** @param next the first number that no version has used. A removed rule never gives its number back */
export function freeNumber(text: PolicyText, next: number): number {
  return Math.max(next, ...statementsOf(text.body).map((rule) => numberOf(rule) + 1));
}

export function prefixOf(text: PolicyText): string {
  return statementsOf(text.body)[0]?.id.split('-')[0] ?? initialsOf(text.title);
}

/** "Access control policy" becomes AC, because a prefix has two to four letters. */
function initialsOf(title: string): string {
  const words = title
    .replace(/[^A-Za-z ]/g, '')
    .split(/\s+/)
    .filter((word) => word !== '' && word.toLowerCase() !== 'policy');

  return words
    .slice(0, MOST_LETTERS)
    .map((word) => word[0]!.toUpperCase())
    .join('')
    .padEnd(FEWEST_LETTERS, 'P');
}

export function changeSection(text: PolicyText, index: number, change: Partial<Pick<PolicySection, 'title' | 'why'>>): PolicyText {
  return withSections(text, sectionsOf(text.body).map((section, position) => (position === index ? { ...section, ...change } : section)));
}

export function changeRule(text: PolicyText, id: string, change: Partial<PolicyStatement>): PolicyText {
  return withSections(text, sectionsOf(text.body).map((section) => ({ ...section, statements: section.statements.map((rule) => (rule.id === id ? { ...rule, ...change } : rule)) })));
}

export function addRules(text: PolicyText, { section: target, position }: RuleSpot, rules: readonly Pick<PolicyStatement, 'id' | 'text'>[]): PolicyText {
  const added = rules.map((rule) => ({ ...rule, controls: [], howTo: null }));

  return withSections(text, sectionsOf(text.body).map((section, index) => (index === target ? { ...section, statements: section.statements.toSpliced(position, 0, ...added) } : section)));
}

export function removeRule(text: PolicyText, id: string): PolicyText {
  return withSections(text, sectionsOf(text.body).map((section) => ({ ...section, statements: section.statements.filter((rule) => rule.id !== id) })));
}

export type RuleSpot = { readonly section: number; readonly position: number };

export function spotOf(text: PolicyText, id: string): RuleSpot | null {
  for (const [section, { statements }] of sectionsOf(text.body).entries()) {
    const position = statements.findIndex((rule) => rule.id === id);

    if (position >= 0) return { section, position };
  }

  return null;
}

/** One step up or down. At the edge of its section a rule goes to the neighboring one. */
export function moveRule(text: PolicyText, id: string, step: 1 | -1): PolicyText {
  const spot = spotOf(text, id);
  const rule = statementsOf(text.body).find((item) => item.id === id);
  const target = spot && targetOf(text, spot, step);

  if (!target || !rule) return text;

  const without = sectionsOf(removeRule(text, id).body);

  return withSections(text, without.map((section, index) => (index === target.section ? { ...section, statements: section.statements.toSpliced(target.position, 0, rule) } : section)));
}

function targetOf(text: PolicyText, { section, position }: RuleSpot, step: 1 | -1): RuleSpot | null {
  const all = sectionsOf(text.body);
  const next = position + step;

  if (next >= 0 && next < all[section]!.statements.length) return { section, position: next };

  const neighbor = all[section + step];

  return neighbor ? { section: section + step, position: step > 0 ? 0 : neighbor.statements.length } : null;
}

export function addSection(text: PolicyText, index: number): PolicyText {
  return withSections(text, sectionsOf(text.body).toSpliced(index, 0, { title: '', why: null, statements: [] }));
}

export function removeSection(text: PolicyText, index: number): PolicyText {
  return withSections(text, sectionsOf(text.body).filter((_, position) => position !== index));
}

export function moveSection(text: PolicyText, index: number, step: 1 | -1): PolicyText {
  const all = sectionsOf(text.body);
  const moved = all[index];

  if (!moved || !all[index + step]) return text;

  return withSections(text, all.toSpliced(index, 1).toSpliced(index + step, 0, moved));
}

/** Lines from somewhere else become rules, without the marks of a list. */
export function linesOf(pasted: string): readonly string[] {
  return pasted
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*(?:[-*•]|\d{1,3}[.)])\s+/, '').trim())
    .filter((line) => line !== '');
}

/** Every sentence of the page from top to bottom. */
export function sentencesOf({ title, purpose, scope, body }: PolicyText): readonly { readonly place: string; readonly value: string }[] {
  return [
    { place: 'title', value: title },
    { place: 'purpose', value: purpose ?? '' },
    { place: 'scope', value: scope ?? '' },
    ...sectionsOf(body).flatMap((section, index) => [
      { place: sectionPlace(index), value: section.title },
      { place: whyPlace(index), value: section.why ?? '' },
      ...section.statements.map((rule) => ({ place: rulePlace(rule.id), value: rule.text }))
    ]),
    ...(body.format === 'DOCUMENT' ? [{ place: 'markdown', value: body.markdown }] : [])
  ];
}

/** The first sentence that differs, so the cursor follows a step back. Null when only something beside the text changed. */
export function changedPlace(before: PolicyText, after: PolicyText): string | null {
  const old = sentencesOf(before);
  const values = new Map(old.map(({ place, value }) => [place, value]));
  const next = sentencesOf(after);
  const changed = next.find(({ place, value }) => values.get(place) !== value) ?? next.find(({ place }, index) => old[index]?.place !== place);

  return changed?.place ?? null;
}

export function emptyPlacesOf(text: PolicyText): readonly EmptyPlace[] {
  return sentencesOf(text).flatMap(({ place, value }) => [...value.matchAll(EMPTY_PLACE_PATTERN)].map((match) => ({ place, name: match[1] ?? '', start: match.index, end: match.index + match[0].length })));
}

/**
 * What the server keeps. It takes no empty sentence, so an empty rule stays only on the page, and a missing name stands
 * there as an empty place.
 */
export function toDraft(value: EditorValue): EditorValue {
  const { text } = value;
  const cleaned = sectionsOf(text.body).map((section) => ({ title: section.title.trim() || MISSING_SECTION, why: section.why?.trim() || null, statements: section.statements.filter((rule) => rule.text.trim() !== '').map(cleanRule) }));
  const kept = withSections(text, cleaned.filter(({ title, statements }) => title !== MISSING_SECTION || statements.length > 0));
  const ids = new Set(statementsOf(kept.body).map(({ id }) => id));
  const answers = text.body.format === 'RULES' ? text.answers.filter(({ place }) => ids.has(place)) : text.answers;

  return { ...value, changeSummary: value.changeSummary.trim(), text: { ...kept, answers, title: text.title.trim() || MISSING_NAME, purpose: text.purpose?.trim() || null, scope: text.scope?.trim() || null } };
}

/** Instructions with only a name or only a place help nobody. */
function cleanRule(rule: PolicyStatement): PolicyStatement {
  const { howTo } = rule;
  const isComplete = howTo !== null && howTo.title.trim() !== '' && howTo.location.trim() !== '';

  return { ...rule, text: rule.text.trim(), howTo: isComplete ? { ...howTo, title: howTo.title.trim(), location: howTo.location.trim() } : null };
}

/** Whether the server would take it. A document without a word or a policy without an owner waits. */
export function maySave({ text: { body }, owner }: EditorValue): boolean {
  return Boolean(owner?.name.trim()) && (body.format !== 'DOCUMENT' || body.markdown.trim() !== '');
}
