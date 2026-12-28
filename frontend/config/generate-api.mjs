import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';

const CONTRACT = new URL('../../openapi.yaml', import.meta.url);
const OUTPUT = new URL('../src/model/api.gen.ts', import.meta.url);
const REFERENCE = '#/components/schemas/';
const COMBINATORS = ['array', 'boolean', 'integer', 'nullable', 'number', 'object', 'oneOf', 'record', 'scalar', 'string', 'union'];
/** These have no body for the browser, because only collectors send and read them. */
const SKIPPED = new Set(['SignedEnvelope', 'ObservationReceipt', 'EnrollmentRequest', 'Enrollment']);
const HEADER = '// Generated from openapi.yaml by `npm run generate:api`. Change the contract and not this file.\n';

/**
 * Writes a decoder and a type for each answer of the API, and a type for each request. A request needs no decoder,
 * because the server checks it.
 */
export function generateApi(contract) {
  const { schemas } = contract.components;
  const answers = reachable(schemas, responseSchemas(contract));
  const requests = [...reachable(schemas, requestSchemas(contract))].filter((name) => !answers.has(name)).sort();
  const decoders = sorted(schemas, answers).map((name) => decoder(name, schemas[name]));
  const types = requests.map((name) => `export type ${name} = ${typeText(schemas[name])};`);
  const code = [...decoders, ...types].join('\n\n');
  const used = COMBINATORS.filter((name) => new RegExp(`[ ([]${name}[(,) ]`).test(decoders.join('\n')));

  return `${HEADER}import { ${[...used, 'type Infer'].join(', ')} } from '../util/schema.ts';\n\n${code}\n`;
}

function responseSchemas({ paths, components }) {
  const operations = Object.values(paths).flatMap((path) => Object.values(path));

  return references([...operations.map((operation) => operation.responses), components.responses]);
}

function requestSchemas({ paths }) {
  return references(Object.values(paths).flatMap((path) => Object.values(path)).map((operation) => operation.requestBody ?? {}));
}

function references(value) {
  return [...JSON.stringify(value).matchAll(/"#\/components\/schemas\/([A-Za-z0-9]+)"/g)]
    .map((match) => match[1])
    .filter((name) => !SKIPPED.has(name));
}

function reachable(schemas, names) {
  const found = new Set();
  const visit = (name) => {
    if (found.has(name)) return;

    found.add(name);
    references(schemas[name]).forEach(visit);
  };

  names.forEach(visit);

  return found;
}

/** A schema comes after the ones it uses, because the decoders are constants. */
function sorted(schemas, names) {
  const order = new Set();
  const visit = (name) => {
    if (order.has(name)) return;

    references(schemas[name]).forEach(visit);
    order.add(name);
  };

  [...names].sort().forEach(visit);

  return [...order];
}

function decoder(name, schema) {
  return `export const ${constant(name)} = /* @__PURE__ */ ${expression(schema)};\nexport type ${name} = Infer<typeof ${constant(name)}>;`;
}

function constant(name) {
  return name.charAt(0).toLowerCase() + name.slice(1);
}

function expression(schema) {
  if (schema.$ref) return constant(schema.$ref.slice(REFERENCE.length));
  if (schema.oneOf) return alternatives(schema);

  const { type, optional } = typeOf(schema);
  const value = plain({ ...schema, type });

  return optional ? `nullable(${value})` : value;
}

function alternatives({ oneOf, discriminator }) {
  const real = oneOf.filter((item) => item.type !== 'null');

  if (discriminator) return `union('${discriminator.propertyName}', [${real.map(expression).join(', ')}])`;
  if (real.length !== 1) throw new Error('Only a union with a discriminator or a nullable schema is supported.');

  return `nullable(${expression(real[0])})`;
}

function typeOf({ type }) {
  const types = [type].flat();
  const real = types.filter((item) => item !== 'null');

  return { type: real.length === 1 ? real[0] : 'scalar', optional: real.length < types.length };
}

function plain(schema) {
  if (schema.const !== undefined) return `oneOf(['${schema.const}'])`;
  if (schema.enum) return `oneOf([${quoted(schema).join(', ')}])`;

  switch (schema.type) {
    case 'object':
      return objectOf(schema);
    case 'array':
      return `array(${expression(schema.items)})`;
    default:
      return schema.type;
  }
}

function quoted(schema) {
  return schema.enum.filter((value) => value !== null).map((value) => `'${value}'`);
}

function objectOf({ properties, additionalProperties, required = [] }) {
  if (!properties) return `record(${expression(additionalProperties)})`;

  const fields = (names) => `{ ${names.map((name) => `${name}: ${expression(properties[name])}`).join(', ')} }`;
  const needed = Object.keys(properties).filter((name) => required.includes(name));
  const optional = Object.keys(properties).filter((name) => !required.includes(name));

  return `object(${[needed, optional].filter((names) => names.length > 0).map(fields).join(', ')})`;
}

function typeText(schema) {
  if (schema.$ref) return schema.$ref.slice(REFERENCE.length);
  if (schema.oneOf) return schema.oneOf.map((item) => (item.type === 'null' ? 'null' : typeText(item))).join(' | ');

  const { type, optional } = typeOf(schema);

  return plainText({ ...schema, type }) + (optional ? ' | null' : '');
}

function plainText(schema) {
  if (schema.enum) return quoted(schema).join(' | ');

  switch (schema.type) {
    case 'object':
      return `{ ${Object.entries(schema.properties).map((field) => fieldText(schema, field)).join('; ')} }`;
    case 'array':
      return `readonly ${grouped(typeText(schema.items))}[]`;
    case 'integer':
      return 'number';
    default:
      return schema.type;
  }
}

function fieldText({ required = [] }, [name, value]) {
  return `readonly ${name}${required.includes(name) ? '' : '?'}: ${typeText(value)}`;
}

function grouped(text) {
  return text.includes(' ') ? `(${text})` : text;
}

if (process.argv[1] === fileURLToPath(import.meta.url))
  await writeFile(OUTPUT, generateApi(parse(await readFile(CONTRACT, 'utf8'))));
