CREATE TABLE IF NOT EXISTS accounts (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS projects (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL REFERENCES accounts(id),
  name TEXT NOT NULL,
  slug TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  UNIQUE(account_id, slug)
);

CREATE TABLE IF NOT EXISTS environments (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id),
  name TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  UNIQUE(project_id, name)
);

CREATE TABLE IF NOT EXISTS releases (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id),
  git_sha TEXT NOT NULL,
  source_map_prefix TEXT,
  manifest_r2_key TEXT,
  deployed_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS action_definitions (
  project_id TEXT NOT NULL REFERENCES projects(id),
  release_id TEXT NOT NULL REFERENCES releases(id),
  action_id TEXT NOT NULL,
  source_file TEXT NOT NULL,
  source_line INTEGER,
  component_id TEXT,
  PRIMARY KEY (project_id, release_id, action_id)
);

CREATE TABLE IF NOT EXISTS component_definitions (
  project_id TEXT NOT NULL REFERENCES projects(id),
  release_id TEXT NOT NULL REFERENCES releases(id),
  component_id TEXT NOT NULL,
  source_file TEXT NOT NULL,
  source_line INTEGER,
  PRIMARY KEY (project_id, release_id, component_id)
);

CREATE TABLE IF NOT EXISTS issue_groups (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id),
  release_id TEXT REFERENCES releases(id),
  fingerprint TEXT NOT NULL,
  title TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',
  first_seen_at INTEGER NOT NULL,
  last_seen_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS session_summaries (
  session_id TEXT PRIMARY KEY,
  event_count INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  project_id TEXT,
  release TEXT,
  route TEXT
);

CREATE INDEX IF NOT EXISTS session_summaries_updated_at_idx
  ON session_summaries(updated_at DESC);
