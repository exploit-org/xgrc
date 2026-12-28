import { useState } from 'preact/hooks';
import { API } from '../../constant/api.ts';
import { incidentReceipt, namedLink } from '../../model/api.gen.ts';
import { recordAtOnce } from '../../service/application.ts';
import { openPage } from '../../service/pages.ts';
import { say } from '../../service/toast.ts';
import { text } from '../../text/text.ts';
import { toDay } from '../../util/calendar.ts';
import { checks, problemsOf } from '../../util/check.ts';
import { NOTHING_ATTACHED, toProofs, type Attached } from '../../util/proof.ts';
import { pathOf } from '../../util/route.ts';
import { array } from '../../util/schema.ts';
import { useForm } from '../../util/useForm.ts';
import { useResource } from '../../util/useResource.ts';
import { PageTop } from '../common/PageTop.tsx';
import { AreaField, Options, TextField } from '../form/Fields.tsx';
import { Form } from '../form/Form.tsx';
import { ManyOf } from '../form/ManyOf.tsx';
import { MomentField } from '../form/MomentField.tsx';
import { ProofsField } from '../form/ProofsField.tsx';

const SYSTEMS = array(namedLink);

/** @property noticedAt null for now, because the form can stay open for a while */
type Input = { readonly title: string; readonly noticedAt: string | null; readonly description: string; readonly systems: readonly string[]; readonly attached: Attached };

const EMPTY: Input = { title: '', noticedAt: null, description: '', systems: [], attached: NOTHING_ATTACHED };

/** For everybody, in ten seconds: one sentence and a button. The rest only helps. */
export function ReportIncidentPage() {
  const words = text.incidentReport;
  const check = checks(text.problem, toDay(Date.now()));
  const systems = useResource(API.incidentSystems, SYSTEMS).data ?? [];
  const form = useForm<Input>({
    name: 'incident-report',
    initial: { revision: 0, by: '', value: EMPTY },
    check: ({ title, noticedAt }) => problemsOf({ title: check.name(title), noticedAt: noticedAt !== null && Date.parse(noticedAt) > Date.now() ? text.incident.future : undefined }),
    async save({ title, noticedAt, description, systems: chosen, attached }) {
      const { id } = await recordAtOnce('POST', API.incidents, incidentReceipt, {
        title: title.trim(),
        description: description.trim() || null,
        noticedAt: noticedAt ?? new Date().toISOString(),
        systems: chosen,
        proofs: toProofs(attached)
      });

      say(words.sent);
      openPage('incidents', { id });
    },
    onCancel: () => openPage('incidents')
  });
  const { value, problems, set } = form;
  const [more, setMore] = useState(value.description !== '' || value.systems.length > 0);

  return (
    <>
      <PageTop title={text.incidents.report} crumbs={[[text.incidents.title, pathOf('incidents')]]} here={text.incidents.report} />
      <Form form={form} action={words.send}>
        <TextField label={words.what} placeholder={words.whatHint} value={value.title} problem={problems.title} onChange={(title) => set({ title })} />
        <Options
          label={words.noticed}
          value={value.noticedAt === null ? 'now' : 'earlier'}
          options={[
            ['now', words.now],
            ['earlier', words.earlier]
          ]}
          onChange={(when) => set({ noticedAt: when === 'now' ? null : new Date().toISOString() })}
        />
        {value.noticedAt !== null && <MomentField label={text.incident.moments.noticed} value={value.noticedAt} problem={problems.noticedAt} onChange={(noticedAt) => set({ noticedAt })} />}
        <ProofsField value={value.attached} links={false} onChange={(attached) => set({ attached })} />
        {more ? (
          <>
            <AreaField label={words.details} placeholder={words.detailsHint} value={value.description} onChange={(description) => set({ description })} />
            {systems.length > 0 && <ManyOf label={words.systems} items={systems} value={value.systems} onChange={(chosen) => set({ systems: chosen })} />}
          </>
        ) : (
          <button type="button" class="link quiet" onClick={() => setMore(true)}>
            {words.more}
          </button>
        )}
      </Form>
    </>
  );
}
