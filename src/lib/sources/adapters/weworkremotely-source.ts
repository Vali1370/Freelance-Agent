import { XMLParser } from "fast-xml-parser";
import type { DiscoveredJob, JobSource } from "../types";
import { fetchPublicFeed, inferCategory, safeListingUrl, stripHtml } from "../http";

const FEED_URL = "https://weworkremotely.com/remote-jobs.rss";
const parser = new XMLParser({ ignoreAttributes: false, trimValues: true });

function asText(value: unknown): string {
  if (typeof value === "string" || typeof value === "number") return String(value).trim();
  if (value && typeof value === "object" && "#text" in value) {
    return asText((value as { "#text": unknown })["#text"]);
  }
  return "";
}

export class WeWorkRemotelySource implements JobSource {
  name = "We Work Remotely";

  async discover(): Promise<DiscoveredJob[]> {
    const xml = await fetchPublicFeed(FEED_URL);
    const parsed = parser.parse(xml) as {
      rss?: { channel?: { item?: unknown | unknown[] } };
    };
    const rawItems = parsed.rss?.channel?.item;
    const items = Array.isArray(rawItems) ? rawItems : rawItems ? [rawItems] : [];
    const jobs: DiscoveredJob[] = [];

    for (const raw of items) {
      if (!raw || typeof raw !== "object") continue;
      const item = raw as Record<string, unknown>;
      const title = asText(item.title);
      const url = safeListingUrl(asText(item.link), "weworkremotely.com");
      const externalId = asText(item.guid) || url || "";
      if (!title || !url || !externalId) continue;

      const categoryText = [
        title,
        asText(item.category),
        asText(item["wwr:category"]),
      ].join(" ");
      const description = stripHtml(asText(item.description));
      const publishedAt = asText(item.pubDate);
      jobs.push({
        externalId,
        source: this.name,
        title,
        description: description.slice(0, 12_000),
        url,
        category: inferCategory(categoryText),
        ...(publishedAt && !Number.isNaN(Date.parse(publishedAt)) ? { publishedAt: new Date(publishedAt).toISOString() } : {}),
      });
    }
    return jobs;
  }
}
