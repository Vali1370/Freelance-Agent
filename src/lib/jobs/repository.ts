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

/**
 * Insert discovered jobs and refresh their descriptive fields on duplicates.
 * Existing workflow status is deliberately preserved on conflict.
 */
export async function saveDiscoveredJobs(
  jobs: DiscoveredJob[],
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

    if (result.rows[0]) ids.push(Number(result.rows[0].id));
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
  created_at: Date;
}

export async function listJobs(options?: {
  limit?: number;
  offset?: number;
  status?: string;
  category?: string;
}): Promise<JobListItem[]> {
  const limit = Math.min(Math.max(options?.limit ?? 25, 1), 100);
  const offset = Math.max(options?.offset ?? 0, 0);
  const values: unknown[] = [];
  const filters: string[] = [];

  if (options?.status) {
    values.push(options.status);
    filters.push(`status = $${values.length}`);
  }
  if (options?.category) {
    values.push(options.category);
    filters.push(`category = $${values.length}`);
  }

  values.push(limit, offset);
  const result = await dbQuery<JobListItem>(
    `SELECT id, source, external_id, title, description, url, category,
            status, currency, budget_min, budget_max, published_at, created_at
       FROM jobs
       ${filters.length ? `WHERE ${filters.join(" AND ")}` : ""}
      ORDER BY created_at DESC
      LIMIT $${values.length - 1} OFFSET $${values.length}`,
    values,
  );

  return result.rows;
}
