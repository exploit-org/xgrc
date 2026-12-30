import type { AssetSummary, ImportanceView } from '../../model/api.gen.ts';
import type { IconName } from '../../constant/icons.ts';
import { useMethod } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { shortName } from '../../util/name.ts';
import { formatAgo } from '../../util/time.ts';
import { Icon } from './Icon.tsx';

const ICON_OF: Readonly<Record<AssetSummary['types'][number], IconName>> = {
  DATABASE: 'database',
  FILE_STORE: 'files',
  SERVICE: 'machine',
  SERVER: 'server',
  ENTRY_POINT: 'address',
  CODE: 'code',
  ACCOUNT: 'cloud',
  OTHER: 'assets'
};
const POSITION = { BASIC: 0, IMPORTANT: 1, CRITICAL: 2 } as const;

export function AssetIcon({ types }: Pick<AssetSummary, 'types'>) {
  const [type] = types;

  return <Icon name={type ? ICON_OF[type] : 'assets'} />;
}

/** The short name, and a second one such as the number of an account. */
export function AssetName({ asset: { name, detail } }: { readonly asset: Pick<AssetSummary, 'name' | 'detail'> }) {
  return (
    <>
      {shortName(name)}
      {detail && <span class="dim number"> {detail}</span>}
    </>
  );
}

/** What it is, who sees it and where it is, such as "Server, from AWS and Linux, us-east-1". */
export function AssetDetailLine({ asset: { types, sources, state, location }, account = null }: { readonly asset: AssetSummary; /** Only when the list has several. */ readonly account?: string | null }) {
  const kinds = types.map((type) => text.assets.kinds[type]).join(', ');

  if (state === 'GONE' || state === 'NOT_SEEN' || state === 'RETIRED') return <>{`${kinds}. ${text.assets.states[state]}`}</>;

  return <>{[kinds, text.assets.seenBy(sourceNames(sources)), location.region, account].filter(Boolean).join(', ')}</>;
}

/** Each kind of source once, as the catalog calls it. */
export function sourceNames(sources: readonly { readonly kindName: string }[]): readonly string[] {
  return [...new Set(sources.map(({ kindName }) => kindName))];
}

/** The company can have its own names for the levels. */
export function useLevelName(): (importance: ImportanceView['importance']) => string {
  const names = useMethod()?.importanceNames ?? [];

  return (importance) => (importance === 'NOT_RATED' ? '' : (names[POSITION[importance]] ?? ''));
}

export function Ago({ value }: { readonly value: string }) {
  return <time dateTime={value}>{agoOf(value)}</time>;
}

/** How long ago something happened. */
export function agoOf(value: string): string {
  return formatAgo(value, Date.now());
}

/** An application without a name of its own is called like its source, and once is enough. */
export function nameOfSource({ kindName, id }: { readonly kindName: string; readonly id: string }): string {
  return kindName === id ? id : `${kindName} ${id}`;
}

export function SourceName({ kindName, id }: { readonly kindName: string; readonly id: string | null }) {
  return (
    <>
      {kindName} {id !== null && id !== kindName && <span class="dim">{id}</span>}
    </>
  );
}
