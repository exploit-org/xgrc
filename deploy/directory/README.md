# Company directory collector

Use this page to connect the system that your company signs in with to XGRC. The collector lists who has an account there. It works with Keycloak, Microsoft Entra, Google Workspace, and AWS IAM Identity Center. It only reads. It can't change an account, and it never sees a password.

Run one collector for each directory. If your company has two, connect both.

| Directory | Tested against |
| --- | --- |
| Keycloak | A real Keycloak 26.8.2 in a container |
| Microsoft Entra | Stand-ins with invented people. **Not yet tested on a real tenant** |
| Google Workspace | Stand-ins with invented people. **Not yet tested on a real account** |
| AWS IAM Identity Center | Stand-ins with invented people. **Not yet tested on a real account** |

## What it reads

| About each account | Values |
| --- | --- |
| State | Open, suspended, or deleted |
| Kind | Person, guest, or program |
| Administrator and second factor | Yes or no |
| Dates | Creation and last sign-in |
| Match | The same account in another directory |

If a directory doesn't tell something, the value is `unknown`. XGRC never counts it as good.

- **Names stay out of the signed evidence.** Name, email address, and login travel separately, and XGRC can delete them. The evidence has only a fingerprint with a secret salt.
- **Nothing else about a person leaves the collector.** It drops phone numbers, addresses, birth dates, photos, and IP addresses.
- **The second factor counts where people sign in.** Somebody who signs in only through another directory needs it there. If they also have a password here, they need it here too.

## Keycloak

Each realm is a directory of its own.

1. In the realm, open **Clients** and create `xgrc-directory` with OpenID Connect.
2. Turn on **Client authentication** and **Service accounts roles**. Turn off every other flow.
3. Under **Client scopes**, add `kc-admin-api` as a default scope. Keycloak 26.8 and later accept only tokens with this scope for the administration. If your version doesn't show it, skip this step.
4. Under **Service accounts roles**, assign the client roles of `realm-management` from the table. In the `master` realm, the client with these roles is called `master-realm`.
5. Copy the secret from **Credentials** to a file.
6. To see the last sign-in, open **Realm settings > Events > User events settings**, turn on **Save events**, and set an expiration.

| Role | Why it is needed | Without it |
| --- | --- | --- |
| `view-users` | Lists people, their kinds of credentials, linked accounts, and roles. It never shows a password or a code | Nothing can be read |
| `view-clients` | Finds accounts of programs, and the client with the administrator roles | Programs are missing, and administrators are unknown |
| `view-identity-providers` | Shows which directory a linked account belongs to. Keycloak hides the secrets | The answer is incomplete if somebody has a linked account |
| `view-events` | Shows the last sign-in | The last sign-in is unknown |

| Variable | Value |
| --- | --- |
| `XGRC_DIRECTORY_PROVIDER` | `keycloak` |
| `XGRC_KEYCLOAK_URL` | Address of Keycloak, such as `https://sso.example.com`. An internal address works too |
| `XGRC_KEYCLOAK_REALM` | Name of the realm |
| `XGRC_KEYCLOAK_CLIENT_ID` | `xgrc-directory` |
| `XGRC_KEYCLOAK_CLIENT_SECRET_FILE` | File with the secret |

Good to know:

- The collector counts people as administrators if a role lets them change the realm, such as `realm-admin` or `manage-users`. The role can come from a group. It ignores the roles of your own apps.
- Keycloak doesn't mark guests. The collector leaves out the fact about them.
- A deleted account is gone at once. XGRC notices that it is missing.
- People who sign in through Entra by plain OpenID Connect or SAML get a different number there for each app. The collector then reports only the directory, and XGRC suggests the match. With the provider type **Microsoft** and a tenant ID, the match is exact.
- If somebody signs in only through a system that nobody can identify, the answer about second factors is incomplete, with the reason `SIGN_IN_ELSEWHERE`.

## Microsoft Entra

1. Create a key and a certificate:

   ```shell
   openssl req -x509 -newkey rsa:3072 -sha256 -days 365 -nodes \
     -subj "/CN=xgrc-directory" -keyout entra.key -out entra.crt
   ```

2. In the Entra admin center, open **App registrations > New registration**. Allow only accounts of your own organization, and enter no redirect URI.
3. Note the **Application (client) ID** and the **Directory (tenant) ID**.
4. Under **Certificates & secrets > Certificates**, upload `entra.crt`. Don't create a client secret.
5. Under **API permissions**, add the four **application permissions** of Microsoft Graph from the table. Remove the delegated `User.Read` that is there by default. Then select **Grant admin consent**.

