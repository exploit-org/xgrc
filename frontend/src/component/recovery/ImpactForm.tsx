import { API } from '../../constant/api.ts';
import { namedLink, type SystemDetail } from '../../model/api.gen.ts';
import { changeSystem } from '../../service/systems.ts';
import { text } from '../../text/text.ts';
import { openQuestions, toDraft, toImpact, type ImpactDraft } from '../../util/impact.ts';
import { array } from '../../util/schema.ts';
import { useResource } from '../../util/useResource.ts';
import { InlineForm } from '../form/InlineForm.tsx';
import { ManyOf } from '../form/ManyOf.tsx';
import { ImpactFields } from './ImpactFields.tsx';

const SYSTEMS = array(namedLink);

type Answers = { readonly impact: ImpactDraft; readonly needs: readonly string[] };

/** All five questions with the answers of today. */
export function ImpactForm({ system, onClose }: { readonly system: SystemDetail; onClose(): void }) {
  const others = (useResource(API.incidentSystems, SYSTEMS).data ?? []).filter(({ id }) => id !== system.id);
  const { impact, needs } = system.state;

  function check({ impact: draft }: Answers): string | undefined {
    return openQuestions(draft).length > 0 ? text.problem.choose : undefined;
  }

  return (
    <InlineForm<Answers> initial={{ impact: toDraft(impact), needs }} check={check} onSave={(value, reason) => changeSystem(system, { impact: toImpact(value.impact), needs: value.needs, reason })} onClose={onClose}>
      {(value, set, problem) => (
        <>
          <ImpactFields value={value.impact} tried={problem !== undefined} onChange={(next) => set({ ...value, impact: next })} />
          {others.length > 0 && <ManyOf label={text.recovery.needsAsk} items={others} value={value.needs} onChange={(next) => set({ ...value, needs: next })} />}
        </>
      )}
    </InlineForm>
  );
}
