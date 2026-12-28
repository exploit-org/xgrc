import type { ComponentChildren } from 'preact';
import type { Peek } from '../../model/route.ts';
import { closePeek } from '../../service/pages.ts';
import { text } from '../../text/text.ts';
import { pathOfPeek } from '../../util/route.ts';
import { Icon } from '../common/Icon.tsx';
import { Link } from '../common/Link.tsx';

type PeekFrameProps = { readonly peek: Peek; readonly icon: ComponentChildren; readonly title: string; readonly children: ComponentChildren };

/** A short look always leads to the whole page. */
export function PeekFrame({ peek, icon, title, children }: PeekFrameProps) {
  return (
    <>
      <header>
        {icon}
        <h2 title={title}>{title}</h2>
        <button type="button" class="close" aria-label={text.common.close} title={text.common.close} onClick={closePeek}>
          <Icon name="close" />
        </button>
      </header>
      <div class="peek-body">
        <div class="peek-open">
          <Link class="button" to={pathOfPeek(peek)}>
            {text.common.open}
          </Link>
        </div>
        {children}
      </div>
    </>
  );
}