| Permission | Why it is needed | Without it |
| --- | --- | --- |
| `User.Read.All` | Lists people, guests, and accounts deleted in the last 30 days | Nothing can be read |
| `RoleManagement.Read.Directory` | Shows who is an administrator | Administrators are unknown |
| `AuditLog.Read.All` | Shows the last sign-in and Microsoft's report of second factors. Both also need a P1 or P2 license | Both are unknown |
| `Domain.Read.All` | Shows which domains sign in through another system | A missing second factor stays unknown, because it could be there |

Don't grant `Directory.Read.All` or any permission with `Write`.

| Variable | Value |
| --- | --- |
| `XGRC_DIRECTORY_PROVIDER` | `entra` |
| `XGRC_ENTRA_TENANT_ID` | Directory ID. A domain name doesn't work |
| `XGRC_ENTRA_CLIENT_ID` | Application ID |
| `XGRC_ENTRA_CERTIFICATE_FILE` | `entra.crt` |
| `XGRC_ENTRA_KEY_FILE` | `entra.key`, an RSA key without a password |
| `XGRC_ENTRA_CLOUD` | Optional: `global`, `us-government`, `us-defense`, or `china`. The default is `global` |

Good to know:

- An invited guest usually has the second factor at home, where nobody can see it. The answer about guests is then incomplete. To complete it, require a second factor for guests in your own tenant with Conditional Access.
- Microsoft's report of second factors can't be limited, so it also has names and sign-in methods. The collector drops them.
- The certificate expires. Upload a new one before that, and replace both files.

## Google Workspace

1. In the Google Cloud console, choose or create a project and enable the **Admin SDK API**.
2. Under **IAM & Admin > Service Accounts**, create a service account without a project role. Then create a key of the type JSON.
3. In the Google Admin console, open **Account > Admin roles** as a super administrator. Create a role with only the privilege **Users > Read**.
4. In this role, select **Assign service accounts** and enter the address of the service account.

It can take up to 24 hours until the role works.

| Right | Why it is needed |
| --- | --- |
| **Users > Read** | Lists the accounts with their state, second factor, administrator flag, and last sign-in |

