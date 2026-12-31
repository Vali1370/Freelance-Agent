import { authenticateRequest } from "@/lib/auth";
import { listJobs } from "@/lib/jobs/repository";
import { getCandidateProfile } from "@/lib/jobs/profile-repository";
import {
  normalizeCandidateProfile,
  scoreJob,
} from "@/lib/jobs/scoring";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function json(data: unknown, status = 200): Response {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}

/** Score only jobs already associated with the authenticated user. */
export async function POST(request: Request): Promise<Response> {
  const user = await authenticateRequest(request);
  if (!user) return json({ error: "unauthorized", message: "ورود معتبر لازم است." }, 401);

  let body: unknown = undefined;
  const rawBody = await request.text();
  if (rawBody.trim()) {
    try {
      body = JSON.parse(rawBody) as unknown;
    } catch {
      return json({ error: "invalid_json" }, 400);
    }
  }

  try {
    const profile = body === undefined
      ? await getCandidateProfile(user.id)
      : normalizeCandidateProfile(body);
    if (!profile) return json({ error: "invalid_profile" }, 400);

    const jobs = await listJobs(user.id, { limit: 100, offset: 0 });
    const recommendations = jobs
      .map((job) => ({ job, evaluation: scoreJob(job, profile) }))
      .sort((a, b) => b.evaluation.score - a.evaluation.score);

    return json({
      recommendations,
      scoring: {
        version: 1,
        method: "deterministic",
        note: "امتیازها بر اساس اطلاعات موجود پروژه و ترجیحات ارسالی محاسبه می‌شوند؛ تضمین‌کننده استخدام یا درآمد نیستند.",
      },
    });
  } catch {
    return json({ error: "service_unavailable", message: "ارزیابی پروژه‌ها موقتاً در دسترس نیست." }, 503);
  }
}
