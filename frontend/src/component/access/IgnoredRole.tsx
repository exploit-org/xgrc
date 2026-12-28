import { useUser } from '../../service/user.ts';
import { text } from '../../text/text.ts';
import { Box } from '../common/PageTop.tsx';

/** Whoever has another role audits their own work, so the role of the auditor has no effect. The person learns it here. */
export function IgnoredRole() {
  const words = text.access;
  const { auditorRoleIgnored } = useUser();

  if (!auditorRoleIgnored) return null;

  return (
    <Box tone="ask">
      <p>
        <b>{words.ignoredTitle}.</b> {words.ignored}
      </p>
    </Box>
  );
}
