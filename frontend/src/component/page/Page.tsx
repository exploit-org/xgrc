import type { AreaId } from '../../model/api.gen.ts';
import type { PageName, Route } from '../../model/route.ts';
import { isReader, useHasRole, useOffice, useUser, type Role } from '../../service/user.ts';
import { PASTE_KINDS } from '../../util/paste.ts';
import { NotForYou } from '../common/Answer.tsx';
import { AddAssetsPage } from './AddAssetsPage.tsx';
import { AiPage } from './AiPage.tsx';
import { ApplicationPage } from './ApplicationPage.tsx';
import { ApprovalsPage } from './ApprovalsPage.tsx';
import { AssetPage } from './AssetPage.tsx';
import { AssetsPage } from './AssetsPage.tsx';
import { CheckPolicyPage } from './CheckPolicyPage.tsx';
import { ConnectPage } from './ConnectPage.tsx';
import { ControlPage } from './ControlPage.tsx';
import { ControlsPage } from './ControlsPage.tsx';
import { DataPage } from './DataPage.tsx';
import { EditPolicyPage } from './EditPolicyPage.tsx';
import { EvidencePage } from './EvidencePage.tsx';
import { FindingPage } from './FindingPage.tsx';
import { FrameworkPage } from './FrameworkPage.tsx';
import { FrameworksPage } from './FrameworksPage.tsx';
import { GuidePage } from './GuidePage.tsx';
import { HandbookPage } from './HandbookPage.tsx';
import { HomePage } from './HomePage.tsx';
import { IncidentPage } from './IncidentPage.tsx';
import { IncidentsPage } from './IncidentsPage.tsx';
import { LinksPage } from './LinksPage.tsx';
import { MethodPage } from './MethodPage.tsx';
import { MissingPage } from './MissingPage.tsx';
import { MySystemsPage } from './MySystemsPage.tsx';
import { NewPolicyPage } from './NewPolicyPage.tsx';
import { NewReviewPage } from './NewReviewPage.tsx';
import { ReviewPage } from './ReviewPage.tsx';
import { NewRiskPage } from './NewRiskPage.tsx';
import { NewSystemPage } from './NewSystemPage.tsx';
import { NewTaskPage } from './NewTaskPage.tsx';
import { NewVendorPage } from './NewVendorPage.tsx';
import { PastePage } from './PastePage.tsx';
import { PeoplePage } from './PeoplePage.tsx';
import { PersonPage } from './PersonPage.tsx';
import { PoliciesPage } from './PoliciesPage.tsx';
import { PolicyPage } from './PolicyPage.tsx';
import { ReportIncidentPage } from './ReportIncidentPage.tsx';
import { RequirementPage } from './RequirementPage.tsx';
import { RiskPage } from './RiskPage.tsx';
import { RisksPage } from './RisksPage.tsx';
import { SessionPage } from './SessionPage.tsx';
import { SourcesPage } from './SourcesPage.tsx';
import { SystemPage } from './SystemPage.tsx';
import { TaskPage } from './TaskPage.tsx';
import { VendorPage } from './VendorPage.tsx';
import { WorkPage } from './WorkPage.tsx';

type PageProps = { readonly route: Route };

const FOR_EVERYBODY: readonly PageName[] = ['home', 'handbook', 'incidents', 'ai', 'guide', 'missing'];
const FOR_OWNERS: readonly PageName[] = [...FOR_EVERYBODY, 'work', 'approvals', 'systems', 'assets', 'vendors', 'findings', 'tasks', 'sessions', 'data', 'reviews'];
/** The server knows who looks after one of these or decides about it. Their list is for people with a role. */
const ONE_BY_ONE: readonly PageName[] = ['risks', 'controls', 'policies', 'people'];
/** Work of an area whose owner has no role. The address is the tab of a page that is otherwise for others. */
const OF_AREA: Partial<Record<PageName, Partial<Readonly<Record<string, AreaId>>>>> = { people: { accounts: 'people' }, policies: { blanks: 'security' } };
/** Everybody sees who answers for what. */
const OWNERS = 'owners';
const FOR_ADMINISTRATORS: readonly PageName[] = ['sources', 'connect', 'applications'];
/** Everybody else sees the same pages without a way to make something new. */
const ONLY_FOR: Partial<Record<PageName, Role>> = { new: 'LEAD', connect: 'ADMINISTRATOR' };

