import { API } from '../../constant/api.ts';
import { incidentRules, namedLink, type IncidentDetail, type OwnerInput } from '../../model/api.gen.ts';
import { actOn } from '../../service/incidents.ts';
import { toInput } from '../../service/systems.ts';
import { useMyself } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { array } from '../../util/schema.ts';
import { useResource } from '../../util/useResource.ts';
import { AreaField, Options, YesNo } from '../form/Fields.tsx';
import { InlineForm } from '../form/InlineForm.tsx';
import { ManyOf } from '../form/ManyOf.tsx';
import { PersonField } from '../form/PersonField.tsx';

const SYSTEMS = array(namedLink);
const PERSONAL = ['YES', 'NO', 'UNKNOWN'] as const;

type Input = {
  readonly incident: boolean | null;
  readonly reason: string;
  readonly severity: string | null;
  readonly lead: OwnerInput;
  readonly systems: readonly string[];
  readonly personalData: IncidentDetail['personalData'];
};

type AssessFormProps = {
  readonly incident: IncidentDetail;
  /** The question already stands above the form. */
  readonly titled?: boolean;
  onClose?(): void;
};

/** The first decision: incident or not. Only an incident asks for anything else. */
export function AssessForm({ incident, titled = false, onClose }: AssessFormProps) {
  const words = text.incident;
  const myself = useMyself();
  const levels = useResource(API.incidentRules, incidentRules).data?.severities ?? [];
  const systems = useResource(API.incidentSystems, SYSTEMS).data ?? [];
  const { summary, revision, data } = incident;
  const initial: Input = {
    incident: null,
    reason: '',
    severity: summary.severity?.id ?? null,
    lead: summary.lead ? toInput(summary.lead) : myself,
    systems: summary.systems.map(({ id }) => id),
    personalData: incident.personalData
  };
  const check = (value: Input) => {
    if (value.incident === null) return text.problem.choose;
    if (value.incident && value.severity === null) return text.problem.choose;

    return value.reason.trim() === '' || (value.incident && value.lead.name.trim() === '') ? text.problem.required : undefined;
  };

  function save(value: Input) {
    const isOne = value.incident === true;

    return actOn(incident, 'assessment', {
      revision,
      incident: isOne,
      reason: value.reason.trim(),
      severity: isOne ? value.severity : null,
      lead: isOne ? value.lead : null,
      systems: value.systems,
      data: data.map(({ id }) => id),
      personalData: value.personalData
    });
  }

  return (
    <InlineForm<Input> initial={initial} check={check} onSave={save} onClose={onClose}>
      {(value, set, problem) => {
        const change = (part: Partial<Input>) => set({ ...value, ...part });
        const reason = (
          <AreaField label={value.incident ? words.assess.whyYes : words.assess.whyNo} value={value.reason} problem={value.reason.trim() === '' ? problem : undefined} onChange={(next) => change({ reason: next })} />
        );

        return (
          <>
            <YesNo label={<span class={titled ? 'visually-hidden' : undefined}>{words.steps.ASSESS}</span>} value={value.incident} problem={value.incident === null ? problem : undefined} onChange={(next) => change({ incident: next })} />
            {value.incident === false && reason}
            {value.incident && (
              <>
                <Options
                  label={text.incidents.level}
                  value={value.severity}
                  problem={value.severity === null ? problem : undefined}
                  options={levels.map(({ id, name }) => [id, name])}
                  onChange={(severity) => change({ severity })}
                />
                <LevelText text={levels.find(({ id }) => id === value.severity)?.description} />
                {reason}
                <PersonField label={words.assess.lead} value={value.lead} problem={value.lead.name.trim() === '' ? problem : undefined} onChange={(lead) => change({ lead })} />
                <Options label={words.steps.PERSONAL_DATA} value={value.personalData} options={PERSONAL.map((id) => [id, words.personal[id]])} onChange={(personalData) => change({ personalData })} />
                {systems.length > 0 && <ManyOf label={text.incidents.systems} items={systems} value={value.systems} onChange={(next) => change({ systems: next })} />}
              </>
            )}
          </>
        );
      }}
    </InlineForm>
  );
}

/** When a level is the right one, in the words of the company. */
function LevelText({ text: words }: { readonly text: string | undefined }) {
  return words ? <p class="hint">{words}</p> : null;
}
