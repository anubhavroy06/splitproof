CREATE TABLE classes (
  code TEXT PRIMARY KEY,
  teacher_hash TEXT NOT NULL,
  round INTEGER NOT NULL DEFAULT 1,
  first_round INTEGER NOT NULL DEFAULT 1,
  pair TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'shown')),
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
) WITHOUT ROWID;
CREATE INDEX classes_by_expiry ON classes (expires_at);

CREATE TABLE members (
  class_code TEXT NOT NULL REFERENCES classes (code) ON DELETE CASCADE,
  member_hash TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (class_code, member_hash)
) WITHOUT ROWID;

CREATE TABLE responses (
  class_code TEXT NOT NULL,
  member_hash TEXT NOT NULL,
  round INTEGER NOT NULL,
  pick TEXT NOT NULL CHECK (pick IN ('left', 'equal', 'right')),
  confidence TEXT NOT NULL CHECK (confidence IN ('guessing', 'unsure', 'sure')),
  reason TEXT NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (class_code, round, member_hash),
  FOREIGN KEY (class_code, member_hash) REFERENCES members (class_code, member_hash) ON DELETE CASCADE
) WITHOUT ROWID;

CREATE TABLE counters (
  bucket TEXT PRIMARY KEY,
  count INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
) WITHOUT ROWID;
CREATE INDEX counters_by_expiry ON counters (expires_at);
