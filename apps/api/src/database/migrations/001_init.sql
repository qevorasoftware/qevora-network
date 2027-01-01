-- Qevora Network — initial metadata schema (spec §16).
-- Portable SQL: runs on PostgreSQL and SQLite (demo/dev fallback).
-- No autoincrement: TEXT uuid primary keys. Timestamps: epoch milliseconds INTEGER.

CREATE TABLE IF NOT EXISTS users (
  id            TEXT PRIMARY KEY,
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role          TEXT NOT NULL DEFAULT 'user',
  created_at    INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions (user_id);

CREATE TABLE IF NOT EXISTS websites (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  name       TEXT NOT NULL,
  slug       TEXT NOT NULL,
  status     TEXT NOT NULL DEFAULT 'local',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_websites_slug ON websites (slug);
CREATE INDEX IF NOT EXISTS idx_websites_user ON websites (user_id);

CREATE TABLE IF NOT EXISTS domains (
  id         TEXT PRIMARY KEY,
  website_id TEXT NOT NULL REFERENCES websites (id) ON DELETE CASCADE,
  hostname   TEXT NOT NULL,
  kind       TEXT NOT NULL DEFAULT 'subdomain',
  canonical  TEXT NOT NULL DEFAULT 'non-www',
  status     TEXT NOT NULL DEFAULT 'pending',
  created_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_domains_hostname ON domains (hostname);
CREATE INDEX IF NOT EXISTS idx_domains_website ON domains (website_id);

CREATE TABLE IF NOT EXISTS deployments (
  id             TEXT PRIMARY KEY,
  website_id     TEXT NOT NULL REFERENCES websites (id) ON DELETE CASCADE,
  version        INTEGER NOT NULL,
  status         TEXT NOT NULL DEFAULT 'deploying',
  archive_sha256 TEXT NOT NULL,
  manifest       TEXT NOT NULL,
  created_at     INTEGER NOT NULL,
  activated_at   INTEGER
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_deployments_version ON deployments (website_id, version);
CREATE INDEX IF NOT EXISTS idx_deployments_website ON deployments (website_id, created_at);

CREATE TABLE IF NOT EXISTS storage_objects (
  id         TEXT PRIMARY KEY,
  sha256     TEXT NOT NULL UNIQUE,
  size       INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS audit_events (
  id         TEXT PRIMARY KEY,
  actor      TEXT NOT NULL,
  action     TEXT NOT NULL,
  target     TEXT NOT NULL,
  detail     TEXT NOT NULL DEFAULT '{}',
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_events (created_at);
CREATE INDEX IF NOT EXISTS idx_audit_actor ON audit_events (actor);

-- Schema migration tracking (portable).
CREATE TABLE IF NOT EXISTS schema_migrations (
  version    TEXT PRIMARY KEY,
  applied_at INTEGER NOT NULL
);
