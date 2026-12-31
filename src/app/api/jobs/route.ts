import { authenticateRequest } from "@/lib/auth";
import { listJobs } from "@/lib/jobs/repository";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const allowedStatuses = new Set([
  "new",
  "review",
  "approved",
  "rejected",
  "in_progress",
  "completed",
]);
const allowedCategories = new Set([
  "video",
  "image",
  "graphic",
  "programming",
  "translation",
  "writing",
  "other",
]);

function json(data: unknown, status = 200): Response {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}

export async function GET(request: Request): Promise<Response> {
  const user = await authenticateRequest(request);
  if (!user) {
    return json({ error: "unauthorized", message: "ورود معتبر لازم است." }, 401);
  }

  const url = new URL(request.url);
  const rawLimit = Number(url.searchParams.get("limit") ?? 25);
  const rawOffset = Number(url.searchParams.get("offset") ?? 0);
  if (!Number.isInteger(rawLimit) || !Number.isInteger(rawOffset) || rawOffset < 0) {
    return json({ error: "invalid_pagination" }, 400);
  }

  const status = url.searchParams.get("status") || undefined;
  const category = url.searchParams.get("category") || undefined;
  if (status && !allowedStatuses.has(status)) {
    return json({ error: "invalid_status" }, 400);
  }
  if (category && !allowedCategories.has(category)) {
    return json({ error: "invalid_category" }, 400);
  }

  try {
    const jobs = await listJobs(user.id, {
      limit: Math.min(Math.max(rawLimit, 1), 100),
      offset: rawOffset,
      status,
      category,
    });
    return json({ jobs, pagination: { limit: Math.min(Math.max(rawLimit, 1), 100), offset: rawOffset } });
  } catch {
    return json({ error: "service_unavailable", message: "سرویس موقتاً در دسترس نیست." }, 503);
  }
}
