-- User-to-job ownership is kept separate so one public opportunity can
-- be discovered once and tracked independently by multiple users.
CREATE TABLE IF NOT EXISTS user_jobs (
  user_id UUID NOT NULL,
  job_id BIGINT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT user_jobs_user_job_unique UNIQUE (user_id, job_id)
);

CREATE INDEX IF NOT EXISTS user_jobs_user_created_idx
  ON user_jobs (user_id, created_at DESC);
