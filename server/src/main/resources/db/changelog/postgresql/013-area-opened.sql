--liquibase formatted sql

--changeset xgrc:33-area-opened dbms:postgresql
-- When the owner opened the page of the owners after this revision of the area. From then on, Home no longer tells them about it.
ALTER TABLE area_visit ADD COLUMN opened_at TIMESTAMPTZ;
