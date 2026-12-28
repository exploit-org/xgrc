import type { PolicyBody, PolicySection, PolicyStatement, PolicyText } from '../model/api.gen.ts';

export function sectionsOf(body: PolicyBody): readonly PolicySection[] {
  return body.format === 'RULES' ? body.sections : [];
}

export function statementsOf(body: PolicyBody): readonly PolicyStatement[] {
  return sectionsOf(body).flatMap((section) => section.statements);
}

type Field = { readonly where: string; readonly value: string };

/** Every text that a person writes, with its place. Files are not read here. */
export function fieldsOf({ title, purpose, scope, body }: PolicyText): readonly Field[] {
  return [
    { where: 'title', value: title },
    { where: 'purpose', value: purpose ?? '' },
    { where: 'scope', value: scope ?? '' },
    ...sectionsOf(body).flatMap((section) => [
      { where: section.title, value: section.title },
      ...section.statements.map((statement) => ({ where: statement.id, value: statement.text }))
    ]),
    ...(body.format === 'DOCUMENT' ? [{ where: 'markdown', value: body.markdown }] : [])
  ];
}
