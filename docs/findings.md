# Controls and findings

Use this page to repair what is broken, or to record why it stays as it is.

A **control** is something that has to work, such as a second factor for everybody. Each control has one
or more **checks**. A check that fails for a bucket, a server, or an account is a **finding**.

## The list of a person

**Home** has everything that you have to do. The owner of something without a role finds the same list under
**My work**. The order is:

1. Running deadlines of incidents
2. Critical items
3. The earliest due date

Several items of one kind are one line, such as "Assign 6 accounts to people." The lead and the owner of
Decisions also see what others have open. XGRC doesn't send messages, so people see the list when they open it.

## Repair a finding

1. Open the finding. It says what can happen, who has to act, and by when.
2. Choose a way to repair it: a command, Terraform, or the steps in the console. Read the line below, which
   says what the repair can break.
3. Do it at the source.
4. Select **Mark as fixed**. The finding then waits for the next reading of the source.

Only the source closes a finding. The page then says **Fixed** and when the source saw it.

The names of your resources are filled in. Strangers can choose such names, and a shell could run them. So a
name with unusual characters stays out, and the command says what belongs there.

### Due dates

Each check has a severity, and the severity gives the time to repair:

| Severity | Days by default |
| --- | --- |
| Critical | 0, which is the same day |
| High | 7 |
| Medium | 14 |
| Low | 30 |

Change them under **Controls > Due dates**. Something more dangerous can't have more days. The first change needs
an approver. After that, only longer times need one.

### More time

Select **More time**, give a reason, and choose a date. XGRC offers a length that fits the severity:

| Severity | Offered |
| --- | --- |
| Critical | 3 days, 1 week |
| High | 1 week, 2 weeks, 1 month |
| Medium, low | 2 weeks, 1 month, 3 months |

You can also choose another day within one year. An approver confirms it. The control is broken for that time,
and the auditor sees the reason and the date.

## Statuses

| Status | Meaning |
| --- | --- |
| Works | A recent and complete answer shows it |
| Broken | An answer shows the opposite, or a date has passed |
| Outdated | The last good answer is too old |
| Unknown | No answer has arrived, the answer was incomplete, or nobody has recorded anything |
| Nothing to check | There is nothing that the control could protect, such as an account without databases. This isn't a success |
| Not applicable | The company recorded that the control doesn't fit there |

A control with the status Unknown says why, such as "No source," and leads to the next step. Each
control also says whether its evidence is automated, manual, or a document.

## Exceptions

A control counts for each asset of its type, in each system that is part of the audit. The lead can change that. The
decision is for the whole company, for one system, or for one asset, and an approver confirms it.

| Decision | Use it when | Effect |
| --- | --- | --- |
| Not applicable | The control doesn't fit there | It no longer counts there |
| More time (exception) | It should work, but doesn't yet | It is broken until the date |
| Attest manually | No source can see it, and somebody knows that it works | It stays unknown and is marked as a person's word. A [risk](risks.md#proof-for-the-lower-level) may count it |

The last two need an end date within one year. The control `governance.exceptions` is broken when a date is over.

An asset without a system always counts. So nobody can hide a problem by leaving an asset out of every system.

## Findings as issues

A separate program can write findings into [GitHub](../deploy/tickets-github/README.md) or
[GitLab](../deploy/tickets-gitlab/README.md) and close them after the repair. People who write code then don't
have to open XGRC.
