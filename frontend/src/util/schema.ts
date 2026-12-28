/** A plain description of a schema. The contract test compares it with openapi.yaml. */
export type Shape =
  | { readonly type: 'string' | 'integer' | 'number' | 'boolean' | 'scalar' }
  | { readonly type: 'enum'; readonly values: readonly string[] }
  | { readonly type: 'array'; readonly items: Shape }
  | { readonly type: 'union'; readonly of: readonly Shape[] }
  | { readonly type: 'record'; readonly values: Shape }
  | { readonly type: 'nullable'; readonly of: Shape }
  | { readonly type: 'object'; readonly fields: Readonly<Record<string, Shape>>; readonly optional: readonly string[] };

export interface Schema<T> {
  readonly shape: Shape;
  decode(value: unknown, path?: string): T;
}

export type Infer<S> = S extends Schema<infer T> ? T : never;
type Fields = Readonly<Record<string, Schema<unknown>>>;
type Decoded<F extends Fields> = { readonly [K in keyof F]: Infer<F[K]> };

export class SchemaError extends Error {
  readonly path: string;

  constructor(path: string, expected: string) {
    super(`${path}: expected ${expected}`);
    this.name = 'SchemaError';
    this.path = path;
  }
}

const ROOT = '$';

function primitive<T>(type: 'string' | 'integer' | 'number' | 'boolean' | 'scalar', accepts: (value: unknown) => boolean): Schema<T> {
  return {
    shape: { type },
    decode(value, path = ROOT) {
      if (!accepts(value)) throw new SchemaError(path, type);

      return value as T;
    }
  };
}

export const string = primitive<string>('string', (value) => typeof value === 'string');
export const integer = primitive<number>('integer', Number.isSafeInteger);
export const number = primitive<number>('number', Number.isFinite);
export const boolean = primitive<boolean>('boolean', (value) => typeof value === 'boolean');
export const scalar = primitive<string | number | boolean>(
  'scalar',
  (value) => ['string', 'boolean'].includes(typeof value) || Number.isSafeInteger(value)
);

export function oneOf<const V extends readonly string[]>(values: V): Schema<V[number]> {
  return {
    shape: { type: 'enum', values },
    decode(value, path = ROOT) {
      if (typeof value !== 'string' || !values.includes(value)) throw new SchemaError(path, values.join(' or '));

      return value;
    }
  };
}

/** One of several objects. The field `key` says which one, and each of them allows only its own value there. */
export function union<const S extends readonly Schema<unknown>[]>(key: string, schemas: S): Schema<Infer<S[number]>> {
  return {
    shape: { type: 'union', of: schemas.map((schema) => schema.shape) },
    decode(value, path = ROOT) {
      const kind = requireObject(value, path)[key];
      const schema = schemas.find(({ shape }) => allows(shape, key, kind));

      if (!schema) throw new SchemaError(`${path}.${key}`, 'a known kind');

      return schema.decode(value, path) as Infer<S[number]>;
    }
  };
}

function allows(shape: Shape, key: string, kind: unknown): boolean {
  const field = shape.type === 'object' ? shape.fields[key] : undefined;

  return field?.type === 'enum' && typeof kind === 'string' && field.values.includes(kind);
}

export function nullable<T>(schema: Schema<T>): Schema<T | null> {
  return {
    shape: { type: 'nullable', of: schema.shape },
    decode: (value, path = ROOT) => (value === null ? null : schema.decode(value, path))
  };
}

export function array<T>(items: Schema<T>): Schema<readonly T[]> {
  return {
    shape: { type: 'array', items: items.shape },
    decode(value, path = ROOT) {
      if (!Array.isArray(value)) throw new SchemaError(path, 'array');

      return value.map((item, index) => items.decode(item, `${path}[${index}]`));
    }
  };
}

export function record<T>(values: Schema<T>): Schema<Readonly<Record<string, T>>> {
  return {
    shape: { type: 'record', values: values.shape },
    decode(value, path = ROOT) {
      const entries = Object.entries(requireObject(value, path));

      return Object.fromEntries(entries.map(([key, item]) => [key, values.decode(item, `${path}.${key}`)]));
    }
  };
}

/** Unknown fields are dropped, so nothing that was not declared reaches the page. */
export function object<F extends Fields, O extends Fields = Record<never, never>>(
  fields: F,
  optional: O = {} as O
): Schema<Decoded<F> & Partial<Decoded<O>>> {
  const all = { ...fields, ...optional };

  return {
    shape: {
      type: 'object',
      fields: Object.fromEntries(Object.entries(all).map(([name, schema]) => [name, schema.shape])),
      optional: Object.keys(optional)
    },
    decode(value, path = ROOT) {
      const source = requireObject(value, path);
      const result: Record<string, unknown> = {};

      for (const [name, schema] of Object.entries(all)) {
        const present = Object.hasOwn(source, name);

        if (!present && Object.hasOwn(optional, name)) continue;

        result[name] = schema.decode(present ? source[name] : undefined, `${path}.${name}`);
      }

      return result as Decoded<F> & Partial<Decoded<O>>;
    }
  };
}

function requireObject(value: unknown, path: string): Record<string, unknown> {
  if (typeof value !== 'object' || value === null) throw new SchemaError(path, 'object');
  if (Array.isArray(value)) throw new SchemaError(path, 'object');

  return value as Record<string, unknown>;
}
