# Installation

Use this page to install the server for your company and to connect it with your identity provider and your sources. To try XGRC first, see [Getting started](getting-started.md).

The server needs PostgreSQL, an OpenID Connect identity provider, and a directory for the archive. It doesn't use cloud services, so the steps are the same on your own hardware and on a cloud machine.

## Install on one machine

The machine needs Docker with Compose and `openssl`. To build the images, you need the tools from the [README](../README.md#try-it). There are no published images yet.

1. Build the images with `./gradlew images`. To [install on another machine](#install-without-an-internet-connection), copy them as files.

2. Create the passwords and the signing key:

   ```shell
   cd deploy/compose
   sh setup.sh
   ```

   The script prints the server key ID. Give it to your auditor through another channel than the audit package.

3. Set the organization and the identity provider in `.env`, also the claim with the roles. The organization name can't change later, because checkpoints contain it.
4. Register the client `xgrc` in your identity provider. Use the redirect address `https://<your address>/auth/callback`, the post-logout address `https://<your address>/`, and the secret from `secrets/oidc-client-secret`. A secret needs at least 32 characters, or sessions end when the server restarts.
5. Start the server:

   ```shell
   docker compose up -d
   ```

The server listens on `127.0.0.1:8080`. Put a proxy with HTTPS in front of it. Browsers send the session cookie only over HTTPS or to `localhost`. `.env` turns on `XGRC_PROXY_ADDRESS_FORWARDING`, so the proxy has to replace the `X-Forwarded-*` headers.

`GET /q/health` answers without a sign-in, for your monitoring.

### Install without an internet connection

On the machine with the images, write them to a file, together with the one of PostgreSQL:

```shell
image=$(sed -n 's/^ *image: \(postgres:.*\)/\1/p' deploy/compose/docker-compose.yml)
docker pull "$image"
docker tag "$image" "${image%@*}"
docker save xgrc/server:0.1.0 xgrc/cli:0.1.0 "${image%@*}" | gzip > xgrc-images.tar.gz
```

Copy the file and the directory `deploy/compose` to the other machine, and load the images:

```shell
docker load --input xgrc-images.tar.gz
```

`docker-compose.yml` names the image of PostgreSQL with its digest. Docker keeps the digest of a loaded image only with the containerd image store. Without this store, remove the part from `@` on in `docker-compose.yml`. Both machines need the same processor architecture.

## Give people access

The server reads roles from the token claim in `XGRC_OIDC_ROLE_CLAIM`, such as `groups` or `realm_access/roles`.

| Value in the claim | For |
| --- | --- |
| `xgrc-admin` | People who connect sources |
| `xgrc-lead` | The person who runs the work |
| `xgrc-approver` | At least two people, so that holidays don't stop anything |
| `xgrc-auditor` | An auditor. It works only until the date that the lead sets |
| `xgrc-employee` | Every colleague |
| `xgrc-tickets` | Only the [program that writes issues](#send-findings-to-github-or-gitlab-issues), and no person |

[Roles and rights](roles.md) says what each role can do. Somebody without any of them can sign in with your provider, but sees an error.

Whoever manages your identity provider decides who gets a role, and XGRC can't prevent that. It records every change at the next sign-in of the person, and the approver and the auditor see the history.

A role that you take away stops working after one hour at most. Roles are in the token of your identity provider. When the token expires, XGRC gets a new one with the current roles, so with the default settings of Keycloak it takes 5 minutes. XGRC refuses every token older than one hour, even if your provider makes it valid for longer. The person then signs in again.

XGRC takes tokens of people only from its own client `xgrc`. AI programs have [an entrance of their own](ai.md).

A person appears in the list of people at the first sign-in, or as soon as you connect your company directory. The lead can also add somebody by email address before that. XGRC connects the two only when your identity provider says in the claim `email_verified` that the address belongs to the person.

## Connect a source

A source is an AWS account, an Azure tenant, a Google Cloud organization, an Oracle Cloud tenancy, a company directory, a GitHub organization, a GitLab group, a device management tool, a Linux host, or an [application that describes itself](applications.md). Its collector creates a signing key, and the private part stays with the collector.

1. As an administrator, open **Assets > Sources**, select **+ Source**, and choose the source. **Download invite.txt** creates an invitation. The code in it works once and for one hour.
2. Use the invitation as the page of your collector describes:

   - [AWS](../deploy/aws/README.md), [Azure](../deploy/azure/README.md), and [Google Cloud](../deploy/gcp/README.md). Terraform passes the code to the collector, which runs `enroll` at its first start.
   - [Oracle Cloud](../deploy/oci/README.md). You save the code in a private bucket. The collector reads it there and runs `enroll` at its first start.
   - [Company directory](../deploy/directory/README.md), [GitHub](../deploy/github/README.md), [GitLab](../deploy/gitlab/README.md), and [laptops](../deploy/devices/README.md). You run `enroll` once in the container.
   - [Linux](../deploy/linux/README.md). You run `enroll` once on each host, with an invitation for each.
   - [Your own application](../deploy/app/README.md). Select it under **+ Source**. It brings its own rules, and an approver reads them first.

3. Compare the server key ID that the collector prints with the one from `setup.sh`. If they differ, the collector talks to another server. Revoke the source.
4. When the first answer has arrived, select **Send for approval**. An approver sees what the source reads and approves it. Until then, statuses don't use its answers.

If the connection breaks during `enroll`, run the command again with the same code. The collector keeps its key.

Never pass the code as an argument, because other processes can see it. `enroll` reads it from standard input or from the file in `--code-file`.

### Lists that a source can't read

A source can work and still miss a list, such as the accounts of an application. XGRC then shows it in three places:

- **Assets > Sources**: the source is yellow, with each list and the reason.
- The page of the application, if it is one.
- **Home** and **My work**: one line for the source with the next step. It begins with **Complete the data of**. The owner of Technology gets it. By default, it's due in 7 days for a list of accounts, and in 14 days for anything else. The [method](risks.md#the-method) sets these days.

XGRC also notices lists without a check, missing lists, and accounts that are older than two days. As long as accounts are unread, the control **Offboarding** is unknown and an access review can't begin.

### Put a collector image into your registry

The Terraform modules take the collector image from a registry. Their machines have x86-64 processors, so build for them, also on a computer with an ARM processor. This example is for AWS. The tasks for the other clouds are `imageCollectorAzure`, `imageCollectorGcp`, and `imageCollectorOci`:

```shell
DOCKER_DEFAULT_PLATFORM=linux/amd64 ./gradlew imageCollectorAws
docker tag xgrc/collector-aws:0.1.0 <registry>/xgrc/collector-aws:0.1.0
docker push <registry>/xgrc/collector-aws:0.1.0
```

`docker push` prints the digest. The modules need it, because a tag can point to another image later.

### Register a key by hand

Use the `keygen` command of a collector only when `enroll` isn't possible:

- The server has no HTTPS address, such as in a private container network with `XGRC_ALLOW_HTTP=true`. `enroll` sends the code only over HTTPS or inside the same machine.
- Somebody has to approve the public key first, and that takes longer than an hour.

`keygen` prints the public key. An administrator registers it with `POST /v1/sources`. Then set `XGRC_SERVER_URL` and `XGRC_SOURCE_ID` for the collector. After `enroll`, these variables aren't needed.

The server has its own signing key. `setup.sh` creates it with `xgrc keygen`, a command of the `xgrc` tool and not of a collector.

## Send findings to GitHub or GitLab issues

This step is optional. A separate program can turn findings into issues in one private repository and close them after the repair. There is one program for GitHub and one for GitLab, and the server itself has no access to either.

1. In your identity provider, create a client that signs in with its own secret. Give it the role `xgrc-tickets`, which opens only the list of tickets. Its access tokens need the client ID of the server in the audience.
2. Set up the program as described in [GitHub issues](../deploy/tickets-github/README.md) or [GitLab issues](../deploy/tickets-gitlab/README.md). Use only one of them, because XGRC remembers one address for each finding.

The program refuses to write to a public repository. **If somebody makes the repository public later, the existing issues become public too, and they describe your weaknesses.** The program can't prevent or undo this. Allow only organization owners to change the visibility.

## Settings

These are the settings of the server. From `.env`, the Compose file passes the organization, the identity provider with its roles, the timestamp authority, and the settings for a proxy. To set another one, such as `XGRC_CATALOG_DIRECTORY`, add it to `environment` of the server in an override file, together with a volume for its files.

| Variable | Meaning |
| --- | --- |
| `XGRC_ORGANIZATION` | Company name in the interface, checkpoints, and packages |
| `XGRC_DATABASE_URL`, `XGRC_DATABASE_USER`, `XGRC_DATABASE_PASSWORD_FILE` | PostgreSQL connection |
| `XGRC_OIDC_ISSUER`, `XGRC_OIDC_CLIENT_ID`, `XGRC_OIDC_CLIENT_SECRET_FILE` | Identity provider |
| `XGRC_OIDC_TOKEN_ISSUER` | Optional issuer inside the tokens, when the provider has another address for browsers than for the server |
| `XGRC_OIDC_AI_ISSUER`, `XGRC_OIDC_AI_SCOPES` | Optional, for [AI programs](ai.md#entra-id): another address at which they sign people in, and what they ask for |
| `XGRC_OIDC_ROLE_CLAIM`, `XGRC_ADMIN_ROLE`, `XGRC_LEAD_ROLE`, `XGRC_APPROVER_ROLE`, `XGRC_AUDITOR_ROLE`, `XGRC_EMPLOYEE_ROLE`, `XGRC_TICKETS_ROLE` | Where roles are and what they're called |
| `XGRC_SIGNING_KEY_FILE` | Server signing key made by `xgrc keygen` |
| `XGRC_ARCHIVE_DIRECTORY` | Directory for checkpoints. Without it, they exist only in the database |
| `XGRC_CATALOG_DIRECTORY` | Optional directory with your [catalog files](catalog.md). Files that end with something else than `.yaml` or `.json` stop the start |
| `XGRC_TSA_URL` | Optional RFC 3161 timestamp authority |
| `XGRC_TRUST_CA_FILE` | Optional certificates of your own certificate authority |
| `XGRC_TLS_CERT_FILE`, `XGRC_TLS_KEY_FILE` | Optional certificate, to serve HTTPS on port 8443 |
| `XGRC_PLAIN_HTTP` | `enabled` by default. Set `redirect` or `disabled` when the server has its own certificate |
| `XGRC_PROXY_ADDRESS_FORWARDING` | Set to `true` only behind a proxy that replaces the `X-Forwarded-*` headers |
| `XGRC_TRUSTED_PROXIES` | Addresses of the proxies whose headers count. Empty means every sender |

The Compose file has four more settings: `XGRC_LISTEN` is the address on the machine, `XGRC_ARCHIVE_PATH` the directory for the archive, `XGRC_USER` the owner of the keys and the archive, and `XGRC_SERVER_IMAGE` another image of the server.

## Protect the evidence

- **Signing key.** Back up `keys/server.key` offline, because the server doesn't start with another key and the same database.
- **Archive.** Mount storage where the server can add files but nobody can delete them, such as a share with retention or a write-once bucket. If somebody rewrites the database, the checkpoints show it.
- **Timestamps.** Without a timestamp authority, everything works, and the verifier reports that no outside party confirmed the time.
- **Database.** Back it up as usual, and keep backups only as long as you need them, because they still have [deleted content](personal-data.md#copies-that-remain). The server connects as a role without superuser rights.
- **Uploaded documents.** The server reads the text of a PDF or Word file in a separate process. This process gets 256 MB of memory and stops after 20 seconds. It doesn't see any password. Leave 512 MB free next to the server, because uploads can overlap.
- **Network.** The server needs connections only to PostgreSQL, the identity provider, and the timestamp authority. Block the rest. Collectors use `/v1/enrollment`, `/v1/observations`, `/v1/account-profiles`, `/v1/device-profiles`, and `/v1/application-rules`. Keep them inside your network or behind a VPN, because anyone who reaches them can keep the server busy.
