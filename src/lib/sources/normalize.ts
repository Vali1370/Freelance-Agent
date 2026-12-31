import type { DiscoveredJob } from "./types";

export function normalizeJobs(jobs: DiscoveredJob[]): DiscoveredJob[] {
  const unique = new Map<string, DiscoveredJob>();

  for (const job of jobs) {
    if (!job.title?.trim() || !job.url?.trim() || !job.source?.trim()) continue;

    try {
      const parsedUrl = new URL(job.url);
      if (!["http:", "https:"].includes(parsedUrl.protocol)) continue;

      const key = `${job.source}:${job.externalId || parsedUrl.href}`;
      if (!unique.has(key)) {
        unique.set(key, {
          ...job,
          title: job.title.trim(),
          description: job.description?.trim() || "",
          url: parsedUrl.href,
        });
      }
    } catch {
      continue;
    }
  }

  return [...unique.values()];
}
