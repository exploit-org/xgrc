import type { ComponentChildren } from 'preact';
import type { ControlDetail, NextStep } from '../../model/api.gen.ts';
import { text } from '../../text/text.ts';
import { formatDay } from '../../util/time.ts';
import { Ago } from '../common/Names.tsx';
import { Box } from '../common/PageTop.tsx';
import { FixItems } from './FixItems.tsx';
import { MissingSources } from './MissingSources.tsx';
import { PolicyStep } from './PolicyStep.tsx';
import { ScheduleForm } from './ScheduleForm.tsx';
import { TaskStep } from './TaskStep.tsx';

type Tone = 'soft' | 'ask' | 'bad';
type StepProps = { readonly step: NextStep; readonly control: ControlDetail };

/** The one thing that closes a control. It stands first, before anything that only describes the control. */
export function NextStepBox({ control }: { readonly control: ControlDetail }) {
  const { nextStep: step, summary } = control;
  const contents: Readonly<Record<NextStep['kind'], () => ComponentChildren>> = {
    SCHEDULE_TASK: () => step.taskTemplate && <ScheduleForm template={step.taskTemplate} />,
    DO_TASK: () => step.task && <TaskStep key={step.task.revision} task={step.task} template={step.taskTemplate} />,
    POLICY: () => <PolicyStep step={step} />,
    FIX_PLACES: () => <FixItems step={step} total={summary.places} lastReadAt={summary.lastProofAt} />,
    FIX_RECORDS: () => <FixItems step={step} total={null} lastReadAt={null} />,
    CONNECT_SOURCE: () => <MissingSources sources={step.sources} />,
    DECIDED: () => <Decided step={step} control={control} />,
    WORKS: () => <Works step={step} control={control} />,
    NOTHING_TO_CHECK: () => <p class="dim">{text.status.NOTHING_TO_CHECK}</p>
  };

  return (
    <section class="next-step" aria-label={text.control.nextStep}>
      <Box tone={toneOf(control)}>{contents[step.kind]()}</Box>
      {step.kind !== 'CONNECT_SOURCE' && step.sources.length > 0 && (
        <Box tone="ask">
          <MissingSources sources={step.sources} partly />
        </Box>
      )}
    </section>
  );
}

function toneOf({ nextStep: { kind }, summary: { status } }: ControlDetail): Tone {
  if (['WORKS', 'DECIDED', 'NOTHING_TO_CHECK'].includes(kind) || status === 'PROVEN') return 'soft';

  return status === 'BROKEN' ? 'bad' : 'ask';
}

function Works({ control: { summary } }: StepProps) {
  const words = text.control;

  return (
    <p>
      <b>{text.status.PROVEN}</b>
      <span class="dim">
        {summary.lastProofAt && (
          <>
            , {words.lastProof} <Ago value={summary.lastProofAt} />
          </>
        )}
        {summary.nextProofAt && `, ${words.nextProof(formatDay(summary.nextProofAt))}`}
      </span>
    </p>
  );
}

/** A decision of the whole company holds. The exceptions below say which one. */
function Decided({ control: { decisions } }: StepProps) {
  const decision = decisions.find(({ target }) => target === 'COMPANY') ?? decisions[0];

  if (!decision) return <p class="dim">{text.status.NOT_APPLICABLE}</p>;

  return (
    <p>
      <b>{text.approvals.decisions[decision.kind]}</b>: {decision.reason}
    </p>
  );
}
