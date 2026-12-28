--liquibase formatted sql

--changeset xgrc:6-policy-drafts dbms:postgresql
-- A row stays after the draft was published or discarded, because its revision must never be used again:
-- an approval names a revision, and it must not match a later text.
CREATE TABLE policy_draft
(
    policy_id      VARCHAR(63) PRIMARY KEY,
    revision       INTEGER     NOT NULL,
    authors        TEXT        NOT NULL,
    content        TEXT,
    -- What lists show, because all texts together may be large.
    heading        TEXT,
    owner          TEXT,
    document_hash  VARCHAR(64),
    state          VARCHAR(32) CHECK (state IN ('EDITING', 'WAITING_FOR_APPROVAL')),
    return_comment TEXT,
    updated_at     TIMESTAMPTZ NOT NULL,
    CHECK ((content IS NULL) = (state IS NULL)),
    CHECK ((content IS NULL) = (heading IS NULL)),
    CHECK ((content IS NULL) = (owner IS NULL))
);

--changeset xgrc:7-policy-files dbms:postgresql
CREATE TABLE policy_file
(
    document_hash VARCHAR(64) PRIMARY KEY,
    name          TEXT        NOT NULL,
    media_type    TEXT        NOT NULL,
    size          BIGINT      NOT NULL,
    content       BYTEA       NOT NULL,
    uploaded_at   TIMESTAMPTZ NOT NULL
);

--changeset xgrc:8-readers dbms:postgresql
-- The only link between a person and the digests in the ledger. After a row is deleted, nobody can tell whose
-- acknowledgements they were, and the ledger stays valid.
CREATE TABLE reader
(
    subject TEXT PRIMARY KEY,
    salt    BYTEA NOT NULL CHECK (octet_length(salt) = 32)
);

--changeset xgrc:9-invitations dbms:postgresql
CREATE TABLE invitation
(
    id          UUID PRIMARY KEY,
    source_id   VARCHAR(63) NOT NULL,
    kind        VARCHAR(32) NOT NULL,
    code_hash   BYTEA       NOT NULL UNIQUE CHECK (octet_length(code_hash) = 32),
    created_by  TEXT        NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL,
    expires_at  TIMESTAMPTZ NOT NULL,
    used_at     TIMESTAMPTZ,
    -- The registered key, because the first answer can get lost and the collector asks again.
    key_id      VARCHAR(64),
    canceled_at TIMESTAMPTZ,
    canceled_by TEXT,
    CHECK ((used_at IS NULL) = (key_id IS NULL))
);

--changeset xgrc:10-people dbms:postgresql
-- People change their names and leave, so they are not in the ledger.
CREATE TABLE person
(
    id           UUID PRIMARY KEY,
    -- Null while an invited person has never signed in.
    subject      TEXT UNIQUE,
    name         TEXT        NOT NULL,
    -- Only an address that the identity provider has verified, or the one of an invitation.
    email        TEXT,
    active       BOOLEAN     NOT NULL,
    -- Null until somebody decides. Then only owners of a system count.
    engineer     BOOLEAN,
    github_name  TEXT,
    created_at   TIMESTAMPTZ NOT NULL,
    last_seen_at TIMESTAMPTZ
);
CREATE INDEX person_email ON person (lower(email));

-- Who was asked to look after something. A policy keeps the row after the answer, because its published text cannot
-- change.
CREATE TABLE ownership_offer
(
    kind       VARCHAR(16) NOT NULL,
    item_id    VARCHAR(63) NOT NULL,
    person_id  UUID        NOT NULL REFERENCES person (id) ON DELETE CASCADE,
    state      VARCHAR(16) NOT NULL,
    offered_at TIMESTAMPTZ NOT NULL,
    PRIMARY KEY (kind, item_id)
);

--changeset xgrc:13-waiting-offers dbms:postgresql
-- A proposal cannot say which person was chosen as an owner, because the ledger has only the name of somebody who has
-- not accepted yet. The choice takes effect together with the proposal. Without a person, the last offer ends.
CREATE TABLE waiting_offer
(
    proposal_id VARCHAR(63) NOT NULL,
    kind        VARCHAR(16) NOT NULL,
    item_id     VARCHAR(63) NOT NULL,
    person_id   UUID REFERENCES person (id) ON DELETE CASCADE,
    PRIMARY KEY (proposal_id, kind, item_id)
);

--changeset xgrc:12-vendor-suggestions dbms:postgresql
CREATE TABLE ignored_suggestion
(
    id         TEXT PRIMARY KEY,
    ignored_by TEXT        NOT NULL,
    ignored_at TIMESTAMPTZ NOT NULL
);

--changeset xgrc:11-findings dbms:postgresql
-- What people said about a finding. Whether it still fails is never written here: the next reading decides.
CREATE TABLE finding_mark
(
    finding_id VARCHAR(32) PRIMARY KEY,
    done_by    TEXT        NOT NULL,
    done_at    TIMESTAMPTZ NOT NULL
);

CREATE TABLE ticket
(
    finding_id  VARCHAR(32) PRIMARY KEY,
    title       TEXT        NOT NULL,
    url         TEXT        NOT NULL,
    closed      BOOLEAN     NOT NULL,
    reported_at TIMESTAMPTZ NOT NULL
);
