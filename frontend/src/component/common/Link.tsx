import type { ComponentChildren, TargetedMouseEvent } from 'preact';
import { router } from '../../service/navigation.ts';
import { isPlainClick } from './Lines.tsx';

type LinkProps = {
  readonly to: string;
  readonly children: ComponentChildren;
  readonly class?: string;
  readonly current?: boolean;
  readonly label?: string;
};

/** A normal link that changes the page without a reload. */
export function Link({ to, children, class: className = 'link', current, label }: LinkProps) {
  function open(event: TargetedMouseEvent<HTMLAnchorElement>) {
    if (!isPlainClick(event)) return;

    event.preventDefault();
    router().open(to);
  }

  return (
    <a href={to} class={className} aria-current={current ? 'page' : undefined} aria-label={label} onClick={open}>
      {children}
    </a>
  );
}
