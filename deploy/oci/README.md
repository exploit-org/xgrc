# Oracle Cloud collector

Use this page to connect an Oracle Cloud tenancy to XGRC. The collector reads security settings, people, and the list of resources of a whole tenancy. That includes every compartment and region. It can't change them. It doesn't read files, database content, secrets, logs, or passwords.

## Connect a tenancy

You need Terraform 1.5 or later, the command-line tool of Oracle Cloud, and the collector image in a registry. [Put the image into your registry](../../docs/installation.md#put-a-collector-image-into-your-registry) first. The registry must give the image without a sign-in, such as a public repository in Container Registry. The image has no secrets.

1. In XGRC, create an invitation for an Oracle Cloud source. It downloads `invite.txt` with a code that works once and for one hour. Put it into the folder with the Terraform files, which XGRC offers on the same page. They are also in this directory.
2. Choose a compartment for the collector. One that has nothing else in it is best. Then describe your setup:

   ```hcl
   # terraform.tfvars
   server_url     = "https://xgrc.example.com"
   image          = "fra.ocir.io/acme/xgrc/collector-oci@sha256:<digest>"
   tenancy_id     = "ocid1.tenancy.oc1..<tenancy>"
   home_region    = "eu-frankfurt-1"
   compartment_id = "ocid1.compartment.oc1..<compartment>"
   ```

3. As an administrator of the tenancy, run Terraform in this folder. Then pass the code to the machine:

   ```shell
   terraform init
   terraform apply
   oci os object put --bucket-name xgrc-collector-invitation --name code --force --file invite.txt
   ```

4. When XGRC shows the first answer, [send the source for approval](../../docs/installation.md#connect-a-source). Until somebody approves it, its answers don't count.

The collector connects within a few minutes. Terraform prints a `log_command` that shows its log. Compare the server key ID there with the one that XGRC shows.

When the code expires before the collector has connected, create another invitation and repeat only the last command.

### What Terraform creates

| Part | Purpose |
| --- | --- |
| Dynamic group `xgrc-collector` | The identity of the collector. It has no key, because the machine gets tokens that expire |
| Policy | Exactly the rights in the next section, and the right to read the bucket with the code |
| Machine with 1 OCPU and 4 GB | Runs the collector container, which reads everything every six hours. Nobody can connect to it |
| Volume of 50 GB | Holds the signing key. The collector creates the key there. Administrators of the compartment can also open it |
| Network | Has only this machine and no inbound rule. Set `subnet_id` to use your own |
| Private bucket `xgrc-collector-invitation` | Passes the code to the first start. The code is useless after that |

The code never goes through Terraform, which would keep it in its state.

## Rights

[permissions.json](permissions.json) has each right and the reason. A test in `collector-oci` fails when this file and the questions in the code differ.

| Right | What the collector learns |
| --- | --- |
| `inspect tenancies`, `inspect compartments` | The regions and compartments of the tenancy |
| `inspect domains`, `inspect groups` | The identity domains, and who is in the group `Administrators` |
| `read users` | People and programs, their second factor, and the age of their keys and tokens |
| `inspect credentials` | The age of SMTP credentials |
| `read buckets` | Whether a bucket is public and which links to it exist, without the files in it |
| `inspect volumes`, `inspect volume-attachments` | The disks, who has the key of their encryption, and which machine uses them |
| `inspect autonomous-databases`, `inspect autonomous-backups` | Encryption, allowed addresses, and backups of Autonomous Database |
| `inspect databases`, `inspect db-systems` | The same for Base Database Service |
| `read mysql-instances`, `inspect mysql-backups` | The same for MySQL HeatWave |
| `read postgres-db-systems`, `inspect postgres-backups` | The same for OCI Database with PostgreSQL |
| `inspect security-lists`, `inspect subnets` | Inbound rules, and the networks that use them |
| `use network-security-groups` | Inbound rules of network security groups. A condition limits it to the two permissions that only read |
| `read instances` | The list of machines |
| `inspect` for 11 other types | The list of tables, caches, file systems, functions, clusters, containers, load balancers, gateways, DNS zones, and image repositories |

**Three of these rights open more than the collector takes.** Oracle has no narrower ones:

- `read instances` also opens the startup scripts of machines.
- `read mysql-instances` and `read postgres-db-systems` also open the login of the database administrator, without the password.
- `read users` also opens public keys.

The collector skips these fields while it reads an answer. But whoever takes over its machine could request them. Keep its compartment apart, and keep passwords in OCI Vault and out of scripts.

Don't use `read all-resources` as a replacement. It also opens files in buckets.

## Run the collector somewhere else

Leave `server_url` empty and set `matching_rule`. The module then creates only the group and the policy. The collector takes its identity from the place where it runs:

| Place | `matching_rule` |
| --- | --- |
| A machine of yours in Oracle Cloud | `ALL {instance.id = '<OCID of the machine>'}` |
| A container instance | `ALL {resource.type = 'computecontainerinstance', resource.compartment.id = '<OCID of the compartment>'}` |

**The collector has no setting for the API key of a user.** It looks for old keys in your tenancy, and it shouldn't depend on one. So it can't run outside of Oracle Cloud.

### Commands

1. Connect: `enroll https://xgrc.example.com < invite.txt`. Never pass the code as an argument, because other processes can see it.
2. Check one full read: `once`. It ends with code 0 only when the server accepted each observation.
3. Start the collector: `run`.

| Variable | Value |
| --- | --- |
| `XGRC_KEY_FILE` | Signing key. `enroll` creates it and keeps the connection next to it. Other users must not be able to read it |
| `XGRC_OCI_TENANCY` | OCID of the tenancy |
| `XGRC_OCI_HOME_REGION` | Its home region, such as `eu-frankfurt-1`. The collector finds the other regions itself |
| `XGRC_INTERVAL` | Time between reads, `PT6H` by default |
| `XGRC_TRUST_CA_FILE` | Optional PEM file with your own certificate authorities. It applies to Oracle and to the XGRC server |
| `XGRC_HTTPS_PROXY` | Optional proxy, such as `http://proxy.example.com:3128`. It applies to both too, except for the metadata service of the machine |

## Incomplete facts

The log has one line for each fact. An `incomplete` line gives the code of Oracle or one of these reasons:

| Reason | What to do |
| --- | --- |
| `NotAuthorizedOrNotFound` | A right is missing, or a deny policy blocks it. New policies need some minutes |
| `DOMAINS_NOT_READ` | The right `inspect domains` is missing in some compartment. Its people could be missing |
| `COMPARTMENTS_HIDDEN` | The list of compartments has a gap. The policy must be in the root compartment |
| `REGION_NOT_READY` | Oracle is still preparing a new region. The next read usually has it |
| `LIST_NOT_WHOLE` | People changed during the read. The next read usually has them all |
| `RETENTION_NOT_TOLD` | Oracle doesn't say how long it keeps the backups of an Autonomous Database. Look it up by hand |
| `NO_RESTORE_POINT_YET` | The database is new, or a list of backups is missing. The next read usually has it |
| `NO_CREDENTIALS` | The machine has no identity. Check `matching_rule` |

The collector sends what it read and marks it as incomplete. Such an answer adds assets and can show a failure, but it never proves a control.

## People

Oracle Cloud has its own people, like AWS. The collector reads each identity domain and gives names and email addresses to XGRC apart from the signed evidence.

- **A second factor counts per person.** The collector doesn't read whether a policy requires one. A federated person has the second factor in another directory. Connect that one as a [company directory](../directory/README.md).
- **An administrator** is a member of the group `Administrators` in the default domain. Everybody else stays unknown, because a policy can give the same rights to others and the collector doesn't read policies.
- **Oracle has no root user.** The check about the root account has no counterpart here.

## Limits of these facts

- **Oracle encrypts every volume and every database.** An answer has a key only when it's one of yours. Otherwise the collector reports a key of Oracle, which is Oracle's promise and not a measurement.
- **The audit log is always on.** Oracle keeps it for 365 days in all regions, and nobody can change that. The collector only lists the regions, because a right to read the settings doesn't exist.
- **A rule is not a reachable machine.** Each new network has a default list that opens SSH. It counts as open only when a network with a way in from the internet uses it. A network security group always counts.
- **A link to a whole bucket counts as public.** Oracle's name for it is pre-authenticated request. A link to one file doesn't count.
- **A MySQL or PostgreSQL database never counts as public,** because it has only private addresses. A load balancer in front of it isn't checked.
- **An Always Free database counts as a database without backups.** Oracle makes some but can't restore them.
- **The network of a dedicated Autonomous Database is unknown,** and so is that of a database on Exadata.
- **OpenSearch clusters and network load balancers aren't listed,** because the names of their rights aren't documented.
- **A very large tenancy can take too long.** The collector reads each compartment in each region and stops after nine minutes. The answer is then incomplete with the reason `READ_TIMEOUT`.
