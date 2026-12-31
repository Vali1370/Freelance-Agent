import { authenticateRequest } from "@/lib/auth";
import { dbQuery } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function json(data: unknown, status = 200): Response {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<Response> {
  const user = await authenticateRequest(request);
  if (!user) return json({ error: "unauthorized" }, 401);

  const { id } = await context.params;
  if (!/^\d{1,18}$/.test(id) || /^0+$/.test(id)) {
    return json({ error: "invalid_id" }, 400);
  }

  try {
    const runResult = await dbQuery(
      `SELECT r.id, r.job_id, r.status, r.scope, r.plan,
              r.estimated_hours_min, r.estimated_hours_max,
              r.approved_at, r.created_at, r.updated_at,
              j.title AS job_title, j.source AS job_source, j.url AS job_url
         FROM project_runs r
         INNER JOIN jobs j ON j.id = r.job_id
        WHERE r.id = $1 AND r.user_id = $2
        LIMIT 1`,
      [id, user.id],
    );
    const run = runResult.rows[0];
    if (!run) return json({ error: "run_not_found" }, 404);

    const [steps, artifacts] = await Promise.all([
      dbQuery(
        `SELECT id, step_order, title, description, status, result, created_at, updated_at
           FROM project_run_steps
          WHERE run_id = $1
          ORDER BY step_order ASC`,
        [id],
      ),
      dbQuery(
        `SELECT id, artifact_type, file_name, mime_type, byte_size, created_at
           FROM project_run_artifacts
          WHERE run_id = $1 AND user_id = $2
          ORDER BY id ASC`,
        [id, user.id],
      ),
    ]);
    return json({ run, steps: steps.rows, artifacts: artifacts.rows });
  } catch {
    return json({ error: "service_unavailable" }, 503);
  }
}
