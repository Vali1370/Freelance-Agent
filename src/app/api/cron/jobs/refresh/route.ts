import { timingSafeEqual } from "node:crypto";
import { saveDiscoveredJobsForAllProfiles } from "@/lib/jobs/repository";
import { discoverJobs } from "@/lib/sources";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function json(data: unknown, status = 200): Response {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

function authorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  const supplied = request.headers.get("authorization") ?? "";
  if (!secret || !supplied.startsWith("Bearer ")) return false;

  const expected = Buffer.from(`Bearer ${secret}`);
  const actual = Buffer.from(supplied);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

/** Server-only scheduled ingestion. Never expose CRON_SECRET to web or mobile clients. */
export async function GET(request: Request): Promise<Response> {
  if (!process.env.CRON_SECRET) {
    return json({ error: "cron_not_configured" }, 503);
  }
  if (!authorized(request)) {
    return json({ error: "unauthorized" }, 401);
  }

  try {
    const result = await discoverJobs();
    if (result.sourcesCount > 0 && result.failedSources === result.sourcesCount) {
      return json({
        error: "all_sources_failed",
        sourcesCount: result.sourcesCount,
        failedSources: result.failedSources,
      }, 502);
    }

    const saved = await saveDiscoveredJobsForAllProfiles(result.jobs);
    return json({
      success: true,
      discovered: result.jobs.length,
      stored: saved.processed,
      notifications: saved.notifications,
      sourcesCount: result.sourcesCount,
      failedSources: result.failedSources,
    });
  } catch {
    return json({ error: "scheduled_refresh_failed" }, 503);
  }
}
