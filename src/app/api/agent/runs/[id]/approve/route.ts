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

/** Explicitly approves the plan only; it does not start execution or contact anyone. */
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<Response> {
  const user = await authenticateRequest(request);
  if (!user) return json({ error: "unauthorized" }, 401);

  const { id } = await context.params;
  if (!/^\d{1,18}$/.test(id) || BigInt(id) <= 0n) {
    return json({ error: "invalid_id" }, 400);
  }

  try {
    const result = await dbQuery(
      `UPDATE project_runs
          SET status = 'approved', approved_at = NOW(), updated_at = NOW()
        WHERE id = $1 AND user_id = $2 AND status = 'draft'
        RETURNING id, status, approved_at`,
      [id, user.id],
    );
    if (!result.rows[0]) {
      const exists = await dbQuery(
        "SELECT id, status FROM project_runs WHERE id = $1 AND user_id = $2 LIMIT 1",
        [id, user.id],
      );
      if (!exists.rows[0]) return json({ error: "run_not_found" }, 404);
      return json({ error: "invalid_transition", status: exists.rows[0].status }, 409);
    }
    return json({
      run: result.rows[0],
      message: "برنامه تأیید شد؛ این تأیید به معنی شروع اجرای خودکار یا ارسال پیشنهاد نیست.",
    });
  } catch {
    return json({ error: "service_unavailable" }, 503);
  }
}
