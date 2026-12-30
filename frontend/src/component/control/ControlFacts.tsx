import { API } from '../../constant/api.ts';
import { controlDetail, type ControlDetail } from '../../model/api.gen.ts';
import { recordAtOnce } from '../../service/application.ts';
import { useLead } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { partsOf } from '../../util/link-draft.ts';
import { itemPath } from '../../util/path.ts';
import { OwnerName } from '../common/Avatar.tsx';
import { Fact, Facts } from '../common/Facts.tsx';
import { Ago } from '../common/Names.tsx';
import { Reported } from '../common/Reported.tsx';
import { OwnerForm } from '../form/OwnerForm.tsx';
import { FromArea } from '../area/FromArea.tsx';
import { RequirementLinks } from '../work/RequirementLinks.tsx';
import { LinkRequirement } from './LinkRequirement.tsx';

export function ControlFacts({ control }: { readonly control: ControlDetail }) {
  const { summary, requirements, drafts, revision } = control;
  const words = text.control;
  const lead = useLead();
  const { links: suggested } = partsOf(drafts);
  const { id, owner, ownOwner, doneBy, behind, proof, lastProofAt, areaId } = summary;

  return (
    <Facts>
      <Fact
        name={text.common.owner}
        edit={lead && ((close) => <OwnerForm owner={ownOwner} onSave={(next) => recordAtOnce('PUT', itemPath(API.controls, id, 'owner'), controlDetail, { revision, owner: next })} onClose={close} />)}
      >
        <OwnerName owner={owner} asked={ownOwner !== null} /> {!ownOwner && <FromArea areaId={areaId} />}
      </Fact>
      {(doneBy || behind === 'MACHINE') && <Fact name={text.common.doneBy}>{doneBy ? <OwnerName owner={doneBy} /> : words.machine}</Fact>}
      <Fact name={words.proof}>
        {words.proofs[proof]}
        {lastProofAt && (
          <span class="dim">
            , {words.lastProof} <Ago value={lastProofAt} />
          </span>
        )}{' '}
        <Reported by={summary.reportedByApplication} />
      </Fact>
      <Fact name={words.neededFor} edit={lead && ((close) => <LinkRequirement control={control} onClose={close} />)}>{requirements.length > 0 ? <RequirementLinks items={requirements} /> : <span class="dim">{words.neededForNothing}</span>}</Fact>
      {suggested.length > 0 && (
        <Fact name={words.linkDrafts}>
          <RequirementLinks items={suggested} />
        </Fact>
      )}
    </Facts>
  );
}
