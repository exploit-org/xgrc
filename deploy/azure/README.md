# Azure collector

Use this page to connect a Microsoft Entra tenant with its Azure subscriptions to XGRC. The collector reads security settings and the list of resources of all subscriptions of a Microsoft Entra tenant. It can't change them. It doesn't read files, database content, keys, logs, or user data of machines.

## Connect a tenant

You need Terraform 1.11 or later, the command-line tool of Azure, and the collector image in a registry, such as Azure Container Registry. [Put the image into your registry](../../docs/installation.md#put-a-collector-image-into-your-registry) first.

1. In XGRC, create an invitation for an Azure source. It downloads `invite.txt` with a code that works once and for one hour. Put it into the folder with the Terraform files, which XGRC offers on the same page. They are also in this directory.
2. Choose a subscription for the collector. Then describe your setup:

   ```hcl
   # terraform.tfvars
   server_url      = "https://xgrc.example.com"
   image           = "acme.azurecr.io/xgrc/collector-azure@sha256:<digest>"
   subscription_id = "11111111-1111-1111-1111-111111111111"
   ssh_public_key  = "ssh-ed25519 AAAA..."

   # When the image is in your Azure Container Registry
   registry_resource_group = "registry"
   ```

3. Sign in with `az login` and run Terraform in this folder. The code comes from a variable:

   ```shell
   terraform init
   TF_VAR_invitation_code="$(cat invite.txt)" terraform apply
   ```

4. When XGRC shows the first answer, [send the source for approval](../../docs/installation.md#connect-a-source). Until somebody approves it, its answers don't count.

The collector connects within about ten minutes. Terraform prints a `log_command` that shows its log. Compare the server key ID there with the one that XGRC shows. Later calls of `terraform apply` don't need the code.

When the code expires before the collector has connected, create another invitation and apply again with `invitation_number = 2`.

### Who can set it up

By default the role covers the whole tenant, also subscriptions that you create later. To assign it, somebody needs rights at the top of the tenant:

1. A global administrator opens **Microsoft Entra ID > Properties** and turns on **Access management for Azure resources**.
2. Run Terraform.
3. Turn the switch off again. If it stays on, the collector reports it as a finding.

If you can't do that, list the subscriptions in `subscriptions`. The collector then reads only these, and each answer says so.

The age of app secrets is in Microsoft Graph, which has rights of its own. Only a privileged role administrator can allow it. Set `read_app_secrets = false` to leave it out. Then only this fact is incomplete.

### What Terraform creates

| Part | Purpose |
| --- | --- |
| Managed identity `xgrc-collector` | The identity of the collector. It has no secret |
| Custom role | Exactly the actions in the next section |
| Machine `Standard_B1s` with Ubuntu | Runs the collector container, which reads everything every six hours |
| Disk of 4 GB | Holds the signing key. The collector creates the key there. Administrators of the subscription can also open it |
| Network with a public address | Only for outgoing connections. One rule denies everything from outside. Set `subnet_id` to use your own |
| Key vault with the invitation code | Passes the code to the first start. The code is useless after that |

Terraform doesn't store the code in its state or in a plan file. Azure doesn't create a machine without an SSH key. The network denies SSH, and nobody can use the key.

## Permissions

[permissions.json](permissions.json) has each action and the reason. A test in `collector-azure` fails when this file and the questions in the code differ.

| Action | What the collector learns |
| --- | --- |
| `Microsoft.Resources/subscriptions/read`, `Microsoft.Management/managementGroups/descendants/read` | The subscriptions, and whether one is missing |
| `Microsoft.Resources/subscriptions/providers/read` | Which parts of Azure a subscription uses |
| `Microsoft.Authorization/roleAssignments/read`, `Microsoft.Authorization/roleDefinitions/read`, `Microsoft.Authorization/denyAssignments/read` | Whether the own role covers a whole subscription, and how many accounts have a role over the whole tenant |
| `Microsoft.Resources/subscriptions/resourceGroups/read`, `Microsoft.Resources/subscriptions/resources/read` | The resources with type, name, location, and tags |
| `Microsoft.Storage/storageAccounts/read` | Public access of storage accounts and the age of their keys |
| `Microsoft.DocumentDB/databaseAccounts/read` | Network, backups, and age of the keys of Cosmos DB |
| `Microsoft.Compute/disks/read` | The disks and who has the key of their encryption |
| `Microsoft.Compute/virtualMachines/read` | The number of each machine, its size, and whether encryption at host is on |
| `Microsoft.Compute/locations/vmSizes/read` | Whether machines of a size have a temporary disk |
| `Microsoft.Network/networkSecurityGroups/read`, `Microsoft.Network/networkInterfaces/read`, `Microsoft.Network/virtualNetworks/read` | Inbound rules, and what they protect |
| `Microsoft.Network/publicIPAddresses/read`, `Microsoft.Network/networkManagers/read` | Old addresses that are open without any rule, and rules that come first |
| `Microsoft.Sql/servers/read`, `Microsoft.Sql/servers/databases/read` | The databases of Azure SQL |
| `Microsoft.Sql/servers/firewallRules/read`, `Microsoft.Sql/servers/ipv6FirewallRules/read` | Who can reach them |
| `Microsoft.Sql/servers/databases/transparentDataEncryption/read`, `Microsoft.Sql/servers/databases/backupShortTermRetentionPolicies/read` | Their encryption and how long their backups are kept |
| `Microsoft.DBforPostgreSQL/flexibleServers/read`, `Microsoft.DBforPostgreSQL/flexibleServers/firewallRules/read`, `Microsoft.DBforPostgreSQL/flexibleServers/backups/read` | The same for PostgreSQL, with the time of each backup |
| `Microsoft.DBforMySQL/flexibleServers/read`, `Microsoft.DBforMySQL/flexibleServers/firewallRules/read`, `Microsoft.DBforMySQL/flexibleServers/backups/read` | The same for MySQL |
| `Microsoft.Insights/diagnosticSettings/read` | Where the activity log goes, without the log itself |
| One `read` for each type of resource in the inventory | Azure could otherwise leave these resources out of the list without a word |

In Microsoft Graph, the permission `Application.Read.All` shows the age of app secrets. Graph never returns the secrets.

**Some of these rights open more than the collector takes.** Azure has no narrower ones:

- `Microsoft.Compute/virtualMachines/read` also opens user data and settings of extensions.
- The rights for container instances, container apps, and logic apps can also open environment variables and definitions.

The collector reads only type, name, location, and tags of these resources. But whoever takes over its machine could request more. Keep passwords in Key Vault and out of variables and scripts.

Don't use the role `Reader` as a replacement. It covers everything that ends in `/read`, and that includes rights that open keys, such as the read-only keys of Cosmos DB.

## Run the collector somewhere else

Leave `server_url` empty. The module then creates only the identity and the role. The collector gets short-lived tokens from the place where it runs:

| Place | How it gets the identity |
| --- | --- |
| Another machine in Azure | Assign the managed identity to it and set `AZURE_CLIENT_ID` |
| Container Apps or App Service | The same. Azure sets the other variables |
| Azure Kubernetes Service, or another place with an OpenID Connect provider | Workload identity. Set `AZURE_CLIENT_ID` and `AZURE_FEDERATED_TOKEN_FILE` |

There is no way to give it a client secret or a certificate.

### Commands

1. Connect: `enroll https://xgrc.example.com < code-file`. Never pass the code as an argument, because other processes can see it.
2. Check one full read: `once`. It ends with code 0 only when the server accepted each observation.
3. Start the collector: `run`.

| Variable | Value |
| --- | --- |
| `XGRC_KEY_FILE` | Signing key. `enroll` creates it and keeps the connection next to it. Other users must not be able to read it |
| `XGRC_AZURE_TENANT_ID` | ID of the tenant |
| `XGRC_AZURE_SUBSCRIPTIONS` | Optional IDs of the only subscriptions to read, separated by commas |
| `XGRC_AZURE_CLOUD` | `public` by default. `us-government` and `china` are the other clouds of Microsoft. Nobody has tried them yet |
| `XGRC_INTERVAL` | Time between reads, `PT6H` by default |
| `XGRC_TRUST_CA_FILE` | Optional PEM file with your own certificate authorities. It applies to Azure and to the XGRC server |
| `XGRC_HTTPS_PROXY` | Optional proxy, such as `http://proxy.example.com:3128`. It applies to both too, except for the metadata service of the machine |

## Incomplete facts

The log has one line for each fact. An `incomplete` line gives the code of Azure or one of these reasons:

| Reason | What to do |
| --- | --- |
| `SCOPE_NOT_PROVEN` | The role doesn't cover the top of the tenant, so nobody knows whether a subscription is missing. Assign it there or list the subscriptions |
| `SUBSCRIPTIONS_HIDDEN` | The tenant has subscriptions that the collector can't see, or a listed one doesn't exist |
| `ROLE_TOO_NARROW` | The role covers only a part of a subscription or lacks an action. Azure would answer with a shorter list, so the collector doesn't ask. New roles need up to ten minutes |
| `AuthorizationFailed`, `Authorization_RequestDenied` | A right is missing in Azure or in Microsoft Graph |
| `SECURITY_ADMIN_RULES_NOT_READ` | A Virtual Network Manager can open ports in front of all groups. Check its rules by hand |
| `NO_RESTORE_POINT_YET` | The server isn't ready and has no backup. The next read has it |
| `NO_CREDENTIALS` | The collector has no identity here. See the previous section |

The collector sends what it read and marks it as incomplete. Such an answer adds assets and can show a failure, but it never proves a control.

## People

People and programs are in Microsoft Entra. Connect it as a [company directory](../directory/README.md#microsoft-entra), which gives their accounts, second factors, and administrators. From this collector comes only the number of accounts that have a role over the whole tenant.

## Limits of these facts

- **Azure has no root account.** Elevated access comes closest: a global administrator can give themselves a role over every subscription. It should be on only for minutes.
- **Azure encrypts every managed disk, storage account, PostgreSQL, MySQL, and Cosmos DB.** Nobody can turn it off. Only Azure SQL has a switch, and the collector reads it. 
- **Local disks of machines are different.** These are temporary disks and system disks without a managed disk. [Azure encrypts them](https://learn.microsoft.com/en-us/azure/virtual-machines/disk-encryption) only on machines of version 5 or later, or with encryption at host. The check fails for older machines without it. Local NVMe disks always encrypt themselves. Machines in scale sets with uniform orchestration aren't covered.
- **The activity log is always on, and nobody can change it.** But Azure deletes it after 90 days, and an audit period is usually longer. The check passes when the log is exported. It doesn't show how long the target keeps it.
- **An old storage account without a value for anonymous access counts as open.** Microsoft's own documents disagree about the default.
- **The rule for all Azure services counts as open.** It lets in the services of every customer of Azure.
- **Firewall rules inside an Azure SQL database aren't visible,** because only the database itself shows them. SQL Managed Instance is in the inventory only.
- **Azure doesn't tell the latest restore point of Azure SQL and Cosmos DB.** For these, only the retention is checked. PostgreSQL and MySQL have one backup a day, and the check allows 36 hours.
- **A key without a known age counts as old.** Azure stores the age only since 2022.
- Groups that protect nothing are left out. Azure Firewall and load balancers that forward another port aren't read.
- IDs in Azure contain the resource group. If you move a resource, it becomes a new asset.
