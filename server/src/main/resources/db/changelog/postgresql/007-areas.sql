--liquibase formatted sql

--changeset xgrc:24-areas-in-the-ledger dbms:postgresql
ALTER TABLE ledger_entry DROP CONSTRAINT ledger_entry_kind_check;
ALTER TABLE ledger_entry ADD CONSTRAINT ledger_entry_kind_check CHECK (kind IN
    ('OBSERVATION', 'SOURCE_REGISTERED', 'SOURCE_REVOKED', 'POLICY_PUBLISHED', 'POLICY_RETIRED', 'RISK_RECORDED',
     'VENDOR_RECORDED', 'SYSTEM_RECORDED', 'TASK_RECORDED', 'SCOPE_RECORDED', 'POLICY_ACKNOWLEDGED',
     'METHOD_RECORDED', 'ASSET_RECORDED', 'CONTROL_DECIDED', 'LINK_RECORDED', 'APPLICABILITY_APPROVED',
     'POLICY_REVIEWED', 'COMPUTER_RECORDED', 'CHANGE_PROPOSED', 'PROPOSAL_DECIDED', 'ROLES_RECORDED',
     'AUDITOR_ADMITTED', 'PERSON_RECORDED', 'ACCOUNT_RECORDED', 'DATA_RECORDED', 'CONTROL_OWNER_RECORDED',
     'INCIDENT_RECORDED', 'INCIDENT_NOTED', 'INCIDENT_RULES_RECORDED', 'INCIDENTS_CONFIRMED', 'RETENTION_RECORDED',
     'CONTENT_HOLD_RECORDED', 'CONTENT_ERASED', 'ACCESS_REVIEW_STARTED', 'ACCESS_DECIDED', 'OTHER_ACCESS_REVIEWED',
     'ACCESS_REVIEW_CLOSED', 'ACCESS_REMOVED', 'AREA_RECORDED', 'LINK_DRAFTED'));

--changeset xgrc:25-area-notes dbms:postgresql
-- When the owner first opened XGRC after this revision of the area. It is no evidence, so it may disappear.
CREATE TABLE area_visit
(
    area_id  VARCHAR(32) PRIMARY KEY,
    revision INTEGER     NOT NULL,
    seen_at  TIMESTAMPTZ NOT NULL
);

-- Why somebody said that an area is not theirs. The ledger is permanent, so the words are only here.
CREATE TABLE area_refusal
(
    area_id    VARCHAR(32) PRIMARY KEY,
    person_id  UUID        NOT NULL REFERENCES person (id) ON DELETE CASCADE,
    reason     TEXT        NOT NULL,
    refused_at TIMESTAMPTZ NOT NULL
);

--changeset xgrc:26-policy-approvals dbms:postgresql
-- A draft can leave its owner open. Then the owner of the area gets the policy with the approval.
ALTER TABLE policy_draft DROP CONSTRAINT policy_draft_check2;
ALTER TABLE policy_draft ADD CONSTRAINT policy_draft_owner_check CHECK (owner IS NULL OR content IS NOT NULL);

-- Approvals that can still be stopped. A policy gets into the ledger only when its time has come.
CREATE TABLE policy_approval
(
    id           UUID PRIMARY KEY,
    subject      TEXT        NOT NULL,
    name         TEXT        NOT NULL,
    approved_at  TIMESTAMPTZ NOT NULL,
    effective_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE approved_policy
(
    approval_id UUID        NOT NULL REFERENCES policy_approval (id) ON DELETE CASCADE,
    policy_id   VARCHAR(63) NOT NULL,
    title       TEXT        NOT NULL,
    revision    INTEGER     NOT NULL,
    reason      TEXT,
    must_read   BOOLEAN     NOT NULL,
    state       VARCHAR(16) NOT NULL CHECK (state IN ('WAITING', 'IN_EFFECT', 'FAILED')),
    code        VARCHAR(64),
    details     TEXT,
    PRIMARY KEY (approval_id, policy_id)
);
-- One draft waits in one approval, whoever approved it.
CREATE UNIQUE INDEX approved_policy_waiting ON approved_policy (policy_id) WHERE state = 'WAITING';
