CREATE TABLE IF NOT EXISTS project_run_artifacts (
  id BIGSERIAL PRIMARY KEY,
  run_id BIGINT NOT NULL REFERENCES project_runs(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  artifact_type TEXT NOT NULL CHECK (artifact_type IN ('text', 'image')),
  file_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  byte_size BIGINT NOT NULL CHECK (byte_size >= 0),
  storage_path TEXT,
  content_text TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT project_run_artifacts_content_check CHECK (
    (storage_path IS NOT NULL AND content_text IS NULL)
    OR (storage_path IS NULL AND content_text IS NOT NULL)
  )
);

CREATE INDEX IF NOT EXISTS project_run_artifacts_user_created_idx
  ON project_run_artifacts (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS project_run_artifacts_run_idx
  ON project_run_artifacts (run_id, id);