**Don't set up domain-wide delegation.** With it, the key could act for people in your company. Google's help says that [a service account can have a role of its own](https://support.google.com/a/answer/9807615). Nobody has tested yet that the list of users then works without delegation.

| Variable | Value |
| --- | --- |
| `XGRC_DIRECTORY_PROVIDER` | `google` |
| `XGRC_GOOGLE_CUSTOMER_ID` | Starts with `C`. Find it under **Account > Account settings** |
| `XGRC_GOOGLE_KEY_FILE` | The JSON key |

Good to know:

- The second factor is Google's own 2-Step Verification. If your company signs in to Google through another system, `off` is true only for Google.
- Google lists deleted accounts for 20 days.

## AWS IAM Identity Center

IAM users aren't part of it. The [collector for AWS](../aws/README.md) lists them.

1. In the AWS account that manages IAM Identity Center, create a role with the policy [`permissions-aws.json`](permissions-aws.json).
2. Let the machine of the collector use this role. Don't create an access key.

| Permission | Why it is needed | Without it |
| --- | --- | --- |
| `sso:ListInstances` | Finds the directory | Nothing can be read |
| `identitystore:ListUsers` | Lists the people | Nothing can be read |
| `sso:ListPermissionSets`, `sso:ListManagedPoliciesInPermissionSet`, `sso:ListAccountsForProvisionedPermissionSet`, `sso:ListAccountAssignments`, `identitystore:ListGroupMemberships` | Find people with `AdministratorAccess`, directly or through a group | Administrators are unknown |

Don't use the AWS policy `AWSSSODirectoryReadOnly`, because it allows more. If the directory is encrypted with your own key, also allow `kms:Decrypt` for this key.

| Variable | Value |
| --- | --- |
| `XGRC_DIRECTORY_PROVIDER` | `aws` |
| `XGRC_AWS_REGION` | Region of IAM Identity Center |
| `XGRC_AWS_INSTANCE_ARN` | Needed only if the role sees several instances |

Good to know:

- **AWS doesn't tell the second factor or the last sign-in.** The answer about second factors is always incomplete.
- For everybody without `AdministratorAccess`, the value is `unknown`, because other policies can give as much access.
- If people come from another directory, connect that one too. The number that AWS has for a person can differ from the one in the other directory. XGRC only suggests the match.
- `XGRC_HTTPS_PROXY` and `XGRC_TRUST_CA_FILE` apply only to the XGRC server here. For AWS, set `HTTPS_PROXY`.

## Connect and start

Build the image from the repository root:

```shell
./gradlew :collector-directory:installDist
docker build -f collector-directory/src/main/docker/Dockerfile.jvm -t xgrc-collector-directory .
```

The container runs as user 185. Give it a directory with its files. This example is for Keycloak:

```shell
sudo install -d -o 185 -g 0 -m 700 /etc/xgrc
sudo install -o 185 -g 0 -m 400 keycloak-secret /etc/xgrc/keycloak-secret
```

Write the settings of your directory to `/etc/xgrc/collector-keycloak.env`:

```text
XGRC_KEY_FILE=/etc/xgrc/collector-keycloak.key
XGRC_DIRECTORY_PROVIDER=keycloak
XGRC_KEYCLOAK_URL=https://sso.example.com
XGRC_KEYCLOAK_REALM=main
XGRC_KEYCLOAK_CLIENT_ID=xgrc-directory
XGRC_KEYCLOAK_CLIENT_SECRET_FILE=/etc/xgrc/keycloak-secret
```

Create an invitation for a directory in XGRC and save it as `invite.txt`. Then connect the collector:

```shell
sudo docker run --rm -i -v /etc/xgrc:/etc/xgrc --env-file /etc/xgrc/collector-keycloak.env \
  xgrc-collector-directory enroll https://xgrc.example.com < invite.txt
```

At the end it prints the key ID of the server. Compare this ID with the one that XGRC shows. Then start the collector:

```shell
sudo docker run -d --name xgrc-collector-keycloak --restart unless-stopped \
  --read-only --tmpfs /tmp --cap-drop ALL --security-opt no-new-privileges \
  -v /etc/xgrc:/etc/xgrc:ro --env-file /etc/xgrc/collector-keycloak.env \
  xgrc-collector-directory
```

To read only once, add `once` at the end. The exit code is 0 when everything arrived.

After the first answer, [send the source for approval](../../docs/installation.md#connect-a-source). Until somebody approves it, its answers don't count.

| Variable | Value |
| --- | --- |
| `XGRC_KEY_FILE` | The collector's own signing key. The server address and the source ID are kept next to it |
| `XGRC_TRUST_CA_FILE` | Optional PEM file with a private certificate authority. It applies to the directory and to the XGRC server |
| `XGRC_HTTPS_PROXY` | Optional proxy, such as `http://proxy.example.com:3128`. It applies to both too |
| `XGRC_INTERVAL` | Time between two reads. The default is `PT6H` |

**Protect the signing key.** Whoever has it can work out the salts, and then check a guessed name against the evidence.

## If something is missing

The log has the reason. It never has a name, an address, or a token.

| Reason | What to do |
| --- | --- |
| `SIGN_IN_FAILED` | Check the client ID and the secret, certificate, or key |
| `ADMIN_SCOPE_MISSING` | Keycloak: add the client scope `kc-admin-api` |
| `HTTP_403` | A role or permission is missing, or its consent. With Google, it may not work yet |
| `LICENCE_MISSING` | Entra: the tenant has no P1 or P2 license |
| `CERTIFICATE_EXPIRED`, `CERTIFICATE_INVALID` | Entra: upload a new certificate, or use the key that belongs to it |
| `KEY_FILE_INVALID` | Google: use the JSON key as Google created it |
| `INSTANCE_NOT_FOUND`, `SEVERAL_INSTANCES` | AWS: check the region, or set `XGRC_AWS_INSTANCE_ARN` |
| `SECOND_FACTOR_UNKNOWN` | The directory doesn't tell the second factor of somebody |
| `SIGN_IN_ELSEWHERE` | Somebody signs in through another system. Connect it too |
| `ACCOUNT_KIND_UNKNOWN` | Entra: an old account has no user type. Set it to member or guest |
| `LIST_KEEPS_CHANGING`, `READ_TIMEOUT` | The next read usually works |

"Names not stored" in the log means that the evidence arrived and the names didn't. XGRC then shows the accounts without new names. The collector sends the names again with the next read, and the exit code of `once` is 1.
