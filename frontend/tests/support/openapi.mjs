import { readFileSync } from 'node:fs';
import { parse } from 'yaml';

export const contract = parse(readFileSync(new URL('../../../openapi.yaml', import.meta.url), 'utf8'));

const REFERENCE = '#/components/schemas/';

export function schemaOf(name) {
  return contract.components.schemas[name];
}

export function resolve(schema) {
  return schema.$ref ? resolve(schemaOf(schema.$ref.slice(REFERENCE.length))) : schema;
}

/** The JSON answer of an operation in the contract. */
export function answerOf(path, method = 'get', status = '200') {
  return contract.paths[path][method].responses[status].content['application/json'].schema;
}

/** The example answer of an operation in the contract, a new copy each time. Undefined when there is none. */
export function exampleOf(path, method = 'get', status = '200') {
  return structuredClone(contract.paths[path][method].responses[status].content?.['application/json']?.example);
}

/** Every difference between a value and a schema. It supports only the keywords that the contract uses. */
export function violations(schema, value, path = '$') {
  const rules = resolve(schema);

  if (rules.oneOf) {
    const matching = rules.oneOf.filter((option) => violations(option, value, path).length === 0);

    return matching.length === 1 ? [] : [`${path}: matches ${matching.length} options`];
  }

  if (rules.type && !typesOf(rules).some((type) => hasType(value, type))) return [`${path}: is not ${rules.type}`];

  return [...valueViolations(rules, value, path), ...childViolations(rules, value, path)];
}

export function typesOf({ type }) {
  return Array.isArray(type) ? type : [type];
}

function hasType(value, type) {
  switch (type) {
    case 'null':
      return value === null;
    case 'array':
      return Array.isArray(value);
    case 'object':
      return typeof value === 'object' && value !== null && !Array.isArray(value);
    case 'integer':
      return Number.isInteger(value);
    default:
      return typeof value === type;
  }
}

const FORMATS = {
  date: /^\d{4}-\d\d-\d\d$/,
  uuid: /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
  'date-time': /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?Z$/,
  duration: /^P(?=.)(\d+D)?(T(\d+H)?(\d+M)?(\d+S)?)?$/
};

function valueViolations(rules, value, path) {
  if (typeof value === 'number') {
    const outside = value < (rules.minimum ?? -Infinity) || value > (rules.maximum ?? Infinity);

    return outside ? [`${path}: is out of range`] : [];
  }

  if (typeof value !== 'string') return [];

  const problems = [];

  if (rules.enum && !rules.enum.includes(value)) problems.push(`${path}: ${value} is not in the list`);
  if (rules.const && rules.const !== value) problems.push(`${path}: is not ${rules.const}`);
  if (rules.pattern && !new RegExp(rules.pattern).test(value)) problems.push(`${path}: does not match the pattern`);
  if (rules.format && !FORMATS[rules.format].test(value)) problems.push(`${path}: is not a ${rules.format}`);

  return problems;
}

function childViolations(rules, value, path) {
  if (Array.isArray(value)) {
    const tooLong = value.length > (rules.maxItems ?? Infinity) ? [`${path}: has too many items`] : [];

    return [...tooLong, ...value.flatMap((item, index) => violations(rules.items, item, `${path}[${index}]`))];
  }

  if (typeof value !== 'object' || value === null) return [];

  const missing = (rules.required ?? []).filter((name) => !Object.hasOwn(value, name));
  const nested = Object.entries(value).flatMap(([name, item]) => {
    const schema = rules.properties?.[name] ?? rules.additionalProperties;

    return schema ? violations(schema, item, `${path}.${name}`) : [`${path}.${name}: is not in the contract`];
  });

  return [...missing.map((name) => `${path}.${name}: is missing`), ...nested];
}
