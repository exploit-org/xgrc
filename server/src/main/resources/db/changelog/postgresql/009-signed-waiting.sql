--liquibase formatted sql

--changeset xgrc:28-signed-approvals dbms:postgresql
-- The approval with the digests of its drafts, signed by the server. Without it, whoever can write to this table could give
-- an approval. One from before this version has none, so somebody has to approve again.
ALTER TABLE policy_approval ADD COLUMN envelope TEXT;
-- An endless date cannot be read, and one such row would stop all others.
ALTER TABLE policy_approval ADD CONSTRAINT policy_approval_dates_check
    CHECK (isfinite(approved_at) AND isfinite(effective_at));

-- Every approval of a policy that took effect, failed or was stopped. None of them counts a second time.
CREATE TABLE used_approval
(
    approval_id UUID        NOT NULL,
    policy_id   VARCHAR(63) NOT NULL,
    used_at     TIMESTAMPTZ NOT NULL,
    PRIMARY KEY (approval_id, policy_id)
);

CREATE TRIGGER used_approval_append_only
    BEFORE UPDATE OR DELETE OR TRUNCATE
    ON used_approval
    FOR EACH STATEMENT
EXECUTE FUNCTION reject_change();

ALTER TABLE used_approval ENABLE ALWAYS TRIGGER used_approval_append_only;

--changeset xgrc:29-signed-invitations dbms:postgresql
-- The source and the person who invited it, signed by the server. An older invitation ends within an hour anyway.
ALTER TABLE invitation ADD COLUMN envelope TEXT;
