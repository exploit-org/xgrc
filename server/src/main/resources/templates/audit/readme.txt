XGRC AUDIT PACKAGE

Organization:       {page.organization}
Statuses are for:   {page.scope.assessedAt}
{#if page.partial}
Evidence since:     {page.scope.range.from}
{#else}
Evidence since:     the first ledger entry
{/if}
Last ledger entry:  {page.scope.head.sequence}
Server key ID:      {page.serverKeyId}

HOW TO VERIFY

1. Ask {page.organization} for the server key ID and the key IDs of its sources through another
   channel, such as a call. Do not rely on the values in this file: anyone could write them.
2. Run this command. It needs no network connection.

     xgrc verify <this package.zip> --server-key <key ID>

   Add --source-key <source ID>=<key ID> for each source. When a timestamp authority confirmed the
   checkpoints, add --tsa-ca <its certificate in PEM>.

The command checks every signature and hash, evaluates all rules again and compares the result with
the statuses in this package.

FILES

  index.html          Statuses, evidence and the records of the company. Open it in a browser or print it
  manifest.json       The signed list of files with their SHA-256, and the status of each control
  ledger.jsonl        Every ledger entry in order
  checkpoints.jsonl   Signed states of the ledger, with external timestamps when they were available
  catalog/            The exact rules behind the statuses
  profiles.json       The names of accounts
  devices.json        The serial numbers and users of computers
  names.json          The names of uploaded files
  texts.json          Private texts that are not in the ledger, such as notes about an incident
  files/              Policies that are files and uploaded files, named by their SHA-256. Present only when there are any

{#if page.partial}
Observations recorded before {page.scope.range.from} have only their hashes here. They do not count
towards the statuses, so a control can be UNKNOWN in this package and proven on the live server.

{/if}
The format is described in docs/evidence-format.md of XGRC.
