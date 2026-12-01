
-- This file is used by database-seed-dev.sql to create the database schema for development purposes. 
-- It is not used in production nor testing environments. Please see migration docs for migrating the database schema in production or testing.

DROP TABLE IF EXISTS calculation_report_comments, comments, project_comments, projects_app_users, functional_components, projects, app_users;

CREATE TABLE IF NOT EXISTS revoked_tokens
(
    jti         VARCHAR PRIMARY KEY,
    expires_at  TIMESTAMP WITHOUT TIME ZONE NOT NULL
);

CREATE TABLE IF NOT EXISTS app_users
(
    id              BIGSERIAL PRIMARY KEY,
    username        VARCHAR(50) NOT NULL,
    password        VARCHAR(72) NOT NULL,
    role            VARCHAR(20) NOT NULL DEFAULT 'USER',
    session_version BIGINT NOT NULL DEFAULT 0 CHECK (session_version >= 0),
    deleted_at      TIMESTAMP(0) -- no fractions of seconds
);

CREATE UNIQUE INDEX IF NOT EXISTS app_users_username_lower_key ON app_users (LOWER(username));

CREATE TABLE IF NOT EXISTS projects
(
    id                  BIGSERIAL PRIMARY KEY,
    family_id           UUID NOT NULL DEFAULT gen_random_uuid(),
    project_name        VARCHAR(255) NOT NULL,
    version             BIGINT NOT NULL,
    created_at          TIMESTAMP(0) NOT NULL,
    version_created_at  TIMESTAMP(0) NOT NULL,
    calculation_date    DATE,
    report_contact_details VARCHAR(2000),
    report_notes        VARCHAR(5000),
    updated_at          TIMESTAMP(0),
    deleted_at          TIMESTAMP(0),
    lock_number         BIGINT NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_projects_family_id ON projects (family_id);

CREATE TABLE IF NOT EXISTS functional_components
(
    id                      BIGSERIAL PRIMARY KEY,
    title                   VARCHAR(255),
    description             VARCHAR(10000),
    class_name              VARCHAR(255),
    component_type          VARCHAR(255),
    data_elements           BIGINT,
    reading_references      BIGINT,
    writing_references      BIGINT,
    functional_multiplier   BIGINT CHECK (functional_multiplier >= 1),
    operations              BIGINT,
    degree_of_completion    DECIMAL,
    previous_fc_id          BIGINT,
    order_position          BIGINT NOT NULL DEFAULT 0,
    is_mla                  BOOLEAN NOT NULL DEFAULT FALSE,
    parent_fc_id            BIGINT,
    sub_component_type      VARCHAR(50),
    is_readonly             BOOLEAN DEFAULT FALSE,
    project_id              BIGINT NOT NULL REFERENCES projects (id),
    deleted_at              TIMESTAMP(0)
);

CREATE TABLE IF NOT EXISTS project_comments
(
    id          BIGSERIAL PRIMARY KEY,
    text        VARCHAR(2000) NOT NULL,
    project_id  BIGINT NOT NULL REFERENCES projects (id)
);

CREATE TABLE IF NOT EXISTS calculation_report_comments
(
    id          BIGSERIAL PRIMARY KEY,
    text        VARCHAR(2000) NOT NULL,
    project_id  BIGINT NOT NULL REFERENCES projects (id)
);

CREATE INDEX IF NOT EXISTS idx_parent_fc_id ON functional_components(parent_fc_id);

CREATE TABLE IF NOT EXISTS projects_app_users
(
    id              BIGSERIAL PRIMARY KEY,
    project_id      BIGINT NOT NULL REFERENCES projects (id),
    app_user_id     BIGINT NOT NULL REFERENCES app_users (id),
    role_in_project VARCHAR(20) NOT NULL DEFAULT 'MEMBER',
    CONSTRAINT chk_projects_app_users_role_in_project
        CHECK (role_in_project IN ('OWNER', 'MEMBER'))
)
