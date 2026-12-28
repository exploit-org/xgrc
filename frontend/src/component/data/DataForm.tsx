import { useState } from 'preact/hooks';
import { API } from '../../constant/api.ts';
import { dataDetail, dataSummary, type DataSummary } from '../../model/api.gen.ts';
import { recordAtOnce } from '../../service/application.ts';
import { changeData } from '../../service/data.ts';
import { text } from '../../text/text.ts';
import { isLowerClass, placesOf, type DataClasses } from '../../util/data-class.ts';
import { array } from '../../util/schema.ts';
import { useResource } from '../../util/useResource.ts';
import { Options, SelectField, TextField } from '../form/Fields.tsx';
import { InlineForm } from '../form/InlineForm.tsx';

const DATA = array(dataSummary);
const MOST_NAMES = 4;

type DataFormProps = {
  /** Without one the form adds a new kind of data. */
  readonly kind?: DataSummary;
  readonly classes: DataClasses;
  onClose(): void;
};

/** Everything about a kind of data that a company says itself. What has the data stays linked to it. */
export function DataForm({ kind, classes, onClose }: DataFormProps) {
  const words = text.assets.data;
  const [removing, setRemoving] = useState(false);
  const initial = { name: kind?.name ?? '', description: kind?.description ?? '', dataClass: kind?.dataClass ?? classes.at(-1)!.id, personal: kind?.personal ?? false };
  const isWeaker = ({ dataClass, personal }: typeof initial) => kind !== undefined && (isLowerClass(classes, kind.dataClass, dataClass) || (kind.personal && !personal));

  async function save({ name, description, ...value }: typeof initial, reason: string | null) {
    const next = { ...value, name: name.trim(), description: description.trim() || null };

    if (kind) return changeData(kind, { ...next, reason });

    return recordAtOnce('POST', API.data, dataDetail, { ...next, owner: null });
  }

  if (kind && removing) return <RemoveData kind={kind} classes={classes} onClose={onClose} />;

  return (
    <>
      <InlineForm initial={initial} check={({ name }) => (name.trim() === '' ? text.problem.required : undefined)} needsReason={isWeaker} onSave={save} onClose={onClose}>
        {(value, set, problem) => (
          <>
            <TextField label={words.name} value={value.name} problem={problem} onChange={(name) => set({ ...value, name })} />
            <TextField label={words.description} value={value.description} onChange={(description) => set({ ...value, description })} />
            <Options label={words.dataClass} value={value.dataClass} options={classes.map(({ id, name }) => [id, name])} onChange={(dataClass) => set({ ...value, dataClass })} />
            <label class="check">
              <input type="checkbox" checked={value.personal} onChange={() => set({ ...value, personal: !value.personal })} />
              <span>{words.personal}</span>
            </label>
            {kind && isWeaker(value) && <Affected kind={kind} />}
          </>
        )}
      </InlineForm>
      {kind && (
        <button type="button" class="link quiet last" onClick={() => setRemoving(true)}>
          {words.remove}
        </button>
      )}
    </>
  );
}

/** Which systems and vendors would be protected less. */
export function Affected({ kind }: { readonly kind: Pick<DataSummary, 'systems' | 'vendors'> }) {
  const places = placesOf(kind, MOST_NAMES, text.common.more);

  return places.length > 0 ? <p class="open-question">{text.assets.data.affects(places)}</p> : null;
}

/** Data in use needs another kind in its place, so no system loses what it says about itself. */
export function RemoveData({ kind, classes, onClose, onRemoved }: { readonly kind: DataSummary; readonly classes: DataClasses; onClose(): void; onRemoved?(): void }) {
  const words = text.assets.data;
  const others = (useResource(API.data, DATA).data ?? []).filter(({ id }) => id !== kind.id);
  const places = placesOf(kind, MOST_NAMES, text.common.more);
  const isUsed = places.length > 0;
  const isWeaker = (replacedBy: string) => isUsed && isLowerClass(classes, kind.dataClass, others.find(({ id }) => id === replacedBy)?.dataClass ?? kind.dataClass);

  async function remove(replacedBy: string, reason: string | null) {
    if (await changeData(kind, { closed: true, replacedBy: replacedBy || null, reason })) onRemoved?.();
  }

  return (
    <InlineForm initial="" action={words.remove} check={(id) => (isUsed && id === '' ? text.problem.choose : undefined)} needsReason={isWeaker} onSave={remove} onClose={onClose}>
      {(replacedBy, set, problem) =>
        isUsed ? (
          <SelectField label={words.replaceIn(places.join(', '))} value={replacedBy} problem={problem} empty={text.common.choose} options={others.map(({ id, name, className }) => [id, `${name} (${className})`])} onChange={set} />
        ) : (
          <p>
            <b>{kind.name}</b>
          </p>
        )
      }
    </InlineForm>
  );
}
