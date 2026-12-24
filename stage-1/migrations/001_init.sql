CREATE TABLE users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  makes TEXT NOT NULL DEFAULT '[]',
  wants TEXT NOT NULL DEFAULT '[]',
  offers TEXT NOT NULL DEFAULT '[]'
);
CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL
);
-- Пара хранится в нормализованном порядке, поэтому у двоих не может быть двух комнат.
CREATE TABLE rooms (
  id TEXT PRIMARY KEY,
  user_a TEXT NOT NULL REFERENCES users(id),
  user_b TEXT NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL,
  CHECK (user_a < user_b),
  UNIQUE (user_a, user_b)
);
CREATE TABLE room_members (
  room_id TEXT NOT NULL REFERENCES rooms(id),
  user_id TEXT NOT NULL REFERENCES users(id),
  PRIMARY KEY (room_id, user_id)
);
CREATE TABLE assets (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL REFERENCES users(id),
  kind TEXT NOT NULL CHECK (kind IN ('audio')),
  mime TEXT NOT NULL,
  size INTEGER NOT NULL,
  duration_ms INTEGER NOT NULL,
  storage_key TEXT NOT NULL UNIQUE,
  original_name TEXT NOT NULL,
  created_at TEXT NOT NULL,
  deleted_at TEXT
);
CREATE TABLE moments (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  id TEXT NOT NULL UNIQUE,
  room_id TEXT NOT NULL REFERENCES rooms(id),
  author_id TEXT NOT NULL REFERENCES users(id),
  type TEXT NOT NULL CHECK (type IN ('audio', 'text')),
  intent TEXT NOT NULL CHECK (intent IN ('share', 'try')),
  title TEXT NOT NULL DEFAULT '',
  caption TEXT NOT NULL DEFAULT '',
  question TEXT NOT NULL DEFAULT '',
  asset_id TEXT REFERENCES assets(id),
  anchor_ms INTEGER,
  created_at TEXT NOT NULL,
  deleted_at TEXT
);
CREATE INDEX moments_room ON moments(room_id, seq);
CREATE TABLE replies (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  id TEXT NOT NULL UNIQUE,
  moment_id TEXT NOT NULL REFERENCES moments(id),
  author_id TEXT NOT NULL REFERENCES users(id),
  kind TEXT NOT NULL CHECK (kind IN ('message', 'variant')),
  caption TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL DEFAULT '',
  asset_id TEXT REFERENCES assets(id),
  anchor_ms INTEGER,
  created_at TEXT NOT NULL,
  deleted_at TEXT
);
CREATE INDEX replies_moment ON replies(moment_id, seq);
CREATE TABLE outcomes (
  id TEXT PRIMARY KEY,
  reply_id TEXT NOT NULL REFERENCES replies(id),
  author_id TEXT NOT NULL REFERENCES users(id),
  caption TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL DEFAULT '',
  asset_id TEXT REFERENCES assets(id),
  anchor_ms INTEGER,
  created_at TEXT NOT NULL,
  deleted_at TEXT
);
CREATE UNIQUE INDEX outcomes_one_live ON outcomes(reply_id) WHERE deleted_at IS NULL;
CREATE TABLE saves (
  user_id TEXT NOT NULL REFERENCES users(id),
  moment_id TEXT NOT NULL REFERENCES moments(id),
  created_at TEXT NOT NULL,
  PRIMARY KEY (user_id, moment_id)
);
CREATE TABLE events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  recipient_id TEXT NOT NULL REFERENCES users(id),
  actor_id TEXT NOT NULL REFERENCES users(id),
  kind TEXT NOT NULL CHECK (kind IN ('message', 'variant', 'outcome')),
  moment_id TEXT NOT NULL REFERENCES moments(id),
  reply_id TEXT NOT NULL REFERENCES replies(id),
  outcome_id TEXT REFERENCES outcomes(id),
  created_at TEXT NOT NULL,
  read_at TEXT,
  CHECK (recipient_id <> actor_id)
);
CREATE INDEX events_recipient ON events(recipient_id, id);
CREATE TABLE idempotency (
  user_id TEXT NOT NULL REFERENCES users(id),
  operation TEXT NOT NULL,
  key TEXT NOT NULL,
  request_hash TEXT NOT NULL,
  response TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (user_id, operation, key)
);
