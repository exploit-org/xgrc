import type { PolicyTemplate } from '../../model/api.gen.ts';
import { openPage } from '../../service/pages.ts';
import { createPolicy } from '../../service/policies.ts';
import { useLead, useMyself, useUser } from '../../service/user.ts';
import { COMPANY_PLACE } from '../../text/questions.ts';
import { text } from '../../text/text.ts';
import { fillPlaces } from '../../util/policy-places.ts';
import { pathOf } from '../../util/route.ts';
import { useAction } from '../../util/useAction.ts';
import { PageTop } from '../common/PageTop.tsx';
import { FormFailure } from '../form/Form.tsx';
import { PolicyBodyView } from './PolicyBodyView.tsx';

/** A template as the finished text. The company name is known, and the editor asks for the rest. */
export function TemplateView({ template }: { readonly template: PolicyTemplate }) {
  const words = text.policyForm;
  const lead = useLead();
  const owner = useMyself();
  const { organization } = useUser();
  const action = useAction();
  const content = fillPlaces(template.text, { [COMPANY_PLACE]: organization });
  const { title, purpose, scope } = content;

  const use = () =>
    action.run(async () => {
      const { id } = await createPolicy({ text: content, owner });

      openPage('policies', { id, part: 'edit' });
    });

  return (
    <>
      <PageTop title={title} crumbs={[[text.policies.title, pathOf('policies')]]} here={words.template} lead={template.summary}>
        {lead && (
          <button type="button" class="button button-main" disabled={action.busy} onClick={() => void use()}>
            {words.useTemplate}
          </button>
        )}
      </PageTop>
      <FormFailure failure={action.failure} />
      {purpose && <p class="purpose">{purpose}</p>}
      {scope && (
        <p class="dim">
          {text.policies.scope}: {scope}
        </p>
      )}
      <PolicyBodyView text={content} />
    </>
  );
}
