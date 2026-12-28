import { sameShape } from '../util/shape.ts';

const PREFIX = 'xgrc.unsaved.';

type TextStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/**
 * Keeps what a person typed in this tab, so an expired session or a reload does not destroy it. Another person who
 * signs in to the same tab does not see it.
 */
export class DraftStore {
  private readonly storage: TextStorage;

  constructor(storage: TextStorage) {
    this.storage = storage;
  }

  keep(form: string, subject: string, value: unknown) {
    try {
      this.storage.setItem(PREFIX + form, JSON.stringify({ subject, value }));
    } catch {
      // The storage is full or turned off. The text is still on the page.
    }
  }

  /** @param example has the shape of the form today. A draft of another shape is from an older version. */
  restore<T>(form: string, subject: string, example: T): T | null {
    const stored = this.read(form);

    return stored?.subject === subject && sameShape(example, stored.value) ? (stored.value as T) : null;
  }

  forget(form: string) {
    this.storage.removeItem(PREFIX + form);
  }

  private read(form: string): { readonly subject?: unknown; readonly value?: unknown } | null {
    try {
      return JSON.parse(this.storage.getItem(PREFIX + form) ?? 'null') as { readonly subject?: unknown } | null;
    } catch {
      return null;
    }
  }
}