/** The page of the address. Somebody who may not see it reads that, and not another page. */
export function Page({ route }: PageProps) {
  const user = useUser();
  const isOne = ONE_BY_ONE.includes(route.page) && route.id !== '';
  const role = ONLY_FOR[route.page];
  const administers = user.roles.includes('ADMINISTRATOR') && FOR_ADMINISTRATORS.includes(route.page);
  const area = OF_AREA[route.page]?.[route.tab];
  const isOfArea = (area !== undefined && user.areas.includes(area)) || (route.page === 'people' && route.tab === OWNERS);
  const own = isOne || administers || isOfArea || (user.isOwner ? FOR_OWNERS : FOR_EVERYBODY).includes(route.page);
  const readable = isReader(user) || own ? role === undefined || user.roles.includes(role) : false;

  return readable ? <Content route={route} /> : <NotForYou />;
}

function Content({ route }: PageProps) {
  const office = useOffice();
  const administrator = useHasRole('ADMINISTRATOR');
  const { page, id, part, tab, query, rule } = route;
  const { isOwner } = useUser();

  switch (page) {
    case 'home':
      if (office) return <HomePage />;
      if (administrator) return <SourcesPage />;

      return isOwner ? <WorkPage /> : <HandbookPage id="" rule="" />;
    case 'handbook':
      return <HandbookPage id={id} rule={rule} />;
    case 'policies':
      return <PolicyPages route={route} />;
    case 'work':
      return <WorkPage />;
    case 'approvals':
      return <ApprovalsPage />;
    case 'assets':
      return id ? <AssetPage id={id} /> : <AssetsPage route={route} />;
    case 'systems':
      if (!id) return <MySystemsPage />;
      if (part === 'add') return <AddAssetsPage id={id} suggested={tab === 'suggested'} />;

      return part ? <MissingPage /> : <SystemPage id={id} />;
    case 'findings':
      return <FindingPage id={id} item={route.filters['item'] ?? ''} />;
    case 'vendors':
      return <VendorPage id={id} />;
    case 'tasks':
      return <TaskPage id={id} />;
    case 'sessions':
      return <SessionPage id={id} />;
    case 'risks':
      return id ? <RiskPage id={id} /> : <RisksPage route={route} />;
    case 'incidents':
      return <IncidentPages route={route} />;
    case 'method':
      return <MethodPage />;
    case 'frameworks':
      return id ? <FrameworkPage id={id} route={route} /> : <FrameworksPage />;
    case 'links':
      return <LinksPage />;
    case 'ai':
      return <AiPage />;
    case 'guide':
      return <GuidePage id={id} part={rule} />;
    case 'requirements':
      return <RequirementPage frameworkId={id} id={part} />;
    case 'controls':
      return id ? <ControlPage id={id} /> : <ControlsPage route={route} />;
    case 'data':
      return <DataPage id={id} />;
    case 'people':
      return id ? <PersonPage id={id} /> : <PeoplePage route={route} />;
    case 'reviews':
      return id === 'new' ? <NewReview /> : <ReviewPage id={id} route={route} />;
    case 'evidence':
      return <EvidencePage id={id} />;
    case 'connect':
      return <ConnectPage kind={id} sourceId={tab} />;
    case 'applications':
      return <ApplicationPage key={id} kind={id} />;
    case 'sources':
      return <SourcesPage />;
    case 'new':
      return <NewPage what={id} choice={query} />;
    default:
      return <MissingPage />;
  }
}

const REPORT = 'report';

function IncidentPages({ route }: PageProps) {
  const { id } = route;

  if (id === REPORT) return <ReportIncidentPage />;

  return id ? <IncidentPage id={id} /> : <IncidentsPage route={route} />;
}

function NewReview() {
  return useHasRole('LEAD') ? <NewReviewPage /> : <NotForYou />;
}

function PolicyPages({ route }: { readonly route: Route }) {
  const { id, part, rule } = route;
  const lead = useHasRole('LEAD');

  if (!id) return <PoliciesPage route={route} />;
  if (!part) return <PolicyPage id={id} rule={rule} />;
  if (!lead) return <NotForYou />;
  if (part === 'edit') return <EditPolicyPage key={id} id={id} rule={rule} />;

  return part === 'check' ? <CheckPolicyPage id={id} /> : <MissingPage />;
}

/** @param choice what the page before has already chosen, such as a template */
function NewPage({ what, choice }: { readonly what: string; readonly choice: string }) {
  switch (what) {
    case 'system':
      return <NewSystemPage name={choice} />;
    case 'risk':
      return <NewRiskPage key={choice} choice={choice} />;
    case 'vendor':
      return <NewVendorPage suggestionId={choice} />;
    case 'table': {
      const kind = PASTE_KINDS.find((item) => item === choice);

      return kind ? <PastePage kind={kind} /> : <MissingPage />;
    }
    case 'policy':
      return <NewPolicyPage key={choice} choice={choice} />;
    case 'task':
      return <NewTaskPage topic={choice} />;
    default:
      return <MissingPage />;
  }
}
