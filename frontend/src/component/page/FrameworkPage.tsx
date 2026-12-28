import type { ComponentChildren } from 'preact';
import { API } from '../../constant/api.ts';
import { framework, type Framework } from '../../model/api.gen.ts';
import type { Route } from '../../model/route.ts';
import { router } from '../../service/navigation.ts';
import { text } from '../../text/text.ts';
import { changeRoute, pathOf } from '../../util/route.ts';
import { array } from '../../util/schema.ts';
import { useResource } from '../../util/useResource.ts';
import { WaitingBox } from '../approval/WaitingBox.tsx';
import { Answer } from '../common/Answer.tsx';
import { Box, PageTop } from '../common/PageTop.tsx';
import { Tabs } from '../common/Tabs.tsx';
import { AuditPackage } from '../framework/AuditPackage.tsx';
import { FrameworkScope } from '../framework/FrameworkScope.tsx';
import { UseFramework } from '../framework/UseFramework.tsx';
import { Requirements } from '../framework/Requirements.tsx';
import { StatementOfApplicability } from '../framework/StatementOfApplicability.tsx';
import { MissingPage } from './MissingPage.tsx';

const FRAMEWORKS = array(framework);
const TABS = ['requirements', 'scope', 'applicability', 'package'] as const;
type TabName = (typeof TABS)[number];

/** One framework with everything that belongs only to it. */
export function FrameworkPage({ id, route }: { readonly id: string; readonly route: Route }) {
  return (
    <Answer state={useResource(API.frameworks, FRAMEWORKS)}>
      {(all) => {
        const found = all.find((item) => item.id === id);

        return found ? <Content framework={found} route={route} /> : <MissingPage />;
      }}
    </Answer>
  );
}

function Content({ framework: item, route }: { readonly framework: Framework; readonly route: Route }) {
  const words = text.frameworks;
  const { id, name, version, hasApplicabilityStatement, inUse, waiting } = item;
  const tabs = TABS.filter((tab) => tab !== 'applicability' || hasApplicabilityStatement);
  const tab = tabs.find((candidate) => candidate === route.tab) ?? 'requirements';
  const contents: Readonly<Record<TabName, () => ComponentChildren>> = {
    requirements: () => <Requirements framework={item} route={route} />,
    scope: () => <FrameworkScope framework={item} />,
    applicability: () => <StatementOfApplicability id={id} />,
    package: () => <AuditPackage framework={item} />
  };

  return (
    <>
      <PageTop title={name} name={<>{name} <span class="version">{version}</span></>} crumbs={[[words.title, pathOf('frameworks')]]} here={name} />
      {tab !== 'scope' && <WaitingBox waiting={waiting} locked />}
      {inUse && <Tabs label={name} value={tab} tabs={tabs.map((candidate) => ({ id: candidate, name: words.tabs[candidate] }))} onChange={(next) => router().open(changeRoute(route, { tab: next === 'requirements' ? '' : next, query: '', filters: {}, peek: null }))} />}
      {inUse ? contents[tab]() : <NotInUse framework={item} />}
    </>
  );
}

/** Nothing is calculated before the company starts with it. */
function NotInUse({ framework: item }: { readonly framework: Framework }) {
  return (
    <Box>
      <p>{text.frameworks.requirements(item.requirements)}</p>
      <UseFramework framework={item} />
    </Box>
  );
}
