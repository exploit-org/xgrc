#!/bin/sh
# Runs once, when the database is empty. The server gets its own database and no superuser rights.
set -eu

# On a line of its own, so that a file that cannot be read stops the script.
password="$(cat /run/secrets/database-password)"

psql --set=ON_ERROR_STOP=1 --username="$POSTGRES_USER" --dbname=postgres --set=password="$password" <<'SQL'
CREATE ROLE xgrc LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE PASSWORD :'password';
CREATE DATABASE xgrc OWNER xgrc;
SQL
