import { dbQuery } from "../db";
import type { DiscoveredJob } from "../sources/types";

export interface SaveJobsResult {
  processed: number;
  ids: number[];
}

function validDate(value?: string): Date | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function validAmount(value?: number): number | null {
  return typeof value === "number" && Number.isFinite(value) && value >= 0
    ? value
    : null;
}

/** Save a public opportunity and associate it with the authenticated user. */
export async function saveDiscoveredJobs(
  jobs: DiscoveredJob[],
  userId: string,
): Promise<SaveJobsResult> {
  const ids: number[] = [];

  for (const job of jobs) {
    if (!job.source.trim() || !job.externalId.trim() || !job.title.trim()) {
      continue;
    }

    const currency = job.currency?.trim().toUpperCase();
    const result = await dbQuery<{ id: string }>(
      `INSERT INTO jobs (
        source, external_id, title, description, url, category,
        budget_min, budget_max, currency, deadline, published_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
      ON CONFLICT (source, external_id) DO UPDATE SET
        title = EXCLUDED.title,
        description = EXCLUDED.description,
        url = EXCLUDED.url,
        category = EXCLUDED.category,
        budget_min = EXCLUDED.budget_min,
        budget_max = EXCLUDED.budget_max,
        currency = EXCLUDED.currency,
        deadline = EXCLUDED.deadline,
        published_at = EXCLUDED.published_at,
        updated_at = NOW()
      RETURNING id`,
      [
        job.source.trim(),
        job.externalId.trim(),
        job.title.trim(),
        job.description?.trim() ?? "",
        job.url,
        job.category,
        validAmount(job.budgetMin),
        validAmount(job.budgetMax),
        currency && /^[A-Z]{3}$/.test(currency) ? currency : null,
        validDate(job.deadline),
        validDate(job.publishedAt),
      ],
    );

    const id = result.rows[0]?.id;
    if (!id) continue;

    await dbQuery(
      `INSERT INTO user_jobs (user_id, job_id)
       VALUES ($1, $2)
       ON CONFLICT (user_id, job_id) DO NOTHING`,
      [userId, id],
    );
    ids.push(Number(id));
  }

  return { processed: ids.length, ids };
}

export interface JobListItem {
  id: string;
  source: string;
  external_id: string;
  title: string;
  description: string;
  url: string;
  category: string;
  status: string;
  currency: string | null;
  budget_min: string | null;
  budget_max: string | null;
  published_at: Date | null;
  deadline: Date | null;
  created_at: Date;
}

export async function listJobs(
  userId: string,
  options?: {
    limit?: number;
    offset?: number;
    status?: string;
    category?: string;
  },
): Promise<JobListItem[]> {
  const limit = Math.min(Math.max(options?.limit ?? 25, 1), 100);
  const offset = Math.max(options?.offset ?? 0, 0);
  const values: unknown[] = [userId];
  const filters = ["uj.user_id = $1"];

  if (options?.status) {
    values.push(options.status);
    filters.push(`j.status = $${values.length}`);
  }
  if (options?.category) {
    values.push(options.category);
    filters.push(`j.category = $${values.length}`);
  }

  values.push(limit, offset);
  const result = await dbQuery<JobListItem>(
    `SELECT j.id, j.source, j.external_id, j.title, j.description, j.url,
            j.category, j.status, j.currency, j.budget_min, j.budget_max,
            j.published_at, j.deadline, j.created_at
       FROM jobs j
       INNER JOIN user_jobs uj ON uj.job_id = j.id
      WHERE ${filters.join(" AND ")}
      ORDER BY uj.created_at DESC
      LIMIT $${values.length - 1} OFFSET $${values.length}`,
    values,
  );

  return result.rows;
}

/** Save public listings once and expose them to every user with a saved candidate profile. */
export async function saveDiscoveredJobsForAllProfiles(
  jobs: DiscoveredJob[],
): Promise<SaveJobsResult> {
  const ids: number[] = [];

  for (const job of jobs) {
    if (!job.source.trim() || !job.externalId.trim() || !job.title.trim()) continue;

    const currency = job.currency?.trim().toUpperCase();
    const result = await dbQuery<{ id: string }>(
      `INSERT INTO jobs (
        source, external_id, title, description, url, category,
        budget_min, budget_max, currency, deadline, published_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
      ON CONFLICT (source, external_id) DO UPDATE SET
        title = EXCLUDED.title,
        description = EXCLUDED.description,
        url = EXCLUDED.url,
        category = EXCLUDED.category,
        budget_min = EXCLUDED.budget_min,
        budget_max = EXCLUDED.budget_max,
        currency = EXCLUDED.currency,
        deadline = EXCLUDED.deadline,
        published_at = EXCLUDED.published_at,
        updated_at = NOW()
      RETURNING id`,
      [
        job.source.trim(),
        job.externalId.trim(),
        job.title.trim(),
        job.description?.trim() ?? "",
        job.url,
        job.category,
        validAmount(job.budgetMin),
        validAmount(job.budgetMax),
        currency && /^[A-Z]{3}$/.test(currency) ? currency : null,
        validDate(job.deadline),
        validDate(job.publishedAt),
      ],
    );

    const id = result.rows[0]?.id;
    if (!id) continue;

    await dbQuery(
      `INSERT INTO user_jobs (user_id, job_id)
       SELECT user_id, $1
         FROM candidate_profiles
       ON CONFLICT (user_id, job_id) DO NOTHING`,
      [id],
    );
    ids.push(Number(id));
  }

  return { processed: ids.length, ids };
}
