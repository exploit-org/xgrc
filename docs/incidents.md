# Incidents

Use this page when something went wrong. It leads from the report to the last improvement.

Everybody who can sign in can select **Report an incident**. A title and the time when somebody noticed it are enough. A false alarm has no
consequence for the person who reported it.

| State | What it means | What comes next |
| --- | --- | --- |
| New report | Nobody has assessed it | The lead records whether it's an incident, and why |
| Not an incident | Somebody dismissed it and gave a reason | Nothing. The auditor sees the list |
| Open | It has a severity and a lead | Contain it, tell the people who must know, and get everything working again |
| Recovered | It's contained, and everything works again | Find the cause and plan improvements |
| Closed | Nothing is missing | The improvements go on as tasks |

## Assess

The lead assesses a report within three days. By then, somebody also has to say whether personal data is affected.

To dismiss a report, one person is enough only when personal data isn't affected and no affected system is critical or unrated. In every other
case, and when the report was already an incident, an approver confirms it.

## Tell people in time

A notification duty has a recipient, a period, and the event that starts it. Find the duties under **Incidents > Rules**. There are presets
for GDPR, NIS2, HIPAA, and contracts with customers. At the start, the ones for GDPR are on, and the others are off. Add one for each contract that has its own
period.

Most periods start when the company is reasonably certain that data is affected. This time has its own field, because it's often later than the time when
somebody noticed the problem.

When you told somebody, add the proof. To tell nobody, give a reason, and an approver confirms it.

XGRC counts the time and shows what is missing. It doesn't know your role under a law, and it never says that you don't have to report. Check the
duties with a lawyer.

## Close

An incident can close when all of this is recorded:

- When it was contained, and when the service was back if it had stopped
- The cause, or that nobody found it
- What the company learned
- Improvements with an owner and a date, or the reason why none is needed
- Whether personal data was affected
- A decision for each notification duty

It closes before the improvements are done, so that people don't avoid planning them. For the time after an improvement, you can choose a
day to check whether it worked. The check is then in your list.

Close it within 30 days after the recovery. Without a recovery, the limit is 90 days after somebody noticed the incident. After that, the control
`incidents.closed` is broken.

## Times

| Name | From | To |
| --- | --- | --- |
| Time to detect | It began | Somebody noticed it |
| Time to contain | Somebody noticed it | It was contained |
| Time to recover (MTTR) | Somebody noticed it | Everything worked again |
| Outage | The service stopped | Everything worked again |

Below ten closed incidents, the page doesn't show a median, because a median of three incidents says nothing.

## Confirm the list

A period without incidents isn't a gap in the audit, but somebody has to confirm it. At least once a year, the lead selects **Confirm a period**. XGRC counts
the reports, the dismissed reports, the incidents, and the days without data from the sources. The verifier counts them again.

XGRC can't find an incident that nobody reported. It checks times and completeness, and not whether an entry is true.
