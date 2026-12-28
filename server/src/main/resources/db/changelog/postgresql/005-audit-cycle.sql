--liquibase formatted sql

--changeset xgrc:19-evidence-files dbms:postgresql
-- Files that prove something. The ledger has only their hashes, so a file can be deleted for good.
CREATE TABLE evidence_file
(
    document_hash VARCHAR(64) PRIMARY KEY,
    name          TEXT        NOT NULL,
    media_type    TEXT        NOT NULL,
    size          BIGINT      NOT NULL,
    content       BYTEA       NOT NULL,
    -- The last upload. An unused file is deleted a day after it.
    uploaded_at   TIMESTAMPTZ NOT NULL
);

-- Several people can store the same file, and each of them may open it again.
CREATE TABLE evidence_upload
(
    document_hash VARCHAR(64) NOT NULL REFERENCES evidence_file (document_hash) ON DELETE CASCADE,
    subject       TEXT        NOT NULL,
    PRIMARY KEY (document_hash, subject)
);
CREATE INDEX evidence_upload_subject ON evidence_upload (subject);

--changeset xgrc:20-private-texts dbms:postgresql
-- What people write. The ledger has only a digest with this salt, and without the salt nobody can guess a short text.
CREATE TABLE private_text
(
    digest VARCHAR(64) PRIMARY KEY,
    salt   VARCHAR(64) NOT NULL,
    text   TEXT        NOT NULL
);

--changeset xgrc:21-incidents-in-the-ledger dbms:postgresql
ALTER TABLE ledger_entry DROP CONSTRAINT ledger_entry_kind_check;
ALTER TABLE ledger_entry ADD CONSTRAINT ledger_entry_kind_check CHECK (kind IN
    ('OBSERVATION', 'SOURCE_REGISTERED', 'SOURCE_REVOKED', 'POLICY_PUBLISHED', 'POLICY_RETIRED', 'RISK_RECORDED',
     'VENDOR_RECORDED', 'SYSTEM_RECORDED', 'TASK_RECORDED', 'SCOPE_RECORDED', 'POLICY_ACKNOWLEDGED',
     'METHOD_RECORDED', 'ASSET_RECORDED', 'CONTROL_DECIDED', 'MAPPING_RECORDED', 'APPLICABILITY_APPROVED',
     'POLICY_REVIEWED', 'COMPUTER_RECORDED', 'CHANGE_PROPOSED', 'PROPOSAL_DECIDED', 'ROLES_RECORDED',
     'AUDITOR_ADMITTED', 'PERSON_RECORDED', 'ACCOUNT_RECORDED', 'DATA_RECORDED', 'CONTROL_OWNER_RECORDED',
     'INCIDENT_RECORDED', 'INCIDENT_NOTED', 'INCIDENT_RULES_RECORDED', 'INCIDENTS_CONFIRMED', 'RETENTION_RECORDED',
     'CONTENT_HOLD_RECORDED', 'CONTENT_ERASED'));
