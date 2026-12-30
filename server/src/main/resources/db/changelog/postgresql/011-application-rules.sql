--liquibase formatted sql

--changeset xgrc:31-application-rules dbms:postgresql
ALTER TABLE ledger_entry DROP CONSTRAINT ledger_entry_kind_check;
ALTER TABLE ledger_entry ADD CONSTRAINT ledger_entry_kind_check CHECK (kind IN
    ('OBSERVATION', 'SOURCE_REGISTERED', 'SOURCE_REVOKED', 'POLICY_PUBLISHED', 'POLICY_RETIRED', 'RISK_RECORDED',
     'VENDOR_RECORDED', 'SYSTEM_RECORDED', 'TASK_RECORDED', 'SCOPE_RECORDED', 'POLICY_ACKNOWLEDGED',
     'METHOD_RECORDED', 'ASSET_RECORDED', 'CONTROL_DECIDED', 'LINK_RECORDED', 'APPLICABILITY_APPROVED',
     'POLICY_REVIEWED', 'COMPUTER_RECORDED', 'CHANGE_PROPOSED', 'PROPOSAL_DECIDED', 'ROLES_RECORDED',
     'AUDITOR_ADMITTED', 'PERSON_RECORDED', 'ACCOUNT_RECORDED', 'DATA_RECORDED', 'CONTROL_OWNER_RECORDED',
     'INCIDENT_RECORDED', 'INCIDENT_NOTED', 'INCIDENT_RULES_RECORDED', 'INCIDENTS_CONFIRMED', 'RETENTION_RECORDED',
     'CONTENT_HOLD_RECORDED', 'CONTENT_ERASED', 'ACCESS_REVIEW_STARTED', 'ACCESS_DECIDED', 'OTHER_ACCESS_REVIEWED',
     'ACCESS_REVIEW_CLOSED', 'ACCESS_REMOVED', 'AREA_RECORDED', 'LINK_DRAFTED', 'RULES_DECIDED'));

-- What the collector of an application brought last. A newer file replaces it, so one source cannot fill the table. The
-- rules count only after somebody agreed to them, and then they are in the ledger.
CREATE TABLE brought_rules
(
    source_id   VARCHAR(63) PRIMARY KEY REFERENCES source (id),
    digest      VARCHAR(64) NOT NULL,
    -- As the collector signed it. Without it, the file cannot be used, and the problem says why.
    envelope    TEXT,
    problem     TEXT,
    sent_at     TIMESTAMPTZ NOT NULL,
    received_at TIMESTAMPTZ NOT NULL,
    CHECK ((envelope IS NULL) <> (problem IS NULL))
);
