import { API } from '../../constant/api.ts';
import { personSummary, type Owner as OwnerValue } from '../../model/api.gen.ts';
import { useOffice } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { colorOf, initialsOf } from '../../util/person.ts';
import { pathOf } from '../../util/route.ts';
import { array } from '../../util/schema.ts';
import { useResource } from '../../util/useResource.ts';
import { Link } from './Link.tsx';

const UNKNOWN = '?';
const PEOPLE = array(personSummary);

type AvatarProps = { readonly name: string | null; readonly waiting?: boolean; /** The name stands next to it. */ readonly silent?: boolean; };

export function Avatar({ name, waiting = false, silent = false }: AvatarProps) {
  const label = name ? (waiting ? text.owner.waiting(name) : name) : text.common.nobody;
  const said = silent ? { 'aria-hidden': true } : { role: 'img' as const, 'aria-label': label, title: label };

  return (
    <span class="avatar" data-color={name ? colorOf(name) : undefined} data-empty={!name || waiting || undefined} {...said}>
      {name ? initialsOf(name) : UNKNOWN}
    </span>
  );
}

type OwnerProps = { readonly owner: OwnerValue | null; /** False for a duty that nobody has to accept, such as a part of a review. */ readonly asked?: boolean };

export function OwnerPicture({ owner, asked = true }: OwnerProps) {
  return <Avatar name={owner?.name ?? null} waiting={asked && isWaiting(owner)} />;
}

/** Who looks after something, and whether that person has agreed. */
export function OwnerName({ owner, asked = true }: OwnerProps) {
  const office = useOffice();
  const people = useResource(office ? API.people : null, PEOPLE).data ?? [];

  if (!owner || owner.name === '') return <span class="dim">{text.common.nobody}</span>;
  if (asked && isWaiting(owner)) return <span class="open-question">{text.owner.waiting(owner.name)}</span>;
  if (!office || !owner.personId) return <>{owner.name}</>;

  const hasLeft = people.some(({ id, active }) => id === owner.personId && !active);

  return (
    <Link class={hasLeft ? 'link open-question' : 'link'} to={pathOf('people', { id: owner.personId })}>
      {hasLeft ? text.owner.left(owner.name) : owner.name}
    </Link>
  );
}

export function isWaiting(owner: OwnerValue | null): boolean {
  return owner !== null && owner.personId !== null && owner.subject === null;
}
