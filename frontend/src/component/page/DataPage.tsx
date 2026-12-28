import { useState } from 'preact/hooks';
import { API } from '../../constant/api.ts';
import { dataDetail, type DataDetail, type NamedLink } from '../../model/api.gen.ts';
import type { PageName } from '../../model/route.ts';
import { changeData } from '../../service/data.ts';
import { openPage } from '../../service/pages.ts';
import { useIsOwner, useLead, useMethod, useOffice } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { itemPath } from '../../util/path.ts';
import { pathOf } from '../../util/route.ts';
import { useResource } from '../../util/useResource.ts';
import { FromArea } from '../area/FromArea.tsx';
import { WaitingBox } from '../approval/WaitingBox.tsx';
import { Answer } from '../common/Answer.tsx';
import { OwnerName } from '../common/Avatar.tsx';
import { Fact, Facts, More } from '../common/Facts.tsx';
import { History } from '../common/History.tsx';
import type { IconName } from '../../constant/icons.ts';
import { Icon } from '../common/Icon.tsx';
import { Line, Lines, useFold } from '../common/Lines.tsx';
import { useLevelName } from '../common/Names.tsx';
import { Box, PageTop, Section } from '../common/PageTop.tsx';
import { DataForm, RemoveData } from '../data/DataForm.tsx';
import { OwnerForm } from '../form/OwnerForm.tsx';
import { HandOver } from '../person/HandOver.tsx';

export function DataPage({ id }: { readonly id: string }) {
  return <Answer state={useResource(itemPath(API.data, id), dataDetail)}>{(detail) => <Kind detail={detail} />}</Answer>;
}

/** One kind of data: how sensitive it is, who answers for it, and where it is. */
function Kind({ detail: { summary, history } }: { readonly detail: DataDetail }) {
  const words = text.assets.data;
  const office = useOffice();
  const lead = useLead();
  const own = useIsOwner(summary.owner);
  const method = useMethod();
  const levelName = useLevelName();
  const [editing, setEditing] = useState(false);
  const { id, name, description, className, dataClass, personal, owner, ownOwner, areaId, systems, vendors, waiting, closed } = summary;
  const importance = method?.classes.find((item) => item.id === dataClass)?.importance;
  const mayChange = lead && !waiting && !closed;
  const list = () => openPage('assets', { tab: 'data' });

  return (
    <>
      <PageTop title={name} crumbs={[office ? [text.assets.title, pathOf('assets', { tab: 'data' })] : [text.nav.work, pathOf('home')]]} here={words.crumb} lead={description}>
        {mayChange && (
          <button type="button" class="button" aria-expanded={editing} onClick={() => setEditing(!editing)}>
            {text.common.change}
          </button>
        )}
      </PageTop>
      <WaitingBox waiting={waiting} />
      {closed && (
        <Box>
          <p>{words.removed}</p>
        </Box>
      )}
      {editing && method && (
        <Box>
          <DataForm kind={summary} classes={method.classes} onClose={() => setEditing(false)} />
        </Box>
      )}
      <Facts>
        <Fact name={words.dataClass}>
          <b>{className}</b> {importance && <span class="dim">{levelName(importance)}</span>}
        </Fact>
        <Fact name={text.common.owner} edit={mayChange && ((close) => <OwnerForm owner={ownOwner} onSave={(next) => changeData(summary, { owner: next })} onClose={close} />)}>
          <OwnerName owner={owner} asked={ownOwner !== null} /> {!ownOwner && <FromArea areaId={areaId} />}
        </Fact>
        <Fact name={words.personal}>{personal ? text.common.yes : text.common.no}</Fact>
      </Facts>
      <Places title={words.systems} page="systems" icon="assets" places={systems} />
      <Places title={words.vendors} page="vendors" icon="vendor" places={vendors} />
      {own && !lead && <HandOver kind="DATA" id={id} />}
      <History changes={history} />
      {mayChange && method && (
        <More title={words.remove}>
          <RemoveData kind={summary} classes={method.classes} onClose={list} onRemoved={list} />
        </More>
      )}
    </>
  );
}

type PlacesProps = { readonly title: string; readonly page: Extract<PageName, 'systems' | 'vendors'>; readonly icon: IconName; readonly places: readonly NamedLink[] };

function Places({ title, page, icon, places }: PlacesProps) {
  const { shown, more } = useFold(places);

  if (places.length === 0) return null;

  return (
    <Section title={title} count={places.length}>
      <Lines label={title}>
        {shown.map(({ id, name }) => (
          <Line key={id} name={`${page}/${id}`} to={pathOf(page, { id })} start={<Icon name={icon} />} title={name} />
        ))}
      </Lines>
      {more}
    </Section>
  );
}
