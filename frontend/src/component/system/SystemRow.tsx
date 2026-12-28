import { useState } from 'preact/hooks';
import type { SystemSummary } from '../../model/api.gen.ts';
import { text } from '../../text/text.ts';
import { pathOf } from '../../util/route.ts';
import { MISSED, mainGap } from '../../util/impact.ts';
import { AssetList } from '../asset/AssetList.tsx';
import { OwnerPicture } from '../common/Avatar.tsx';
import { Link } from '../common/Link.tsx';
import { useLevelName } from '../common/Names.tsx';
import { CountSquares } from '../common/Square.tsx';

const SQUARES = 7;

/** One system. The button opens its assets below, and the name opens its page. */
export function SystemRow({ system, open: first }: { readonly system: SystemSummary; readonly open: boolean }) {
  const { id, name, purpose, owner, ownOwner, importance, assetCount, failing, controls, data } = system;
  const [open, setOpen] = useState(first);
  const gap = mainGap(system);
  const levelName = useLevelName();
  const classes = [...new Set(data.map(({ className }) => className))];

  return (
    <li class="system-row" data-open={open || undefined}>
      <div class="system-line">
        <button type="button" class="unfold" aria-expanded={open} aria-label={`${text.assets.tabs.assets} ${name}`} onClick={() => setOpen(!open)} />
        <div class="system-name">
          <Link class="group-name" to={pathOf('systems', { id })}>
            {name}
          </Link>
          {purpose && <p class="dim">{purpose}</p>}
          {gap && <p class={MISSED.includes(gap) ? 'problem' : 'open-question'}>{text.recovery.gaps[gap]}</p>}
        </div>
        <span class="system-class">{classes[0]}</span>
        <span class="system-importance">{importance !== 'NOT_RATED' && levelName(importance)}</span>
        <span class="system-count">
          {text.assets.count(assetCount)}
          {failing > 0 && <span class="problem"> {text.assets.failing(failing)}</span>}
        </span>
        <CountSquares counts={controls} most={SQUARES} />
        <OwnerPicture owner={owner} asked={ownOwner !== null} />
      </div>
      {open && <AssetList query={{ systemId: id }} label={name} peek empty={text.assets.emptySystem} />}
    </li>
  );
}
