import { dbQuery } from "../db";
import {
  normalizeCandidateProfile,
  type CandidateProfile,
} from "./scoring";

interface CandidateProfileRow {
  skills: string[];
  preferred_categories: string[];
  minimum_budget: string | null;
  preferred_currency: string | null;
}

export interface StoredCandidateProfile extends CandidateProfile {
  updatedAt: Date | null;
}

const EMPTY_PROFILE: CandidateProfile = {
  skills: [],
  preferredCategories: [],
};

function mapRow(row: CandidateProfileRow, updatedAt: Date): StoredCandidateProfile {
  const minimumBudget = row.minimum_budget === null
    ? undefined
    : Number(row.minimum_budget);
  return {
    skills: row.skills ?? [],
    preferredCategories: row.preferred_categories ?? [],
    ...(minimumBudget === undefined || !Number.isFinite(minimumBudget)
      ? {}
      : { minimumBudget }),
    ...(row.preferred_currency
      ? { preferredCurrency: row.preferred_currency.trim() }
      : {}),
    updatedAt,
  };
}

export async function getCandidateProfile(
  userId: string,
): Promise<StoredCandidateProfile> {
  const result = await dbQuery<CandidateProfileRow & { updated_at: Date }>(
    `SELECT skills, preferred_categories, minimum_budget, preferred_currency, updated_at
       FROM candidate_profiles
      WHERE user_id = $1
      LIMIT 1`,
    [userId],
  );
  const row = result.rows[0];
  return row
    ? mapRow(row, row.updated_at)
    : { ...EMPTY_PROFILE, updatedAt: null };
}

export async function saveCandidateProfile(
  userId: string,
  input: unknown,
): Promise<StoredCandidateProfile | null> {
  const profile = normalizeCandidateProfile(input);
  if (!profile) return null;

  const result = await dbQuery<CandidateProfileRow & { updated_at: Date }>(
    `INSERT INTO candidate_profiles (
       user_id, skills, preferred_categories, minimum_budget, preferred_currency
     ) VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (user_id) DO UPDATE SET
       skills = EXCLUDED.skills,
       preferred_categories = EXCLUDED.preferred_categories,
       minimum_budget = EXCLUDED.minimum_budget,
       preferred_currency = EXCLUDED.preferred_currency,
       updated_at = NOW()
     RETURNING skills, preferred_categories, minimum_budget, preferred_currency, updated_at`,
    [
      userId,
      profile.skills,
      profile.preferredCategories,
      profile.minimumBudget ?? null,
      profile.preferredCurrency ?? null,
    ],
  );

  const row = result.rows[0];
  if (!row) return null;

  // A newly created profile should also receive listings collected before signup.
  await dbQuery(
    `INSERT INTO user_jobs (user_id, job_id)
     SELECT $1, id FROM jobs
     ON CONFLICT (user_id, job_id) DO NOTHING`,
    [userId],
  );

  return mapRow(row, row.updated_at);
}
