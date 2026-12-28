import type { Change, FieldChange, Person } from '../../../src/model/api.gen.ts';
import { Rejection } from './rejection.ts';

/** @param confirmedBy the second person, when one was needed */
export type Moment = { readonly person: Person; readonly at: number; readonly confirmedBy?: string };
type Revised = { readonly revision: number };
export type Entry<T> = { readonly state: T; readonly history: readonly Change[] };

const BOOKKEEPING = new Set(['revision', 'recordedBy', 'recordedAt', 'sequence', 'method']);

/** Records of one kind with their history, the newest change first. */
export class Book<T extends Revised> {
  private readonly entries = new Map<string, Entry<T>>();
  private readonly name: string;

  constructor(name: string) {
    this.name = name;
  }

  /** Remembers everything and gives a way back. The states themselves never change. */
  snapshot(): () => void {
    return snapshotOf(this.entries);
  }

  ids(): readonly string[] {
    return [...this.entries.keys()];
  }

  all(): readonly { readonly id: string; readonly state: T }[] {
    return [...this.entries].map(([id, { state }]) => ({ id, state }));
  }

  has(id: string): boolean {
    return this.entries.has(id);
  }

  get(id: string): T {
    return this.entry(id).state;
  }

  history(id: string): readonly Change[] {
    return this.entry(id).history;
  }

  add(id: string, state: T, { person, at, confirmedBy }: Moment) {
    this.entries.set(id, { state, history: [{ at: new Date(at).toISOString(), by: person.name, confirmedBy: confirmedBy ?? null, changes: [] }] });
  }

  /** Refuses a change that was made on an older state. */
  change(id: string, basedOn: number, state: T, { person, at, confirmedBy }: Moment) {
    const entry = this.entry(id);

    if (entry.state.revision !== basedOn) throw new Rejection(409, 'REVISION_OUTDATED', 'Somebody changed it in the meantime. Load it again');

    const step = { at: new Date(at).toISOString(), by: person.name, confirmedBy: confirmedBy ?? null, changes: changesBetween(entry.state, state) };

    this.entries.set(id, { state, history: [step, ...entry.history] });
  }

  /** Adds what belongs to the last change and is known only after it. */
  adjust(id: string, state: T) {
    this.entries.set(id, { ...this.entry(id), state });
  }

  /** An ID from the name, as the server makes it. */
  freeId(name: string): string {
    const base = name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '') || this.name;
    let id = base;

    for (let number = 2; this.entries.has(id); number++) id = `${base}-${number}`;

    return id;
  }

  private entry(id: string): Entry<T> {
    const entry = this.entries.get(id);

    if (!entry) throw new Rejection(404, `${this.name.toUpperCase()}_NOT_FOUND`, `There is no ${this.name} with this ID`);

    return entry;
  }
}

export function snapshotOf<K, V>(map: Map<K, V>): () => void {
  const copy = [...map];

  return () => {
    map.clear();
    copy.forEach(([key, value]) => map.set(key, value));
  };
}

function changesBetween(before: object, after: object): readonly FieldChange[] {
  const old = before as Readonly<Record<string, unknown>>;

  return Object.entries(after)
    .filter(([field, value]) => !BOOKKEEPING.has(field) && JSON.stringify(old[field]) !== JSON.stringify(value))
    .map(([field, value]) => ({ field: field === 'override' ? 'importance' : field, from: words(old[field]), to: words(value) }));
}

function words(value: unknown): string | null {
  if (value === null || value === undefined || value === '') return null;
  if (Array.isArray(value)) return value.length === 0 ? null : value.map(words).join(', ');
  if (typeof value !== 'object') return String(value);

  const { name, importance, value: text } = value as { readonly name?: string; readonly importance?: string; readonly value?: string };

  return name ?? importance ?? text ?? null;
}
