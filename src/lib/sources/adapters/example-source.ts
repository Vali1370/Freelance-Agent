import type { DiscoveredJob, JobSource } from "../types";

/**
 * Placeholder only. Replace with an official API or permitted public feed.
 * Do not add scraping that bypasses login, paywalls, CAPTCHAs, or rate limits.
 */
export class ExampleSource implements JobSource {
  name = "example-public-source";

  async discover(): Promise<DiscoveredJob[]> {
    return [];
  }
}
