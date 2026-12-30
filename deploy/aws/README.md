# AWS collector

Use this page to connect an AWS account to XGRC. The collector reads security settings and the list of resources of one AWS account. It can't change them, and it can't read files, database content, secrets of your applications, environment variables, or user data.

## Connect an account

You need Terraform 1.11 or later and the collector image in a registry, such as Amazon ECR. [Put the image into your registry](../../docs/installation.md#put-a-collector-image-into-your-registry) first.

1. In XGRC, create an invitation for an AWS source. It downloads `invite.txt` with a code that works once and for one hour. Put it into the folder with the Terraform files, which XGRC offers on the same page. They are also in this directory.
2. Describe your account:

   ```hcl
   # terraform.tfvars
   server_url = "https://xgrc.example.com"
   image      = "123456789012.dkr.ecr.eu-west-1.amazonaws.com/xgrc/collector-aws@sha256:<digest>"
   regions    = ["eu-west-1", "us-east-1"]
   ```

3. Run Terraform in this folder. The code comes from a variable:

   ```shell
   terraform init
   TF_VAR_invitation_code="$(cat invite.txt)" terraform apply
   ```

4. When XGRC shows the first answer, [send the source for approval](../../docs/installation.md#connect-a-source). Until somebody approves it, its answers don't count.

The first start follows within a few minutes. Compare the server key ID in the log group `/xgrc/xgrc-collector` with the one that XGRC shows. Later calls of `terraform apply` don't need the code.

When the code expires before the first start succeeds, create another invitation and apply again with `invitation_number = 2`.

### What Terraform creates

| Part | Purpose |
| --- | --- |
| Role `xgrc-collector` | Reads settings with the permissions below. It can also use its own signing key |
| Resource Explorer indexes and one view | Find the resources in your regions and in `us-east-1`, where AWS keeps global ones |
| ECS task and two schedules | One connects the collector during the first hour. The other reads everything every six hours |
| EFS file system | Holds the signing key. The collector creates the key there. Administrators of the AWS account can also open it |
| Secret with the invitation code | Passes the code to the first start. The code is useless after that |
| Roles `xgrc-collector-start` and `xgrc-collector-scheduler` | Let ECS and EventBridge start this task and nothing else |

The task doesn't accept connections. Its firewall rules allow only outgoing HTTPS, the port of your server, and the file system with the key.

The module uses the default VPC of the first region. Set `subnet_ids` to use your own subnets, one in each availability zone.

### The code and the Terraform state

The code isn't in the state or in a plan file. The variable is `ephemeral`, and the secret takes it as a write-only argument. The code is in AWS Secrets Manager, and ECS passes it to the task as an environment variable. People who can read that secret or start the task can see it.

### Existing indexes

AWS allows one index in a region and one aggregator index in an account. When your account already uses Resource Explorer, `terraform apply` stops with `ConflictException`. Choose one way:

- List these regions in `existing_index_regions`. An index in the first region of `regions` must be the aggregator.
- Set `resource_explorer_view_arn` to a view in the aggregator region. The view must include tags and cover the whole account, without a filter.

## Permissions

[permissions.json](permissions.json) has each action, its resources, and the reason. A test in `collector-aws` fails when this file and the calls in the code differ.

| Action | What the collector learns |
| --- | --- |
| `iam:ListUsers` | The IAM users, with their permanent ID, creation date, and last sign-in to the console |
| `iam:GetLoginProfile` | Whether a user has a console password, without the password |
| `iam:ListMFADevices` | Whether a user has MFA |
| `iam:ListAccessKeys` | ID, status, and age of access keys, without the secret keys |
| `iam:GetAccountSummary` | Whether the root user has a password, MFA, and access keys |
| `s3:ListAllMyBuckets` | The buckets, without the files in them |
| `s3:GetAccountPublicAccessBlock` | The public access block of the whole account |
| `s3:GetBucketPublicAccessBlock` | The public access block of each bucket |
| `s3:GetBucketTagging` | The tags of each bucket. Only `Owner` and `Application` leave the collector |
| `ec2:GetEbsEncryptionByDefault` | Whether new EBS volumes are encrypted |
| `ec2:DescribeVolumes` | Whether each disk is encrypted, and which server uses it |
| `ec2:DescribeSecurityGroupRules` | Inbound firewall rules |
| `ec2:GetManagedPrefixListEntries` | Address ranges of the prefix lists in these rules |
| `rds:DescribeDBInstances` | Encryption, backup, public access, and tags of databases, and the time to which each can be restored |
| `rds:DescribeDBClusters` | The time to which each Aurora or Multi-AZ cluster can be restored |
| `cloudtrail:DescribeTrails` | The audit trails |
| `cloudtrail:GetTrailStatus` | Whether a trail is recording |
| `resource-explorer-2:GetIndex` | Whether the list of resources is complete |
| `resource-explorer-2:GetView` | Whether the view hides something |
| `resource-explorer-2:Search` | The resources with their type, name, region, and tags. A condition allows only the `ListResources` operation |

The collector also calls `sts:GetCallerIdentity` to learn the account ID. AWS allows this call without a permission.

Some answers have more fields than the collector needs, such as the master user name of a database or your other tags. The collector copies only the attributes in `catalog/facts/aws.yaml` and drops the rest before signing. It copies at most four tags: `Name`, `Owner`, `Environment`, and `Application`. Upper and lower case in a tag key don't matter.

The collector doesn't use the AWS managed policy `SecurityAudit`, because it also allows calls such as `lambda:GetFunctionConfiguration`, `ecs:Describe*`, and `ec2:Describe*`. Their answers can contain environment variables and instance user data, and teams often keep passwords there. AWS can also add actions to a managed policy at any time.

## Run the collector somewhere else

Leave `server_url` empty. The module then creates only the role, the indexes, and the view. Name who may use the role:

```hcl
# EC2 or EKS Pod Identity
trusted_services = ["ec2.amazonaws.com", "pods.eks.amazonaws.com"]

# A service account in EKS
irsa = {
  oidc_provider_arn = "arn:aws:iam::123456789012:oidc-provider/oidc.eks.eu-west-1.amazonaws.com/id/EXAMPLE"
  namespace         = "xgrc"
  service_account   = "collector-aws"
}

# A server outside AWS with an X.509 certificate
roles_anywhere = {
  trust_anchor_arn    = "arn:aws:rolesanywhere:eu-west-1:123456789012:trust-anchor/EXAMPLE"
  certificate_subject = "xgrc-collector.example.com"
}
```

Keep only the options you use. Restrict `iam:PassRole` for the role to the people who deploy the collector.

IAM Roles Anywhere exchanges a certificate for short-lived credentials, which replace an access key on the server. Create the trust anchor and a Roles Anywhere profile for this role, then add an AWS profile that runs the AWS signing helper:

```ini
[profile xgrc]
credential_process = aws_signing_helper credential-process --certificate /etc/xgrc/collector.crt --private-key /etc/xgrc/collector-tls.key --trust-anchor-arn <trust anchor> --profile-arn <profile> --role-arn <role_arn output>
```

Then start the collector with `AWS_PROFILE=xgrc`. The signing helper isn't in the container image, so this setup needs either your own image or a collector outside a container.

### Commands

1. Connect: `collector-aws enroll https://xgrc.example.com < code-file`. In a terminal, type the code after the prompt. Never pass the code as an argument, because other processes can see it.
2. Check one full read: `collector-aws once`. It ends with code 0 only when the server accepted each observation.
3. Start the collector: `collector-aws run`.

| Variable | Value |
| --- | --- |
| `XGRC_KEY_FILE` | Signing key. `enroll` creates it and keeps the connection next to it. Other users must not be able to read it |
| `XGRC_AWS_REGIONS` | Every region you use, separated by commas |
| `XGRC_AWS_VIEW_ARN` | The `view_arn` output |
| `XGRC_INTERVAL` | Time between reads, `PT6H` by default |
| `XGRC_TRUST_CA_FILE` | Optional PEM file with your own certificate authorities |
| `XGRC_HTTPS_PROXY` | Optional proxy for the XGRC server, such as `http://proxy.example.com:3128` |
| `XGRC_SERVER_URL`, `XGRC_SOURCE_ID` | Needed only without `enroll`, together with the `keygen` command |
| `XGRC_ALLOW_HTTP` | `true` allows `http://` inside a private container network. It doesn't apply to `enroll` |

`XGRC_HTTPS_PROXY` applies only to the XGRC server. Set the standard `HTTPS_PROXY` and `NO_PROXY` variables for requests to AWS. With IRSA, also set `HTTP_PROXY` to the same address: the AWS SDK takes it for the request that exchanges the service account token.

## Incomplete facts

The log has one line for each fact and scope. An `incomplete` line gives the AWS error code or one of these reasons:

| Reason | What to do |
| --- | --- |
| `INDEX_STILL_BUILDING` | Wait. AWS needs up to 36 hours to find all resources for the first time. The inventory grows in the meantime |
| `INDEX_MISSING`, `INDEX_NOT_READY` | Create the Resource Explorer index in these regions, or wait until it is active |
| `INDEX_NOT_REPLICATED` | Use a view in the region with the aggregator index |
| `VIEW_NOT_CONFIGURED` | Set `XGRC_AWS_VIEW_ARN` |
| `VIEW_HAS_FILTER`, `VIEW_WITHOUT_TAGS`, `VIEW_SCOPE_IS_NOT_THE_ACCOUNT` | Use a view of the whole account with tags and without a filter |
| `TAGS_NOT_READ` | A bucket policy denies `s3:GetBucketTagging`. The settings of the bucket are known, but its tags aren't |
| `NO_RESTORE_POINT_YET` | A database has no restore point, and AWS doesn't say why. Usually it was just created. The next read has it |
| `MAY_BE_PAUSED` | An Aurora Serverless cluster that can pause itself has a restore point from more than a day ago. Check the latest restore time in the console |
| `LIMIT_EXCEEDED` | The account has more objects than one observation can hold |
| `READ_TIMEOUT` | The read took more than 7 minutes |

The collector sends what it read and marks it as incomplete. Such an answer adds assets and can show a failure, but it never proves a control. Resources that are missing in it stay in the inventory.

## Limits of these facts

- A region that isn't in `XGRC_AWS_REGIONS` isn't read, and nothing reports it. Block unused regions with a service control policy.
- An EBS volume in use counts as a disk of its server, also when the server is stopped. A shared volume counts for every server. A volume without a server is an asset of its own.
- Instance store disks aren't EBS volumes, so they aren't checked. AWS always encrypts the ones that use NVMe. On older instance types with other disks, a server can look encrypted although this disk isn't.
- The inventory has databases, file systems, servers, functions, entry points, and repositories. Queues, keys, secrets, and networks aren't in it. Resource Explorer doesn't support some types of resources.
- A restore point shows to which moment a database can be restored. It doesn't show how long that takes or whether the restore works. Only a test does.
- AWS stops making restore points when a database is stopped. The last one still counts, because the data can't change.
- Read replicas have no entry of their own among the restore points. If AWS lists Neptune and Amazon DocumentDB clusters together with RDS, the facts include them. Amazon DocumentDB elastic clusters have an API of their own and aren't read.
- Rules for another security group aren't listed, because they contain no addresses.
- People who sign in through IAM Identity Center or another identity provider aren't IAM users and aren't listed. To list people from IAM Identity Center, connect it as a [company directory](../directory/README.md#aws-iam-identity-center).
- An IAM user counts as an open account until somebody deletes it. It can even be without a password and access keys. Somebody can add new ones at any time, and the collector can't see every kind of credential. So when a person leaves, delete the user.
- AWS doesn't say whether an IAM user is a person or a program. XGRC shows such accounts as unknown until somebody assigns them.
- The facts about passwords and access keys contain the names of IAM users. If you delete a person in XGRC, these names stay in the ledger.
