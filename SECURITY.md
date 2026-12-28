# Security

If you found a security issue in XGRC, please report it privately.

## Report

Email: [security@exploit.org](mailto:security@exploit.org)\
Subject: [XGRC Security] <short summary>

Please **don't** open a public issue for security reports.

## Include

- Affected version or commit
- The affected part: server, web app, a collector, `xgrc verify`, or a Terraform module
- What the attacker can achieve (impact)
- Steps to reproduce, with a proof of concept if possible
- Relevant logs and settings, without secrets

Don't send a real audit package or a copy of your database. They contain names and your open
findings. Reproduce the issue with the [evaluation setup](README.md#try-it) where you can.

If you want encrypted communication, mention it and we'll share a public key.

## Examples

These would break the [security model](docs/security.md):

- `xgrc verify` accepts a package that breaks a rule of the [evidence format](docs/evidence-format.md)
- One person alone makes a change that needs two
- A person sees or changes something that the [roles](docs/roles.md) don't allow
- A collector changes something at the source, or sends a secret
- The name of a resource gets code into a command, an issue, or a page

A person who controls the server and its signing key can write false records in the name of the
company. This is a [known limit](docs/security.md#the-server) and not a vulnerability.

## Response

We'll acknowledge your report, triage it, and coordinate disclosure. We publish security fixes.
Release notes may mention your report, unless you prefer anonymity.
