import { authenticateRequest } from "@/lib/auth";
import { dbQuery } from "@/lib/db";
import { buildProjectPlan } from "@/lib/agent/planner";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function json(data: unknown, status = 200): Response {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}

function validId(value: unknown): string | null {
  if (typeof value !== "string" && typeof value !== "number") return null;
  const text = String(value);
  return /^\d{1,18}$/.test(text) && !/^0+$/.test(text) ? text : null;
}

/** List the authenticated user's planning runs. */
export async function GET(request: Request): Promise<Response> {
  const user = await authenticateRequest(request);
  if (!user) return json({ error: "unauthorized" }, 401);

  try {
    const result = await dbQuery(
      `SELECT r.id, r.job_id, r.status, r.scope, r.plan,
              r.estimated_hours_min, r.estimated_hours_max,
              r.approved_at, r.created_at, r.updated_at,
              r.provider_status,
              j.title AS job_title, j.source AS job_source, j.category AS category,
              COALESCE((
                SELECT json_agg(json_build_object(
                  'id', a.id,
                  'artifact_type', a.artifact_type,
                  'file_name', a.file_name,
                  'mime_type', a.mime_type,
                  'byte_size', a.byte_size
                ) ORDER BY a.id)
                  FROM project_run_artifacts a
                 WHERE a.run_id = r.id AND a.user_id = r.user_id
              ), '[]'::json) AS artifacts
         FROM project_runs r
         INNER JOIN jobs j ON j.id = r.job_id
        WHERE r.user_id = $1
        ORDER BY r.created_at DESC
        LIMIT 100`,
      [user.id],
    );
    return json({ runs: result.rows });
  } catch {
    return json({ error: "service_unavailable" }, 503);
  }
}

/** Create a planning-only run for a job already linked to this user. */
export async function POST(request: Request): Promise<Response> {
  const user = await authenticateRequest(request);
  if (!user) return json({ error: "unauthorized" }, 401);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: "invalid_json" }, 400);
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return json({ error: "invalid_payload" }, 400);
  }

  const input = body as { jobId?: unknown; scope?: unknown };
  const jobId = validId(input.jobId);
  if (!jobId) return json({ error: "invalid_job_id" }, 400);
  if (input.scope !== undefined && typeof input.scope !== "string") {
    return json({ error: "invalid_scope" }, 400);
  }
  const scope = typeof input.scope === "string" ? input.scope.trim() : "";
  if (scope.length > 2000) return json({ error: "scope_too_long" }, 400);

  try {
    const jobResult = await dbQuery<{
      id: string;
      title: string;
      description: string;
      category: string;
    }>(
      `SELECT j.id, j.title, j.description, j.category
         FROM jobs j
         INNER JOIN user_jobs uj ON uj.job_id = j.id
        WHERE j.id = $1 AND uj.user_id = $2
        LIMIT 1`,
      [jobId, user.id],
    );
    const job = jobResult.rows[0];
    if (!job) return json({ error: "job_not_found" }, 404);

    const plan = buildProjectPlan({
      title: job.title,
      description: job.description,
      category: job.category,
      scope,
    });

    const result = await dbQuery<{ id: string }>(
      `WITH created AS (
         INSERT INTO project_runs (
           user_id, job_id, status, scope, plan,
           estimated_hours_min, estimated_hours_max
         ) VALUES ($1, $2, 'draft', $3, $4::jsonb, $5, $6)
         RETURNING id
       ), inserted_steps AS (
         INSERT INTO project_run_steps (run_id, step_order, title, description)
         SELECT created.id, (step.ordinality)::smallint,
                step.value->>'title', step.value->>'description'
           FROM created
           CROSS JOIN LATERAL jsonb_array_elements($7::jsonb)
             WITH ORDINALITY AS step(value, ordinality)
         RETURNING id
       )
       SELECT created.id FROM created`,
      [
        user.id,
        job.id,
        scope,
        JSON.stringify(plan),
        plan.estimatedHours.min,
        plan.estimatedHours.max,
        JSON.stringify(plan.steps),
      ],
    );
    const runId = result.rows[0]?.id;
    if (!runId) return json({ error: "create_failed" }, 500);

    return json({
      run: {
        id: runId,
        jobId: job.id,
        jobTitle: job.title,
        status: "draft",
        plan,
      },
      message: "برنامه اولیه ساخته شد؛ هنوز هیچ کاری روی پروژه اجرا نشده است.",
    }, 201);
  } catch {
    return json({ error: "service_unavailable" }, 503);
  }
}
