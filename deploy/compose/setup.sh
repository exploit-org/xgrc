#!/bin/sh
# Creates the secrets and the signing key once. It never replaces a file that exists.
set -eu

cd "$(dirname "$0")"
umask 077

: "${XGRC_CLI_IMAGE:=xgrc/cli:0.1.0}"
owner="$(id -u):$(id -g)"

mkdir -p keys secrets archive
# Nobody else on this machine gets into these directories, whatever the files in them allow.
chmod 700 keys secrets

for name in database-owner-password database-password; do
    if [ ! -e "secrets/$name" ]; then
        openssl rand -hex 32 | tr -d '\n' > "secrets/$name"
    fi
done

# Inside their containers, the database and Keycloak run as users of their own and have to read these files.
chmod a+r secrets/database-password
chmod a+rx create-application-role.sh
[ ! -e evaluation-realm.json ] || chmod a+r evaluation-realm.json

if [ ! -e secrets/oidc-client-secret ]; then
    openssl rand -hex 32 | tr -d '\n' > secrets/oidc-client-secret
    echo "Give this client secret to your identity provider, or replace the file: secrets/oidc-client-secret"
fi

if [ ! -e .env ]; then
    cp .env.example .env
    printf '\n# The owner of keys, secrets and archive.\nXGRC_USER=%s\n' "$owner" >> .env
fi

if [ ! -e keys/server.key ]; then
    docker run --rm --network none --user "$owner" --volume "$PWD/keys:/keys" "$XGRC_CLI_IMAGE" keygen /keys/server.key
    echo "Back up keys/server.key. Give the key ID to your auditor through another channel."
fi
