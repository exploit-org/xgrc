import { EMPTY_PLACE_PATTERN } from '../constant/register.ts';
import type { PolicyText } from '../model/api.gen.ts';
import { fieldsOf } from './policy-text.ts';

/** Names of the empty places of a template, each once, in the order of the text. */
export function placesOf(text: PolicyText): readonly string[] {
  return [...new Set(fieldsOf(text).flatMap(({ value }) => [...value.matchAll(EMPTY_PLACE_PATTERN)].map(([, name = '']) => name)))];
}

/** A place without an answer stays in the text, so nobody approves it by mistake. */
export function fillPlaces(text: PolicyText, answers: Readonly<Record<string, string>>): PolicyText {
  const fill = (value: string) => value.replace(EMPTY_PLACE_PATTERN, (place, name: string) => answers[name]?.trim() || place);
  const { body } = text;

  return {
    ...text,
    title: fill(text.title),
    purpose: text.purpose && fill(text.purpose),
    scope: text.scope && fill(text.scope),
    body:
      body.format === 'RULES'
        ? { ...body, sections: body.sections.map((section) => ({ title: fill(section.title), why: section.why && fill(section.why), statements: section.statements.map((item) => ({ ...item, text: fill(item.text) })) })) }
        : body.format === 'DOCUMENT'
          ? { ...body, markdown: fill(body.markdown) }
          : body
  };
}
