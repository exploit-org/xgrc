# Files and personal data

Use this page to see what XGRC stores about people, and to delete files and names.

The signed ledger is permanent. Content that can be personal or secret is stored outside of it, and the ledger has only a digest. So XGRC can delete the
content, and the ledger is still valid.

| Outside the ledger, can be deleted | In the ledger, stays |
| --- | --- |
| Names, addresses, and logins from the sources | The number of the account and a digest of its name |
| Models, serial numbers, and users of laptops from a device management tool | The number of the laptop in the tool, its state, and a digest of the rest |
| Files and their names | The SHA-256 of the file, its type, and its size |
| Private texts, such as the notes of an incident or the result of a task | A digest of the text |
| Who confirmed a policy | A digest for each confirmation |
| | The names of people in decisions that they made or approved |
| | User names of AWS IAM in the facts about passwords and access keys |
| | Model and serial number of a laptop that somebody recorded, also when it only came back |

Each digest has a secret salt. Without the salt, nobody can find out whether a guessed name is the right one.

## Files

Proof can be a link or a file. XGRC accepts PDF, PNG, JPEG, Word, Excel, and plain text of up to 10 MB. It refuses files with macros or with
content from elsewhere.

XGRC refuses a text file with a known kind of key. It doesn't search pictures, PDF, Word, or Excel files, so look at them before you upload
them.

## How long content stays

| Content | Default |
| --- | --- |
| Files and results of tasks | 36 months after a newer result replaced them |
| Files and texts of an incident | 36 months after it closed |
| Names of people who left | 12 months |

Change this under **Incidents > Rules**, between 12 and 120 months, or never delete. A shorter time needs an approver. These periods are suggestions and
not law.

The server deletes content when its time is over. It keeps it longer while a record or an audit period needs it. An audit period needs it until 12 months
after its end.

### Wrong clock on the server

A clock that jumps ahead would make everything look too old. So the server deletes nothing on its own when more than 30 days have passed since it last checked its
clock. **Home** then shows **Check the clock of the server** to the lead.

- **The date is wrong:** correct the clock. The server then goes on by itself.
- **The date is right,** such as after the server was off: confirm it under **Incidents > Rules**. The server then deletes everything whose time is over.

The server also deletes nothing on its own while a record in the ledger is later than the clock. Nobody can change such a record. If a wrong clock wrote it, restore
a backup from before that.

### Put content on hold

**Put on hold** stops the deletion, such as during a dispute. A hold can be for one incident or for everything. An approver confirms its end.

## Delete something earlier

- **A file or text,** such as one with a password: open it and select **Delete**. The ledger keeps the digest, the author, and the time. The same file can't be
  uploaded again.
- **The name of somebody who left:** open the person and select **Delete name**. XGRC deletes the name, the addresses, and the logins. A later answer of the
  directory doesn't bring them back. The auditor then sees a number. If your device management tool
  still has a laptop under the address of this person, XGRC deletes its model, serial number, and address too. The laptop has no person until you
  change its user in the tool. XGRC keeps a digest of the address, so that it doesn't store the address again. Only the server can calculate this digest.

An approver confirms both.

### Forget who confirmed a policy

A command deletes the link between a person and their confirmations, and their sign-in in XGRC. The confirmations still count. `<subject>` is the ID of the person at
your identity provider:

```shell
docker compose run --rm server forget-person <subject>
```

## Copies that remain

- **Audit packages that somebody downloaded.** They have names, files, and texts.
- **Backups of the database.** Keep them only as long as you need them. After you restore one, delete the content again.
- **Free space in the files of PostgreSQL.** It keeps deleted content until it uses the space again. `VACUUM FULL` writes the tables again without it.
