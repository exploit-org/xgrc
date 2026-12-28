# Vendors

Use this page to record the companies that you rely on, and to see what you need from each of them.

Add a vendor under **Assets > Vendors** and answer three questions:

1. Which kinds of data does it receive?
2. Can it change production, code, or the way people sign in?
3. Which systems stop without it?

The importance follows from the answers. A vendor is critical when it receives data of a critical class, when it can change
production, or when a critical system stops without it. You can set another importance by the
[same rule as for a system](systems.md#say-how-important-a-system-is).

XGRC also suggests companies that already have access: the services that you connected, and the apps in your GitHub organization.
Add the company as a vendor. Otherwise, select **Not a vendor**, and the suggestion doesn't return.

## Requirements for a vendor

| Answer | What you need |
| --- | --- |
| It receives personal data | A data protection agreement |
| It's critical, or it can change production | A current security report that somebody has read |
| A system stops without it | An outage plan: what still works, and what you do in the first hour and week |
| It's important or critical | Approval before use, and a review at least once a year |
| None of these | A place in the list |

The control `governance.vendor-register` is broken while something is missing.

This includes your cloud provider. Its report covers the buildings and the hardware, and there is no separate task for them.

## Read the security report

A report that nobody has read doesn't count. Record these things:

1. Does it cover the service that you use?
2. Is the auditor's opinion without objections?
3. Which exceptions in it matter to your company?
4. What does the vendor expect its customers to do themselves?

For each duty in the last answer, choose the control or task that covers it, or say why it doesn't concern you.

| Situation | Does the report count? |
| --- | --- |
| It doesn't cover the service that you use | No |
| SOC 2 Type 2 report or ISO 27001 certificate without objections | Yes |
| The same, but the auditor had objections | Only with a reason |
| Something weaker, such as a SOC 2 Type 1 report, a penetration test, or a questionnaire | Only with a reason |

A certificate counts until its last day. Every other report counts for one year after the end of its period.

Upload the report, or keep it yourself and record only its SHA-256. The browser calculates it from the file on your computer. Later you can
show which file was read.

Mark a vendor as a **subservice organization** when your own SOC 2 report describes its service as a part of yours.

## Stop using a vendor

Select **Offboard vendor**. An approver confirms it. Then record that the access is revoked and that the vendor has deleted the data. Until
both are true, the control `governance.vendor-exit` is broken.
