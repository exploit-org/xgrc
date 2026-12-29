--liquibase formatted sql

--changeset xgrc:30-devices dbms:postgresql
-- Which computer stands behind a number in the ledger, and who uses it. It is only here, so it can be deleted.
CREATE TABLE device
(
    -- A hash of the three columns below, because together they can be too long for an index. Two sources can read the same
    -- tool, and a source that nobody has approved must not change what the other one sent.
    id            VARCHAR(32) PRIMARY KEY,
    source_id     VARCHAR(63) NOT NULL REFERENCES source (id),
    scope         VARCHAR(256) NOT NULL,
    device_id     VARCHAR(512) NOT NULL,
    model         TEXT NOT NULL,
    serial_number TEXT NOT NULL,
    email         TEXT NOT NULL,
    salt          VARCHAR(64) NOT NULL,
    digest        VARCHAR(64) NOT NULL,
    -- The time of the observation that the texts belong to.
    named_nanos   BIGINT NOT NULL
);
CREATE INDEX device_source ON device (source_id, scope);

-- Addresses of people whose names were deleted. A tool can still have them, and they must not come back with its next answer.
-- Only the server can calculate the digest, so nobody can try out addresses on a copy of the database.
CREATE TABLE erased_address
(
    digest VARCHAR(64) PRIMARY KEY
);

ALTER TABLE answer
    -- The computers that the newest answer lists. Null for a fact about something else.
    ADD COLUMN devices TEXT;
