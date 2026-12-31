import type { DiscoveredJob, JobSource } from "../types";
import { fetchPublicFeed, inferCategory, safeListingUrl, stripHtml } from "../http";

const FEED_URL = "https://remoteok.com/api";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export class RemoteOkSource implements JobSource {
  name = "Remote OK";

  async discover(): Promise<DiscoveredJob[]> {
    const body = await fetchPublicFeed(FEED_URL);
    const parsed: unknown = JSON.parse(body);
    if (!Array.isArray(parsed)) throw new Error("Remote OK returned an unexpected feed format.");

    const jobs: DiscoveredJob[] = [];
    for (const item of parsed) {
      if (!isRecord(item)) continue;
      const id = String(item.id ?? item.slug ?? "").trim();
      const title = text(item.position) || text(item.title);
      const url = safeListingUrl(item.url, "remoteok.com");
      if (!id || !title || !url) continue;

      const tags = Array.isArray(item.tags)
        ? item.tags.filter((tag): tag is string => typeof tag === "string")
        : [];
      const description = stripHtml(text(item.description));
      const publishedAt = text(item.date);
      jobs.push({
        externalId: id,
        source: this.name,
        title,
        description: description.slice(0, 12_000),
        url,
        category: inferCategory(`${title} ${tags.join(" ")}`),
        ...(publishedAt && !Number.isNaN(Date.parse(publishedAt)) ? { publishedAt } : {}),
      });
    }
    return jobs;
  }
}
