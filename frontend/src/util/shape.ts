/** True when `value` can stand in for `example`: the same fields with the same kinds of values. */
export function sameShape(example: unknown, value: unknown): boolean {
  if (example === null || value === null) return true;
  if (Array.isArray(example)) return Array.isArray(value) && value.every((item) => example.length === 0 || sameShape(example[0], item));
  if (typeof example !== 'object') return typeof example === typeof value;
  if (typeof value !== 'object' || Array.isArray(value)) return false;

  return Object.entries(example).every(([name, item]) => Object.hasOwn(value as object, name) && sameShape(item, (value as Record<string, unknown>)[name]));
}
