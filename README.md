# XGRC

XGRC collects evidence that the security controls of a company work, and links it to
SOC 2 and ISO 27001. Collectors read clouds, repositories, servers, and company
directories, and send signed facts to a server that you run yourself. People add what
no machine can know: policies, risks, vendors, incidents, and repeated tasks. An
auditor gets a package and verifies it offline, without access to your systems.

![A finding with the command that repairs it](docs/images/finding.png)

## What XGRC does

**Evidence.** Each fact says what was asked, when, and whether the answer was complete.
The collector signs it, and the server adds it to a ledger that only grows. A control
works only while a recent answer shows it. When a source is silent or its answer is
incomplete, the status is unknown.

**Findings.** A failed check says what can happen, who has to act, and by when. It shows
how to repair it: a command, Terraform, or the steps in the console, with the names of
your resources filled in. The finding closes when the collector sees the repair. See
[Controls and findings](docs/findings.md).

**A second person for weaker protection.** One person can make protection stronger. An exception,
a lower risk, or anything else that makes it weaker needs the approval of another person. See [Roles and rights](docs/roles.md).

**Audit package.** The package has the ledger, the rules, and the policies. The program
`xgrc verify` checks every signature and calculates every status again. See
[Check an audit package](docs/audit.md).

![The home page with everything that a person has to do](docs/images/home.png)

## Security model

- **The server has no keys to your infrastructure.** Collectors run next to the source and
  send facts to the server. The server can't connect to them or send them commands.
- **Collectors only read.** Each one has its own role with a list of permissions and the
  reason for each. It drops every field that the catalog doesn't name.
- **Changes in old evidence are visible.** A document has a signature, and an entry has
  the hash of the one before it. The server signs the state of the ledger once a day.
- **A signature isn't the truth.** It shows who sent a fact. It doesn't show that the collector
  saw the real system.

See [Security model](docs/security.md) for what an attacker gets from each part.

## State of the project

The collectors are tested with emulators and stand-ins, and the one for Keycloak with a real
Keycloak. None has run on the account of a customer yet. No licensed auditor has looked at
XGRC. It doesn't issue certificates: an auditor or a certification body does.

## Try it

You need JDK 25, Node.js 22.18+ or 24, Firefox, and Docker with Compose. On Linux, you also
need `bubblewrap`. The build runs the web app in Firefox before it packages it.

```shell
./gradlew images
cd deploy/compose
sh setup.sh
docker compose -f docker-compose.yml -f docker-compose.evaluation.yml up -d
```

Open `http://localhost:8080` and sign in as `admin` with the password `admin`. This setup
has sample accounts with known passwords, so use it on one computer only.
[Getting started](docs/getting-started.md) leads from here to the first repaired finding.

## Documentation

| Task | Guide |
| --- | --- |
| Try XGRC on your computer | [Getting started](docs/getting-started.md) |
| Decide whether to trust it | [Security model](docs/security.md) |
| Install the server and give people access | [Installation](docs/installation.md) |
| Connect a source | [AWS](deploy/aws/README.md), [Azure](deploy/azure/README.md), [Google Cloud](deploy/gcp/README.md), [Oracle Cloud](deploy/oci/README.md), [GitHub](deploy/github/README.md), [GitLab](deploy/gitlab/README.md), [Linux](deploy/linux/README.md), [company directory](deploy/directory/README.md), [laptops](deploy/devices/README.md), [your own application](deploy/app/README.md) |
| Write findings as issues | [GitHub](deploy/tickets-github/README.md), [GitLab](deploy/tickets-gitlab/README.md) |
| See who may do what | [Roles and rights](docs/roles.md) |
| Work with XGRC in the chat of your own AI | [Work through an AI](docs/ai.md) |
| Repair findings and record exceptions | [Controls and findings](docs/findings.md) |
| Describe systems and their data | [Systems](docs/systems.md) |
| Match accounts with people, and review access | [People and accounts](docs/people.md) |
| Write and approve policies | [Policies](docs/policies.md) |
| Rate risks | [Risks](docs/risks.md) |
| Check vendors | [Vendors](docs/vendors.md) |
| Plan repeated work | [Tasks](docs/tasks.md) |
| Handle an incident | [Incidents](docs/incidents.md) |
| Keep and delete files and names | [Files and personal data](docs/personal-data.md) |
| Prepare an audit | [Audit preparation](docs/audit-preparation.md) |
| Verify an audit package | [Check an audit package](docs/audit.md) |
| Let XGRC check an application that you develop | [Connect your own application](docs/applications.md) |
| Add a framework, control, or check | [Catalog](docs/catalog.md) |
| Write a collector or a verifier | [Evidence format](docs/evidence-format.md) |
| Call the server | [OpenAPI contract](openapi.yaml) |

## Development

```shell
./gradlew check
```

This builds the images and runs the tests, so Docker has to run. On macOS, the tests use
Colima. The full gate also runs the collectors against emulators and checks the documentation:

```shell
vale sync
./gradlew releaseGate
```

The [frontend README](frontend/README.md) covers the web app and shows how to run it with
sample data.

## Security

Report a vulnerability as described in [SECURITY.md](SECURITY.md).

## License

[Apache License 2.0](LICENSE.md)
