-- Planning runs are private to each user and never execute or contact clients automatically.
CREATE TABLE IF NOT EXISTS project_runs (
  id BIGSERIAL PRIMARY KEY,
  user_id UUID NOT NULL,
  job_id BIGINT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'approved', 'running', 'review', 'delivered', 'failed', 'cancelled')),
  scope TEXT NOT NULL DEFAULT '',
  plan JSONB NOT NULL DEFAULT '{}'::JSONB,
  estimated_hours_min NUMERIC(6, 2) NOT NULL CHECK (estimated_hours_min >= 0),
  estimated_hours_max NUMERIC(6, 2) NOT NULL CHECK (estimated_hours_max >= estimated_hours_min),
  approved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS project_runs_user_created_idx
  ON project_runs (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS project_runs_job_idx
  ON project_runs (job_id);

CREATE TABLE IF NOT EXISTS project_run_steps (
  id BIGSERIAL PRIMARY KEY,
  run_id BIGINT NOT NULL REFERENCES project_runs(id) ON DELETE CASCADE,
  step_order SMALLINT NOT NULL CHECK (step_order > 0),
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'running', 'completed', 'blocked', 'skipped')),
  result JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT project_run_steps_run_order_unique UNIQUE (run_id, step_order)
);

CREATE INDEX IF NOT EXISTS project_run_steps_run_order_idx
  ON project_run_steps (run_id, step_order);
