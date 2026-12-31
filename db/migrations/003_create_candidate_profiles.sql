-- Persist one candidate profile per authenticated user.
CREATE TABLE IF NOT EXISTS candidate_profiles (
  user_id UUID PRIMARY KEY,
  skills TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  preferred_categories TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  minimum_budget NUMERIC(12, 2),
  preferred_currency CHAR(3),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT candidate_profiles_minimum_budget_nonnegative
    CHECK (minimum_budget IS NULL OR minimum_budget >= 0),
  CONSTRAINT candidate_profiles_currency_format
    CHECK (preferred_currency IS NULL OR preferred_currency ~ '^[A-Z]{3}$')
);

CREATE INDEX IF NOT EXISTS candidate_profiles_updated_at_idx
  ON candidate_profiles (updated_at DESC);
