CREATE TABLE IF NOT EXISTS jobs (
  id BIGSERIAL PRIMARY KEY,
  source TEXT NOT NULL,
  external_id TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  url TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'other'
    CHECK (category IN ('video', 'image', 'graphic', 'programming', 'translation', 'writing', 'other')),
  budget_min NUMERIC(12, 2),
  budget_max NUMERIC(12, 2),
  currency CHAR(3),
  deadline TIMESTAMPTZ,
  published_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'new'
    CHECK (status IN ('new', 'review', 'approved', 'rejected', 'in_progress', 'completed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT jobs_source_external_id_unique UNIQUE (source, external_id)
);

CREATE INDEX IF NOT EXISTS jobs_status_created_at_idx
  ON jobs (status, created_at DESC);
CREATE INDEX IF NOT EXISTS jobs_category_idx
  ON jobs (category);
