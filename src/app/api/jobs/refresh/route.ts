import { authenticateRequest } from "@/lib/auth";
import { saveDiscoveredJobs } from "@/lib/jobs/repository";
import { discoverJobs } from "@/lib/sources";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function json(data: unknown, status = 200): Response {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}

/** Manually refresh public feeds and associate discovered listings with this user. */
export async function POST(request: Request): Promise<Response> {
  const user = await authenticateRequest(request);
  if (!user) return json({ error: "unauthorized", message: "ورود معتبر لازم است." }, 401);

  try {
    const result = await discoverJobs();
    if (result.failedSources === result.sourcesCount && result.sourcesCount > 0) {
      return json({
        error: "all_sources_failed",
        message: "هیچ‌کدام از منابع عمومی در دسترس نبودند.",
        sourcesCount: result.sourcesCount,
        failedSources: result.failedSources,
      }, 502);
    }

    const saved = await saveDiscoveredJobs(result.jobs, user.id);
    return json({
      discovered: result.jobs.length,
      saved: saved.processed,
      sourcesCount: result.sourcesCount,
      failedSources: result.failedSources,
      attribution: [
        { name: "Remote OK", url: "https://remoteok.com/faq" },
        { name: "We Work Remotely", url: "https://weworkremotely.com/remote-job-rss-feed" },
      ],
    });
  } catch {
    return json({ error: "refresh_failed", message: "به‌روزرسانی فرصت‌ها ناموفق بود." }, 503);
  }
}
