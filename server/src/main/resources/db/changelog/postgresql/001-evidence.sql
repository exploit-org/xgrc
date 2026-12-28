--liquibase formatted sql

--changeset xgrc:1-ledger dbms:postgresql
CREATE TABLE ledger_entry
(
    sequence      BIGINT PRIMARY KEY CHECK (sequence > 0),
    kind          VARCHAR(32) NOT NULL CHECK (kind IN
        ('OBSERVATION', 'SOURCE_REGISTERED', 'SOURCE_REVOKED', 'POLICY_PUBLISHED', 'POLICY_RETIRED', 'RISK_RECORDED',
         'VENDOR_RECORDED', 'SYSTEM_RECORDED', 'TASK_RECORDED', 'SCOPE_RECORDED', 'POLICY_ACKNOWLEDGED',
         'METHOD_RECORDED', 'ASSET_RECORDED', 'CONTROL_DECIDED', 'MAPPING_RECORDED', 'APPLICABILITY_APPROVED',
         'POLICY_REVIEWED', 'COMPUTER_RECORDED', 'CHANGE_PROPOSED', 'PROPOSAL_DECIDED', 'ROLES_RECORDED',
         'AUDITOR_ADMITTED')),
    recorded_at   TIMESTAMPTZ NOT NULL,
    previous_hash VARCHAR(64) NOT NULL UNIQUE,
    document_hash VARCHAR(64) NOT NULL,
    hash          VARCHAR(64) NOT NULL UNIQUE,
    document      TEXT        NOT NULL
);

-- Finds the records of the company among millions of observations.
CREATE INDEX ledger_entry_register ON ledger_entry (sequence)
    WHERE kind NOT IN ('OBSERVATION', 'SOURCE_REGISTERED', 'SOURCE_REVOKED');

CREATE TABLE checkpoint
(
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    sequence        BIGINT      NOT NULL REFERENCES ledger_entry (sequence),
    envelope        TEXT        NOT NULL,
    timestamp_token BYTEA,
    created_at      TIMESTAMPTZ NOT NULL
);

--changeset xgrc:2-append-only dbms:postgresql splitStatements:false
CREATE FUNCTION reject_change() RETURNS TRIGGER
    LANGUAGE plpgsql AS
$$
BEGIN
    RAISE EXCEPTION 'The table % is append-only', TG_TABLE_NAME;
END;
$$;

CREATE TRIGGER ledger_entry_append_only
    BEFORE UPDATE OR DELETE OR TRUNCATE
    ON ledger_entry
    FOR EACH STATEMENT
EXECUTE FUNCTION reject_change();

CREATE TRIGGER checkpoint_append_only
    BEFORE UPDATE OR DELETE OR TRUNCATE
    ON checkpoint
    FOR EACH STATEMENT
EXECUTE FUNCTION reject_change();

ALTER TABLE ledger_entry ENABLE ALWAYS TRIGGER ledger_entry_append_only;
ALTER TABLE checkpoint ENABLE ALWAYS TRIGGER checkpoint_append_only;

--changeset xgrc:3-sources dbms:postgresql
CREATE TABLE source
(
    id                  VARCHAR(63) PRIMARY KEY,
    kind                VARCHAR(32) NOT NULL,
    key_id              VARCHAR(64) NOT NULL UNIQUE,
    public_key          BYTEA       NOT NULL,
    registered_by       TEXT        NOT NULL,
    registered_at       TIMESTAMPTZ NOT NULL,
    registered_sequence BIGINT      NOT NULL UNIQUE REFERENCES ledger_entry (sequence),
    revoked_at          TIMESTAMPTZ
);

--changeset xgrc:4-observations dbms:postgresql
CREATE TABLE observation
(
    id             UUID PRIMARY KEY,
    sequence       BIGINT       NOT NULL UNIQUE REFERENCES ledger_entry (sequence),
    source_id      VARCHAR(63)  NOT NULL REFERENCES source (id),
    fact           VARCHAR(192) NOT NULL,
    scope          VARCHAR(256) NOT NULL,
    finished_nanos BIGINT       NOT NULL,
    complete       BOOLEAN      NOT NULL
);

-- Finds the latest answer. Nanoseconds keep the exact order that an offline verifier sees.
CREATE INDEX observation_latest ON observation (source_id, fact, scope, finished_nanos DESC, sequence DESC);
CREATE INDEX observation_source_time ON observation (source_id, finished_nanos DESC);

--changeset xgrc:5-results dbms:postgresql
-- What the newest answer for each source, fact and scope says, and the assets of the newest complete one. A failed read
-- names no assets, and they must not disappear because of it.
CREATE TABLE answer
(
    source_id      VARCHAR(63)  NOT NULL REFERENCES source (id),
    fact           VARCHAR(192) NOT NULL,
    scope          VARCHAR(256) NOT NULL,
    complete       BOOLEAN      NOT NULL,
    observation_id UUID         NOT NULL REFERENCES observation (id),
    sightings      TEXT         NOT NULL,
    readings       TEXT         NOT NULL,
    -- Since when each check has had its status for each asset. It survives an answer that could not see the asset.
    since          TEXT         NOT NULL,
    -- Why the source could not read everything, or null after a complete answer.
    problem        TEXT,
    PRIMARY KEY (source_id, fact, scope, complete)
);

-- Which answers name an asset now. Identities can be longer than an index allows, so the key is their hash.
CREATE TABLE asset_presence
(
    source_id     VARCHAR(63)  NOT NULL REFERENCES source (id),
    fact          VARCHAR(192) NOT NULL,
    scope         VARCHAR(256) NOT NULL,
    identity_hash VARCHAR(64)  NOT NULL,
    PRIMARY KEY (source_id, fact, scope, identity_hash)
);
CREATE INDEX asset_presence_identity ON asset_presence (identity_hash);

-- Everything that a source has ever reported, so that an asset does not vanish without a trace.
CREATE TABLE known_asset
(
    identity_hash VARCHAR(64) PRIMARY KEY,
    identity      TEXT        NOT NULL,
    type          VARCHAR(32) NOT NULL,
    name          TEXT        NOT NULL,
    place         TEXT        NOT NULL,
    source_id     VARCHAR(63) NOT NULL REFERENCES source (id),
    first_seen    TIMESTAMPTZ NOT NULL,
    last_seen     TIMESTAMPTZ NOT NULL,
    gone          BOOLEAN     NOT NULL
);

CREATE TABLE asset_event
(
    id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    identity_hash VARCHAR(64) NOT NULL,
    at            TIMESTAMPTZ NOT NULL,
    kind          VARCHAR(16) NOT NULL CHECK (kind IN ('FOUND', 'GONE', 'BACK')),
    source_id     VARCHAR(63) NOT NULL REFERENCES source (id)
);
CREATE INDEX asset_event_identity ON asset_event (identity_hash, id);

-- The worst status of each control in each week, as this server saw it.
CREATE TABLE control_week
(
    control_id VARCHAR(192) NOT NULL,
    week       DATE         NOT NULL,
    status     VARCHAR(32)  NOT NULL,
    PRIMARY KEY (control_id, week)
);

-- The catalog that produced the rows of answer. Another digest means that every one is calculated again.
CREATE TABLE evaluated_catalog
(
    id     BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK (id),
    digest VARCHAR(64) NOT NULL
);
