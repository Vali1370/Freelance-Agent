-- Add server-side queue tracking for asynchronous video generations.
ALTER TABLE project_runs
  ADD COLUMN IF NOT EXISTS provider_model TEXT,
  ADD COLUMN IF NOT EXISTS provider_request_id TEXT,
  ADD COLUMN IF NOT EXISTS provider_status TEXT,
  ADD COLUMN IF NOT EXISTS provider_error TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS project_runs_provider_request_unique
  ON project_runs (provider_model, provider_request_id)
  WHERE provider_request_id IS NOT NULL;

ALTER TABLE project_run_artifacts
  DROP CONSTRAINT IF EXISTS project_run_artifacts_artifact_type_check;

ALTER TABLE project_run_artifacts
  ADD CONSTRAINT project_run_artifacts_artifact_type_check
  CHECK (artifact_type IN ('text', 'image', 'video'));
