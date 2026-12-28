#!/bin/sh
# Runs once, when the database is empty. The server gets its own database and no superuser rights.
set -eu

psql --set=ON_ERROR_STOP=1 --username="$POSTGRES_USER" --dbname=postgres \
    --set=password="$(cat /run/secrets/database-password)" <<'SQL'
CREATE ROLE xgrc LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE PASSWORD :'password';
CREATE DATABASE xgrc OWNER xgrc;
SQL
