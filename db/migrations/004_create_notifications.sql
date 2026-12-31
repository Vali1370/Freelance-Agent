CREATE TABLE IF NOT EXISTS notifications (
  id BIGSERIAL PRIMARY KEY,
  user_id UUID NOT NULL,
  job_id BIGINT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  notification_type TEXT NOT NULL DEFAULT 'job_match'
    CHECK (notification_type IN ('job_match')),
  title TEXT NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  score SMALLINT NOT NULL CHECK (score BETWEEN 0 AND 100),
  matched_skills TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  reasons JSONB NOT NULL DEFAULT '[]'::JSONB,
  cautions JSONB NOT NULL DEFAULT '[]'::JSONB,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT notifications_user_job_type_unique
    UNIQUE (user_id, job_id, notification_type)
);

CREATE INDEX IF NOT EXISTS notifications_user_created_idx
  ON notifications (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS notifications_user_unread_idx
  ON notifications (user_id, created_at DESC)
  WHERE read_at IS NULL;
