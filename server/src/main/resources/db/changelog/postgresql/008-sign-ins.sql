--liquibase formatted sql

--changeset xgrc:27-names-of-sign-ins dbms:postgresql
-- What the sign-in said about itself. One entry can have several, and the name of the entry belongs to one of them.
-- Null until the next visit.
ALTER TABLE person_login ADD COLUMN name TEXT;
