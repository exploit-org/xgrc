import { API } from '../../constant/api.ts';
import { controlDetail, type Finding } from '../../model/api.gen.ts';
import { api, record } from '../../service/application.ts';
import { giveSystem } from '../../service/systems.ts';
import { say } from '../../service/toast.ts';
import { useLead } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { itemPath } from '../../util/path.ts';
import { Box } from '../common/PageTop.tsx';
import { PersonChoice, useOthers } from '../person/PersonChoice.tsx';

/** A single finding has no owner. The person gets the system, or else the control, and has to accept it. */
export function AssignForm({ finding: { systemId, systemName, controlId, owner }, onClose }: { readonly finding: Finding; onClose(): void }) {
  const words = text.people;
  const lead = useLead();
  const others = useOthers(owner?.personId ?? null);

  async function giveControl(personId: string, name: string) {
    const path = itemPath(API.controls, controlId);
    const { revision } = await api.read(path, controlDetail);

    return record('PUT', `${path}/owner`, controlDetail, { revision, owner: { personId, name } });
  }

  async function give(personId: string) {
    const name = others.find(({ id }) => id === personId)?.name ?? '';

    if (await (systemId ? giveSystem(systemId, { personId, name }, lead) : giveControl(personId, name))) say(words.handedOver);
  }

  return (
    <Box>
      <PersonChoice others={others} label={systemName ? text.finding.ownerOf(systemName) : words.handoverTo} action={text.finding.assign} hintFor={words.handoverText} onChoose={give} onClose={onClose} />
    </Box>
  );
}
