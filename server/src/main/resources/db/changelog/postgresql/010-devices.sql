--liquibase formatted sql

--changeset xgrc:30-devices dbms:postgresql
-- Which computer stands behind a number in the ledger, and who uses it. It is only here, so it can be deleted.
CREATE TABLE device
(
    -- A hash of the two columns below, because together they can be too long for an index.
    id            VARCHAR(32) PRIMARY KEY,
    scope         VARCHAR(256) NOT NULL,
    device_id     VARCHAR(512) NOT NULL,
    model         TEXT,
    serial_number TEXT,
    email         TEXT,
    salt          VARCHAR(64),
    digest        VARCHAR(64),
    -- The digest of texts that were deleted with a person. They must not come back while the tool still has them.
    erased_digest VARCHAR(64),
    -- The time of the observation that the texts belong to.
    named_nanos   BIGINT NOT NULL
);
CREATE INDEX device_scope ON device (scope);

ALTER TABLE answer
    -- The computers that the newest answer lists. Null for a fact about something else.
    ADD COLUMN devices TEXT;
