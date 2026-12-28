/** The address of one record. IDs come from people and sources, so they are encoded. */
export function itemPath(collection: string, id: string, ...rest: readonly string[]): string {
  return [collection, encodeURIComponent(id), ...rest].join('/');
}
