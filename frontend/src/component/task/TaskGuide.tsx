import type { TaskTemplate } from '../../model/api.gen.ts';
import { text } from '../../text/text.ts';

/** How to do it, and what an auditor wants to see afterwards. */
export function TaskGuide({ template }: { readonly template: TaskTemplate }) {
  const words = text.task;

  return (
    <div class="guide">
      <ol class="step-list">
        {template.steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      <h3>{words.accepted}</h3>
      <ul class="bullets">
        {template.accepted.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
      {template.rejected.length > 0 && (
        <>
          <h3>{words.rejected}</h3>
          <ul class="bullets">
            {template.rejected.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
