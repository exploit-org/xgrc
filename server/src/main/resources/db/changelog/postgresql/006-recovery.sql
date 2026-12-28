--liquibase formatted sql

--changeset xgrc:22-restore-points dbms:postgresql
-- To which moment each database of the answer can be restored. Empty for an answer about something else.
ALTER TABLE answer ADD COLUMN restore_points TEXT NOT NULL DEFAULT '[]';
-- Earlier answers get it from the ledger, as after every change of the catalog.
DELETE FROM evaluated_catalog;

--changeset xgrc:23-access-reviews-in-the-ledger dbms:postgresql
ALTER TABLE ledger_entry DROP CONSTRAINT ledger_entry_kind_check;
ALTER TABLE ledger_entry ADD CONSTRAINT ledger_entry_kind_check CHECK (kind IN
    ('OBSERVATION', 'SOURCE_REGISTERED', 'SOURCE_REVOKED', 'POLICY_PUBLISHED', 'POLICY_RETIRED', 'RISK_RECORDED',
     'VENDOR_RECORDED', 'SYSTEM_RECORDED', 'TASK_RECORDED', 'SCOPE_RECORDED', 'POLICY_ACKNOWLEDGED',
     'METHOD_RECORDED', 'ASSET_RECORDED', 'CONTROL_DECIDED', 'MAPPING_RECORDED', 'APPLICABILITY_APPROVED',
     'POLICY_REVIEWED', 'COMPUTER_RECORDED', 'CHANGE_PROPOSED', 'PROPOSAL_DECIDED', 'ROLES_RECORDED',
     'AUDITOR_ADMITTED', 'PERSON_RECORDED', 'ACCOUNT_RECORDED', 'DATA_RECORDED', 'CONTROL_OWNER_RECORDED',
     'INCIDENT_RECORDED', 'INCIDENT_NOTED', 'INCIDENT_RULES_RECORDED', 'INCIDENTS_CONFIRMED', 'RETENTION_RECORDED',
     'CONTENT_HOLD_RECORDED', 'CONTENT_ERASED', 'ACCESS_REVIEW_STARTED', 'ACCESS_DECIDED', 'OTHER_ACCESS_REVIEWED',
     'ACCESS_REVIEW_CLOSED', 'ACCESS_REMOVED'));
