# Policies

Use this page to write a policy and to get it approved and read.

Keep all policies of the company in XGRC, not only the ones about security. The built-in catalog has 10 security policies, and together
they cover all topics that XGRC looks for. No lawyer has reviewed them.

## Write and approve

1. Start with a template, an empty text, or a file. The start of XGRC writes a draft of each template by itself.
2. Fill in the blanks. **Policies > Blanks** lists the blanks of all drafts once. A draft without blanks goes to the approver by
   itself. A text with a blank such as `[[company]]` can't be sent.
3. Delete the rules that your company doesn't follow. An auditor checks what the policy says.
4. Link controls to the rules that they prove. Leave a rule without a link when nothing checks it.
5. Send the draft for approval. The approver reads the changes, and approves the draft or requests changes.

An approver can approve several drafts at once. For 30 seconds, they can select **Stop**, and nothing is in the ledger yet. Then the
server checks the text, the role, and all rules again, and publishes the policies with the time of the approval. If a check fails, the policy isn't
published, and the approver sees why.

| Rule | Reason |
| --- | --- |
| Everybody who changed the draft is an author | A small edit by a colleague doesn't make the approval independent |
| An author approves only with a reason, and only when no other approver is there | A company of one person can still work. The auditor sees the reason |
| The next review is within one year | After that date, the policy no longer counts |
| A review without changes needs an approver, but no new version | Nobody has to read the same text again |
| A retired policy doesn't return | Old references keep their meaning |

## Choose a form

| Form | Use it when | Link to controls |
| --- | --- | --- |
| Numbered rules | You want to see whether the company follows each rule | Yes, for each rule |
| Free text | You write a longer text, such as a handbook. It's Markdown, and HTML is shown as text | No |
| File | You already have a PDF or Word document of up to 10 MB | No |

Next to each rule, the page shows why it exists, how to do it, and what proves it. The instructions stay where your team keeps them, and XGRC
stores the link, its version, and the day of the last check.

When a linked control is broken, the rule is shown as not followed. Repair the control or change the policy.

The ID of a rule, such as `AC-3`, stays the same in every version. The ID of a removed rule is never used again. So a contract can
refer to `access-control#AC-3`.

## Show that the text covers its topic

A title isn't proof. Choose the topics of a security policy, such as `incident-response`. Each topic has some questions, such as "Who
leads the response?" Show for each question where the text answers it: a rule, or a sentence of the document. Until all are answered, the
control of this policy isn't proven.

XGRC suggests places by looking for typical words, and a person decides. The templates have all answers. When you delete one of these
rules, choose another place for its question.

## Let people read and confirm

Each policy says who has to read it:

| Audience | Who that is |
| --- | --- |
| Everybody | Everybody with the employee role or another one |
| Engineers | Owners of a system, and everybody who is marked as an engineer in the list of people |
| Owners | Everybody who owns something in XGRC |

Of the built-in policies, two are for everybody, two for engineers, and six for owners.

People see the policies in effect without controls, drafts, and names of approvers. Each person confirms the version that they read. When you
approve a new version, choose whether people have to confirm it again. That's needed only when a rule for them has changed.

A confirmation in the ledger has no name, only a digest. [Files and personal data](personal-data.md#forget-who-confirmed-a-policy) says how to delete the
link to the person.
