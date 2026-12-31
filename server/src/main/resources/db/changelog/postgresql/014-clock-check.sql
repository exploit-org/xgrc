--liquibase formatted sql

--changeset xgrc:34-clock-check dbms:postgresql
-- When the server last believed its clock before it deleted what is too old. A clock that jumps must not delete anything.
CREATE TABLE clock_check (
    id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
    checked_at TIMESTAMPTZ NOT NULL
);
