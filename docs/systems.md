# Systems

Use this page to group what the collectors found, and to say how important each group is.

An **asset** is one thing, such as a database, a bucket, a repository, or a server. Collectors find assets.
A **system** is everything that does one job together and has one owner, such as "Billing." The control
`governance.asset-inventory` is broken while an asset belongs to no system or a system has no importance.

## Put assets into a system

Create a system under **Assets**, and then add assets to it. A system has rules that select its assets. When
several rules match an asset, the first one in this table applies:

| Rule | What it selects |
| --- | --- |
| One asset | The asset with this ID |
| Tag | Assets with this `Application` tag in the cloud |
| Start of the name | Assets of one source with a name that starts with the text. The longest text applies |
| Whole source | Everything else that the source reports |

New assets join a system on their own when a rule matches.

### One asset, several sources

XGRC joins the reports of several sources only when an exact ID is the same, such as the ID of a virtual machine. A
similar name is never enough. If two reports were joined by mistake, open the asset and select **Split into two
assets**.

When sources disagree, the worse answer counts. An asset leaves the inventory when the sources no longer report it, or
when somebody retires it. Its history stays.

## Say how important a system is

The importance comes from these two answers. The higher one counts:

1. Which kinds of data does it hold?
2. After what time does an outage cause serious harm?

| Importance | Because of the outage | Because of the data |
| --- | --- | --- |
| Critical | Serious harm within 1 day | A class such as Restricted |
| Important | Serious harm within 3 days | A class such as Confidential |
| Basic | Later | A class such as Public or Internal |

A system with customer data is critical, even when nobody notices that it's down. Without an answer to the second
question, the system isn't rated, unless its data already makes it critical.

Use the importance to see what to repair first. It never turns a check off.

You can set another importance and say why. The auditor sees the reason. A lower one ends when the calculated importance
rises, such as when the data gets a more sensitive class. Then two people have to decide again.

The owner checks the answers by accepting the system. When the owner gave these answers, an approver confirms them. The
same happens when that person gets the area Technology later. Until then, the system counts as not rated.

## Kinds of data

A kind of data has a class, an owner, and a mark for personal data. Systems and vendors use the same list, so you
classify each kind once. Find it under **Assets > Data**.

| Kind at the start | Class | Personal |
| --- | --- | --- |
| Customer data | Restricted | Yes |
| Employee data | Restricted | Yes |
| Payment data | Restricted | Yes |
| Credentials | Restricted | No |
| Source code | Confidential | No |
| Internal documents | Internal | No |
| Public information | Public | No |

The owner of the data answers for its class. The owner of a system answers for the protection of that system.

You can rename, add, reorder, and remove classes and kinds. A new name appears everywhere at once.

- Before you remove a class, give its data another class. Before you remove a kind, move its systems and vendors to
  another one. One proposal can do both.
- The ID of a removed class is never used again, because old records would get another meaning.

## If a system stops

These answers replace a separate business impact analysis:

| Question | Name | What it decides |
| --- | --- | --- |
| Who notices first? | | Whom an outage affects |
| After what time is there serious harm, and what is harmed? | MTD | The importance |
| How fast must it be back? | RTO | The limit for outages and restore tests. It can't be longer than the MTD |
| How much new data may be lost? | RPO | The limit for the age of the newest restore point |
| Which systems does it need? | | These have to be back at least as fast |

XGRC compares the targets with the last restore test, the last outage, and the newest restore point of each database
that a source reports. An outage counts from the moment the service stopped, and not from the moment somebody
noticed.

A backup proves that a restore is possible. Only a restore test or an incident shows how long it takes. An incident
replaces the yearly test only when data was restored in it. Repeat the test and confirm the answers within a
year.

Longer targets need an approver.

## Leave a system out of the audit

Give a reason, and an approver confirms it. The auditor sees the reason. The controls no longer count for the assets of
this system.
