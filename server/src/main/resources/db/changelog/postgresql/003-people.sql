--liquibase formatted sql

--changeset xgrc:15-people-in-the-ledger dbms:postgresql
ALTER TABLE ledger_entry DROP CONSTRAINT ledger_entry_kind_check;
ALTER TABLE ledger_entry ADD CONSTRAINT ledger_entry_kind_check CHECK (kind IN
    ('OBSERVATION', 'SOURCE_REGISTERED', 'SOURCE_REVOKED', 'POLICY_PUBLISHED', 'POLICY_RETIRED', 'RISK_RECORDED',
     'VENDOR_RECORDED', 'SYSTEM_RECORDED', 'TASK_RECORDED', 'SCOPE_RECORDED', 'POLICY_ACKNOWLEDGED',
     'METHOD_RECORDED', 'ASSET_RECORDED', 'CONTROL_DECIDED', 'MAPPING_RECORDED', 'APPLICABILITY_APPROVED',
     'POLICY_REVIEWED', 'COMPUTER_RECORDED', 'CHANGE_PROPOSED', 'PROPOSAL_DECIDED', 'ROLES_RECORDED',
     'AUDITOR_ADMITTED', 'PERSON_RECORDED', 'ACCOUNT_RECORDED'));

--changeset xgrc:16-logins dbms:postgresql
-- One person can sign in with several accounts. The records in the ledger name the one that was used.
CREATE TABLE person_login
(
    subject      TEXT PRIMARY KEY,
    person_id    UUID        NOT NULL REFERENCES person (id) ON DELETE CASCADE,
    -- The account in the directory that signed the person in. Null until the next sign-in of an older entry.
    issuer       TEXT,
    account_id   TEXT,
    last_seen_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX person_login_person ON person_login (person_id);
INSERT INTO person_login (subject, person_id, last_seen_at)
SELECT subject, id, coalesce(last_seen_at, created_at)
FROM person
WHERE subject IS NOT NULL;

ALTER TABLE person
    DROP COLUMN subject,
    DROP COLUMN last_seen_at,
    -- Null when nobody has sent the name yet, or when it was erased.
    ALTER COLUMN name DROP NOT NULL,
    -- Nobody has typed the name or signed in, so it follows the directory.
    ADD COLUMN found BOOLEAN NOT NULL DEFAULT FALSE,
    -- The other entry of the same person. This one is only an old number then.
    ADD COLUMN joined_into UUID REFERENCES person (id),
    -- The names are deleted for good. The ledger says so too.
    ADD COLUMN erased BOOLEAN NOT NULL DEFAULT FALSE,
    -- Somebody marked the person as gone before the ledger could say so. The next start of the server records it.
    ADD COLUMN gone_unrecorded BOOLEAN NOT NULL DEFAULT FALSE;
UPDATE person SET gone_unrecorded = NOT active;
ALTER TABLE person DROP COLUMN active;

--changeset xgrc:17-accounts dbms:postgresql
-- The names behind the account numbers in the ledger. They are only here, so they can be deleted.
CREATE TABLE account
(
    -- A hash of the three columns below, because together they can be too long for an index.
    id           VARCHAR(32) PRIMARY KEY,
    kind         VARCHAR(32)  NOT NULL,
    scope        VARCHAR(256) NOT NULL,
    account_id   VARCHAR(512) NOT NULL,
    issuer       TEXT         NOT NULL,
    person_id    UUID REFERENCES person (id) ON DELETE SET NULL,
    name         TEXT,
    login        TEXT,
    email        TEXT,
    salt         VARCHAR(64),
    digest       VARCHAR(64),
    -- The time of the observation that the names belong to.
    named_nanos  BIGINT,
    first_seen   TIMESTAMPTZ  NOT NULL,
    last_seen    TIMESTAMPTZ  NOT NULL
);
CREATE INDEX account_person ON account (person_id);
CREATE INDEX account_number ON account (issuer, account_id);

ALTER TABLE answer
    -- The accounts that the newest answer lists. Null for a fact about something else.
    ADD COLUMN accounts TEXT;

-- Two entries become one only after the confirmation, and the ledger knows nothing about entries of this list.
CREATE TABLE waiting_joining
(
    proposal_id VARCHAR(63) PRIMARY KEY,
    person_id   UUID NOT NULL REFERENCES person (id) ON DELETE CASCADE,
    into_id     UUID NOT NULL REFERENCES person (id) ON DELETE CASCADE
);

-- Two entries that look like one person and are not. It only ends a suggestion, so the ledger does not know it.
CREATE TABLE person_difference
(
    -- The smaller number comes first, so the order of the question does not matter.
    person_id  UUID        NOT NULL REFERENCES person (id) ON DELETE CASCADE,
    other_id   UUID        NOT NULL REFERENCES person (id) ON DELETE CASCADE,
    decided_by TEXT        NOT NULL,
    decided_at TIMESTAMPTZ NOT NULL,
    PRIMARY KEY (person_id, other_id),
    CHECK (person_id < other_id)
);
