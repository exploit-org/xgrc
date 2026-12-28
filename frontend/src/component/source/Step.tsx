import type { ComponentChildren } from 'preact';

type StepProps = { readonly number: number; readonly state: 'done' | 'now' | 'later'; readonly title: ComponentChildren; readonly children: ComponentChildren };

export function Step({ number, state, title, children }: StepProps) {
  return (
    <li class="step" data-state={state} aria-current={state === 'now' ? 'step' : undefined}>
      <span class="step-number" aria-hidden="true">
        {number}
      </span>
      <div>
        <h2>{title}</h2>
        {children}
      </div>
    </li>
  );
}
