import { useState } from 'preact/hooks';
import type { DataSummary } from '../../model/api.gen.ts';
import { useLead } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import type { DataClasses } from '../../util/data-class.ts';
import { pathOf } from '../../util/route.ts';
import { OwnerPicture } from '../common/Avatar.tsx';
import { Icon } from '../common/Icon.tsx';
import { Line, Lines } from '../common/Lines.tsx';
import { Box } from '../common/PageTop.tsx';
import { DataForm } from './DataForm.tsx';

type DataLinesProps = { readonly kinds: readonly DataSummary[]; readonly classes: DataClasses; readonly label: string };

export function DataLines({ kinds, classes, label }: DataLinesProps) {
  const words = text.assets.data;
  const lead = useLead();
  const [editing, setEditing] = useState<string | null>(null);

  if (kinds.length === 0) return <p class="dim group-empty">{words.emptyClass}</p>;

  return (
    <Lines label={label} class="lines data-lines" shift={kinds.map(({ id }) => id).join()}>
      {kinds
        .toSorted((a, b) => a.name.localeCompare(b.name))
        .map((kind) =>
          editing === kind.id ? (
            <li key={kind.id}>
              <Box>
                <DataForm kind={kind} classes={classes} onClose={() => setEditing(null)} />
              </Box>
            </li>
          ) : (
            <Line
              key={kind.id}
              name={`data/${kind.id}`}
              to={pathOf('data', { id: kind.id })}
              start={<Icon name="database" />}
              title={
                <>
                  {kind.name} {kind.personal && <span class="dim">{words.personal.toLowerCase()}</span>}
                </>
              }
              detail={kind.description}
              end={
                <>
                  {lead && !kind.waiting && (
                    <button type="button" class="link quiet above" onClick={() => setEditing(kind.id)}>
                      {text.common.change}
                      <span class="visually-hidden"> {kind.name}</span>
                    </button>
                  )}
                  <span>{usedIn(kind)}</span>
                  <OwnerPicture owner={kind.owner} asked={kind.ownOwner !== null} />
                </>
              }
            />
          )
        )}
    </Lines>
  );
}

function usedIn({ systems, vendors, waiting }: DataSummary): string {
  const words = text.assets.data;

  if (waiting) return text.control.waiting;

  return [systems.length > 0 && words.systemCount(systems.length), vendors.length > 0 && words.vendorCount(vendors.length)].filter(Boolean).join(', ') || words.nowhere;
}
