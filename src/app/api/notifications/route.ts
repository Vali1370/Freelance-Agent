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

/** List only the authenticated user's alerts. */
export async function GET(request: Request): Promise<Response> {
  const user = await authenticateRequest(request);
  if (!user) return json({ error: "unauthorized" }, 401);

  const url = new URL(request.url);
  const unreadOnly = url.searchParams.get("unread") === "true";
  try {
    const result = await dbQuery(
      `SELECT n.id, n.title, n.body, n.score, n.matched_skills,
              n.reasons, n.cautions, n.read_at, n.created_at,
              j.url AS job_url, j.source AS job_source, j.category AS job_category
         FROM notifications n
         INNER JOIN jobs j ON j.id = n.job_id
        WHERE n.user_id = $1
          AND ($2::boolean = false OR n.read_at IS NULL)
        ORDER BY n.created_at DESC
        LIMIT 100`,
      [user.id, unreadOnly],
    );
    const count = await dbQuery<{ count: string }>(
      "SELECT COUNT(*)::text AS count FROM notifications WHERE user_id = $1 AND read_at IS NULL",
      [user.id],
    );
    return json({ notifications: result.rows, unreadCount: Number(count.rows[0]?.count ?? 0) });
  } catch {
    return json({ error: "service_unavailable" }, 503);
  }
}

/** Mark selected alerts (or all alerts) as read for this user only. */
export async function PATCH(request: Request): Promise<Response> {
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
  const input = body as { ids?: unknown; all?: unknown };
  if (input.all === true) {
    try {
      const result = await dbQuery(
        "UPDATE notifications SET read_at = NOW() WHERE user_id = $1 AND read_at IS NULL",
        [user.id],
      );
      return json({ updated: result.rowCount ?? 0 });
    } catch {
      return json({ error: "service_unavailable" }, 503);
    }
  }
  if (!Array.isArray(input.ids) || input.ids.length < 1 || input.ids.length > 100 ||
      !input.ids.every((id) => typeof id === "string" && /^\\d+$/.test(id))) {
    return json({ error: "invalid_ids" }, 400);
  }
  try {
    const result = await dbQuery(
      "UPDATE notifications SET read_at = NOW() WHERE user_id = $1 AND id = ANY($2::bigint[]) AND read_at IS NULL",
      [user.id, input.ids],
    );
    return json({ updated: result.rowCount ?? 0 });
  } catch {
    return json({ error: "service_unavailable" }, 503);
  }
}
