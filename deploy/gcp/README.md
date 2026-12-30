# Google Cloud collector

Use this page to connect a Google Cloud organization to XGRC, or only a part of it. The collector reads security settings and the list of resources. It can't change them. It doesn't read files, database content, secrets, logs, environment variables, or startup scripts.

## Connect an organization

You need Terraform 1.11 or later and the collector image in a registry, such as Artifact Registry. [Put the image into your registry](../../docs/installation.md#put-a-collector-image-into-your-registry) first.

1. In XGRC, create an invitation for a Google Cloud source. It downloads `invite.txt` with a code that works once and for one hour. Put it into the folder with the Terraform files, which XGRC offers on the same page. They are also in this directory.
2. Choose a project for the collector. One that has nothing else in it is best. Then describe your setup:

   ```hcl
   # terraform.tfvars
   server_url = "https://xgrc.example.com"
   image      = "europe-docker.pkg.dev/acme-tools/xgrc/collector-gcp@sha256:<digest>"
   project    = "acme-tools"
   scope      = "organizations/123456789012"
   ```

3. Run Terraform in this folder. The code comes from a variable:

   ```shell
   terraform init
   TF_VAR_invitation_code="$(cat invite.txt)" terraform apply
   ```

4. When XGRC shows the first answer, [send the source for approval](../../docs/installation.md#connect-a-source). Until somebody approves it, its answers don't count.

The collector connects within a few minutes. Terraform prints a `log_command` that shows its log. Compare the server key ID there with the one that XGRC shows. Later calls of `terraform apply` don't need the code.

When the code expires before the collector has connected, create another invitation and apply again with `invitation_number = 2`.

### Choose the scope

| `scope` | What is read | Who can set it up |
| --- | --- | --- |
| `organizations/<number>` | Every project, also new ones | Somebody who may create roles in the organization |
| `folders/<number>` | Every project below the folder. Also set `organization_id` | The same |
| `projects/<id>` | This project | An owner of the project |

If you can, use the organization. For a folder or a project, the collector can't see roles that somebody gave at a higher level, and it says so with `INHERITED_ACCESS_NOT_READ`. The answer about a project without an organization is complete.

### What Terraform creates

| Part | Purpose |
| --- | --- |
| Service account `xgrc-collector` | The identity of the collector. It has no key |
| Custom role | Exactly the permissions in the next section |
| Machine `e2-micro` with Container-Optimized OS | Runs the collector container, which reads everything every six hours. Nobody can connect to it |
| Disk of 10 GB | Holds the signing key. The collector creates the key there. Administrators of the project can also open it |
| Network | Has only this machine and no inbound firewall rule. Set `subnetwork` to use your own |
| Secret with the invitation code | Passes the code to the first start. The code is useless after that |

Terraform doesn't store the code in its state or in a plan file. The machine reads it from Secret Manager.

## Permissions

[permissions.json](permissions.json) has each permission and the reason. A test in `collector-gcp` fails when this file and the questions in the code differ.

| Permission | What the collector learns |
| --- | --- |
| `resourcemanager.projects.list`, `resourcemanager.folders.list` | The projects, folder by folder |
| `resourcemanager.projects.get`, `resourcemanager.folders.get` | Number, name, and labels of a project, and the parent of a folder |
| `resourcemanager.projects.getIamPolicy`, `resourcemanager.folders.getIamPolicy`, `resourcemanager.organizations.getIamPolicy` | Roles of everybody, private Google Accounts, and service accounts |
| `serviceusage.services.get` | Whether a project uses an API, such as Compute Engine |
| `iam.serviceAccounts.list` | The service accounts |
| `iam.serviceAccountKeys.list`, `storage.hmacKeys.list` | ID and age of their keys, without the secret parts |
| `storage.buckets.list` | The buckets and their protection, without the files in them |
| `orgpolicy.policy.get` | Whether a policy of the organization prevents public buckets |
| `compute.disks.list` | The disks and who has the key of their encryption |
| `compute.instances.list` | The number of each machine |
| `compute.networks.list`, `compute.networks.getEffectiveFirewalls`, `compute.networks.getRegionEffectiveFirewalls` | Inbound firewall rules, with those of the organization, folders, and regions |
| `cloudsql.instances.list` | Databases with their backup and network settings |
| `cloudsql.instances.get`, `cloudsql.backupRuns.list` | The moment to which each database can be restored |
| `logging.buckets.get` | How long the audit log is kept and whether it is locked, without the log itself |
| `cloudasset.assets.searchAllResources` | All other resources with type, name, location, and labels |

**Two of these permissions open more than the collector takes.** Google has no narrower ones:

- `compute.instances.list` also opens startup scripts of machines.
- `cloudasset.assets.searchAllResources` also opens the full settings of resources, such as environment variables of Cloud Run.

Each of these requests lists the wanted fields, and Google leaves the others out. But whoever takes over the machine of the collector could request them. Keep the project of the collector apart, and keep passwords in Secret Manager and out of scripts and variables.

Don't use the role `roles/viewer` as a replacement. It also contains `apikeys.keys.getKeyString`, which opens the secret part of API keys.

## Run the collector somewhere else

Leave `server_url` empty. The module then creates only the service account and the role. The collector finds its identity with [Google's usual search order](https://docs.cloud.google.com/docs/authentication/application-default-credentials):

| Place | How it gets the identity |
| --- | --- |
| Another machine or Cloud Run | Attach the service account. A machine needs the access scope `cloud-platform` |
| Google Kubernetes Engine | Workload Identity Federation for GKE |
| Your own hardware or another cloud | Workload Identity Federation. Set `GOOGLE_APPLICATION_CREDENTIALS` to the configuration file, which has no secret |

**The collector refuses a service account key.** It looks for old keys in your projects, and it shouldn't depend on one. The answer then has the reason `LONG_LIVED_KEY_REFUSED`.

### Commands

1. Connect: `enroll https://xgrc.example.com < code-file`. Never pass the code as an argument, because other processes can see it.
2. Check one full read: `once`. It ends with code 0 only when the server accepted each observation.
3. Start the collector: `run`.

| Variable | Value |
| --- | --- |
| `XGRC_KEY_FILE` | Signing key. `enroll` creates it and keeps the connection next to it. Other users must not be able to read it |
| `XGRC_GCP_SCOPES` | One or more scopes, separated by commas |
| `XGRC_INTERVAL` | Time between reads, `PT6H` by default |
| `XGRC_TRUST_CA_FILE` | Optional PEM file with your own certificate authorities. It applies to Google and to the XGRC server |
| `XGRC_HTTPS_PROXY` | Optional proxy, such as `http://proxy.example.com:3128`. It applies to both too, except for the metadata server of the machine |

## Incomplete facts

The log has one line for each fact and scope. An `incomplete` line gives the code of Google or one of these reasons:

| Reason | What to do |
| --- | --- |
| `IAM_PERMISSION_DENIED` | A permission is missing, or a deny policy blocks it. New roles need some minutes |
| `SERVICE_DISABLED` | Turn on this API in the project of the collector. Terraform does it |
| `INHERITED_ACCESS_NOT_READ` | A folder or organization at a higher level can give roles that apply here. Use the organization as the scope |
| `LOCATION_UNREACHABLE` | Google answered without some zones or regions. The next read usually has them |
| `RULE_SOURCE_UNKNOWN` | A firewall policy uses a list of addresses, and the collector doesn't read these lists. Check the rule by hand |
| `BACKUP_PLAN_NOT_READ` | The database uses enhanced backups. Their retention is in the Backup and DR service, which the collector doesn't read |
| `NO_RESTORE_POINT_YET` | The database isn't ready and has no backup. The next read has it |
| `NO_CREDENTIALS`, `LONG_LIVED_KEY_REFUSED` | See the previous section |

The collector sends what it read and marks it as incomplete. Such an answer adds assets and can show a failure, but it never proves a control.

## People

Google Cloud knows people only by their address and doesn't say whether they have a second factor. The people of your company are in Google Workspace, Cloud Identity, or another directory. Connect it as a [company directory](../directory/README.md#google-workspace), which gives their accounts, second factors, and super administrators.

This collector adds what the directory can't see:

- **Private Google Accounts.** Nobody can require a second factor for `gmail.com` addresses. The collector counts them for each project and names nobody.
- **Roles for everybody.** `allUsers` and `allAuthenticatedUsers` in a project, a folder, or the organization.
- **Service accounts.** They count as programs and don't need an owner. An owner or editor role makes one an administrator.

Members of groups aren't visible here. A private account can also use another address than `gmail.com`, and nobody can see that.

## Limits of these facts

- **Google encrypts every disk and every database.** Nobody can turn it off. These checks show what exists and who has the key, and they would fail only if Google reported something new.
- **The audit log of administrative changes is always on.** Google keeps it for 400 days in a locked place in each project. The collector reads these settings and doesn't assume them. When somebody deletes the project, its log goes too. By default, Google doesn't log who read data. The collector doesn't report that.
- **A firewall item is a rule and not a reachable machine.** A rule can be for a few machines only. Every `default` network comes with rules that open SSH and RDP, so expect these findings in young projects. A rule counts as closed when a stronger one denies the same for all machines.
- **A bucket counts as protected** when it prevents public access itself or when the organization enforces it. Signed links keep working in both cases.
- **A restore point without point-in-time recovery** is the start of the newest successful backup. Google makes backups once a day at slightly different times. The check allows 30 hours for that reason.
- **The list of other resources comes from Cloud Asset Inventory.** It can be some hours old. AlloyDB, Spanner, Firestore, and Bigtable are in the inventory, and nothing checks their backups yet.
- **API keys aren't listed.** An API key belongs to a project and not to an account. Many are public on purpose, such as those of Firebase.
- Projects of Apps Script are left out. Google creates one for each script of each person.
