import { API } from '../../constant/api.ts';
import { systems as systemsSchema, dataSummary, type VendorDetail } from '../../model/api.gen.ts';
import { changeVendor } from '../../service/vendors.ts';
import { useMethod, useOffice } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { pathOf } from '../../util/route.ts';
import { array } from '../../util/schema.ts';
import { useResource } from '../../util/useResource.ts';
import { FromArea } from '../area/FromArea.tsx';
import { NameLinks } from '../common/NameLinks.tsx';
import { OwnerName } from '../common/Avatar.tsx';
import { Day } from '../common/Day.tsx';
import { Fact, Facts } from '../common/Facts.tsx';
import { Link } from '../common/Link.tsx';
import { Ago } from '../common/Names.tsx';
import { DayField, YesNo } from '../form/Fields.tsx';
import { DataChecks } from '../data/DataChecks.tsx';
import { DataTags, tagsOf } from '../data/DataTags.tsx';
import { MultiPicker } from '../form/MultiPicker.tsx';
import { InlineForm } from '../form/InlineForm.tsx';
import { PersonField, toInput } from '../form/PersonField.tsx';
import { ImportanceFact } from '../system/ImportanceFact.tsx';
import { TextForm } from '../system/SystemFacts.tsx';

const DATA = array(dataSummary);

export function VendorFacts({ vendor, mayChange = false }: { readonly vendor: VendorDetail; readonly mayChange?: boolean }) {
  const words = text.vendors;
  const office = useOffice();
  const method = useMethod();
  const systems = useResource(API.systems, systemsSchema).data?.systems ?? [];
  const { state, summary, importance, sources } = vendor;
  const kinds = useResource(API.data, DATA).data ?? [];
  const [read] = sources.filter(({ revokedAt, lastObservedAt }) => revokedAt === null && lastObservedAt !== null);

  return (
    <Facts>
      <Fact name={words.purpose} edit={mayChange && ((close) => <TextForm label={words.purpose} value={state.purpose} onSave={(purpose) => changeVendor(vendor, { purpose })} onClose={close} />)}>
        {state.purpose}
      </Fact>
      <Fact
        name={text.common.owner}
        edit={
          mayChange &&
          ((close) => (
            <InlineForm initial={toInput(state.owner)} check={({ name }) => (name.trim() ? undefined : text.problem.required)} onSave={(owner) => changeVendor(vendor, { owner })} onClose={close}>
              {(owner, set, problem) => <PersonField label={text.owner.who} value={owner} problem={problem} onChange={set} />}
            </InlineForm>
          ))
        }
      >
        <OwnerName owner={summary.owner} asked={summary.ownOwner !== null} /> {!summary.ownOwner && <FromArea areaId="contracts" />}
      </Fact>
      <Fact
        name={words.data}
        edit={
          mayChange &&
          ((close) => (
            <InlineForm initial={state.data} onSave={(data, reason) => changeVendor(vendor, { data, reason })} onClose={close}>
              {(data, set) => <DataChecks label={words.newVendor.data} value={data} onChange={set} />}
            </InlineForm>
          ))
        }
      >
        <DataTags data={tagsOf(state.data, method?.classes ?? [], kinds)} />
      </Fact>
      <Fact
        name={words.canChange}
        edit={
          mayChange &&
          ((close) => (
            <InlineForm initial={state.canChange} onSave={(canChange, reason) => changeVendor(vendor, { canChange, reason })} onClose={close}>
              {(canChange, set) => <YesNo label={words.newVendor.canChange} value={canChange} onChange={set} />}
            </InlineForm>
          ))
        }
      >
        {state.canChange ? text.common.yes : text.common.no}
      </Fact>
      <Fact
        name={words.stops}
        edit={
          mayChange &&
          ((close) => (
            <InlineForm initial={state.stops} onSave={(stops, reason) => changeVendor(vendor, { stops, reason })} onClose={close}>
              {(stops, set) => <MultiPicker label={words.newVendor.stops} items={systems} value={stops} onChange={set} />}
            </InlineForm>
          ))
        }
      >
        {state.stops.length > 0 ? <NameLinks page="systems" items={systems.filter(({ id }) => state.stops.includes(id))} most={6} /> : <span class="dim">{words.nothingStops}</span>}
      </Fact>
      <ImportanceFact value={importance} mayChange={mayChange} onChange={(override, reason) => changeVendor(vendor, { override, reason })} />
      {read?.lastObservedAt && (
        <Fact name={words.connected}>
          {words.connectedText}, {office ? <Link to={pathOf('sources')}>{<Ago value={read.lastObservedAt} />}</Link> : <Ago value={read.lastObservedAt} />}
        </Fact>
      )}
      {mayChange && <Fact
        name={words.since}
        edit={
          mayChange &&
          ((close) => (
            <InlineForm initial={state.usedSince ?? ''} onSave={(usedSince) => changeVendor(vendor, { usedSince: usedSince || null })} onClose={close}>
              {(usedSince, set) => <DayField label={words.since} value={usedSince} onChange={set} />}
            </InlineForm>
          ))
        }
      >
        {state.usedSince ? <Day value={state.usedSince} /> : <span class="dim">{text.common.notSaid}</span>}
      </Fact>}
      {office && mayChange && (
        <Fact
          name={words.subservice}
          edit={
            mayChange &&
            ((close) => (
              <InlineForm initial={state.subservice} onSave={(subservice) => changeVendor(vendor, { subservice })} onClose={close}>
                {(subservice, set) => (
                  <>
                    <YesNo label={words.subservice} value={subservice} onChange={set} />
                    <p class="hint">{words.subserviceHint}</p>
                  </>
                )}
              </InlineForm>
            ))
          }
        >
          {state.subservice ? text.common.yes : text.common.no}
        </Fact>
      )}
    </Facts>
  );
}
