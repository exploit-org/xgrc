import { DEVELOPER_GUIDE } from '../../constant/guides.ts';
import type { Source } from '../../model/api.gen.ts';
import { useHasRole } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { guideOf, pathOfGuide } from '../../util/guide.ts';
import { explainGap, isWithoutRules } from '../../util/problem.ts';
import { pathOf } from '../../util/route.ts';
import { nameOfScope } from '../../util/scope.ts';
import { Link } from '../common/Link.tsx';
import { nameOfSource } from '../common/Names.tsx';
import { Box } from '../common/PageTop.tsx';

type SourceGapsProps = { readonly source: Source; /** The rules are on the same page. */ readonly withRules?: boolean };

/** What a source could not read, also when no check needs it. Otherwise a list that nobody reads would look fine. */
export function SourceGaps({ source, withRules = false }: SourceGapsProps) {
  const { reasons, gaps } = text.sources;

  if (source.gaps.length === 0) return null;

  return (
    <Box tone="ask">
      <b>{gaps(nameOfSource(source))}</b>
      <ul class="plain">
        {source.gaps.map((gap) => (
          <li key={`${gap.title}/${gap.scope}`}>{explainGap(gap, reasons, (scope) => nameOfScope(source, scope))}</li>
        ))}
      </ul>
      {isWithoutRules(source) && !withRules ? <Link to={pathOf('applications', { id: source.kind })}>{text.applications.open}</Link> : <Guide source={source} />}
    </Box>
  );
}

/** The developer of an application corrects it. For everything else, the guide has all that the collector needs. */
function Guide({ source: { kind, application } }: { readonly source: Source }) {
  const administrator = useHasRole('ADMINISTRATOR');
  const name = guideOf(kind);

  if (application) return <Link to={pathOfGuide(DEVELOPER_GUIDE)}>{text.connect.forDeveloper}</Link>;

  return administrator && name ? <Link to={pathOfGuide({ name })}>{text.connect.guide}</Link> : null;
}
