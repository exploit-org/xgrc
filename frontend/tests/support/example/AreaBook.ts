import type { AreaId, AreaRefusal, Owner } from '../../../src/model/api.gen.ts';
import { snapshotOf, type Moment } from './Book.ts';
import { AREAS } from './catalog.ts';
import type { ExamplePerson } from './people.ts';
import { Rejection, requireRule } from './rejection.ts';

const NEW_DAYS_MS = 7 * 86_400_000;

export type StoredArea = {
  readonly revision: number;
  readonly owner: Owner | null;
  readonly since: string | null;
  /** When the owner opened XGRC for the first time after that. */
  readonly seenAt: number | null;
  readonly refusal: AreaRefusal | null;
  /** They have opened the page of the owners since then. */
  readonly opened?: boolean;
};
type Person = { readonly id: string; readonly name: string };

const NOBODY: StoredArea = { revision: 0, owner: null, since: null, seenAt: null, refusal: null };

/** Who answers for the five areas. */
export class AreaBook {
  private readonly areas = new Map<AreaId, StoredArea>();

  snapshot(): () => void {
    return snapshotOf(this.areas);
  }

  get(id: AreaId): StoredArea {
    return this.areas.get(id) ?? NOBODY;
  }

  ownerOf(id: AreaId): Owner | null {
    return this.get(id).owner;
  }

  of(personId: string | null): readonly AreaId[] {
    return AREAS.map(({ id }) => id).filter((id) => personId !== null && this.ownerOf(id)?.personId === personId);
  }

  /** It counts at once, and nobody has to accept. */
  give(id: AreaId, revision: number, { id: personId, name }: Person, { person, at }: Moment) {
    const before = this.get(id);
    const other = { security: 'decisions', decisions: 'security' }[id as string] as AreaId | undefined;

    if (before.revision !== revision) throw new Rejection(409, 'REVISION_OUTDATED', 'Somebody changed it in the meantime. Load it again');

    requireRule(!other || this.ownerOf(other)?.personId !== personId, 'Whoever runs security cannot have the final decision');

    const isAuthor = person.name === name;

    this.areas.set(id, { revision: revision + 1, owner: { personId, subject: isAuthor ? person.subject : null, name }, since: new Date(at).toISOString(), seenAt: isAuthor ? at - NEW_DAYS_MS : null, refusal: null });
  }

  refuse(id: AreaId, reason: string, { person, at }: Moment) {
    const { revision, owner } = this.get(id);

    requireRule(reason.trim() !== '', 'reason is empty');

    if (owner?.name !== person.name) throw new Rejection(403, 'ACCESS_DENIED', 'The area belongs to somebody else');

    const time = new Date(at).toISOString();

    this.areas.set(id, { revision: revision + 1, owner: null, since: time, seenAt: null, refusal: { name: person.name, reason: reason.trim(), at: time } });
  }

  /** The person has opened XGRC, so the record gets the sign-in. */
  visit({ id: personId, subject }: ExamplePerson, now: number) {
    this.of(personId)
      .filter((id) => this.get(id).seenAt === null)
      .forEach((id) => {
        const area = this.get(id);

        this.areas.set(id, { ...area, revision: area.revision + 1, owner: { ...area.owner!, subject }, seenAt: now });
      });
  }

  open(personId: string) {
    this.of(personId).forEach((id) => this.areas.set(id, { ...this.get(id), opened: true }));
  }

  isNew(id: AreaId, now: number): boolean {
    const { seenAt, opened } = this.get(id);

    return !opened && (seenAt === null || now - seenAt < NEW_DAYS_MS);
  }

  /** An area that somebody refused was given once, so it is a to-do and not a new start. */
  wereAllGiven(): boolean {
    return AREAS.every(({ id }) => this.get(id).revision > 0);
  }
}
