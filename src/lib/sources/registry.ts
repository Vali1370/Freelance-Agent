import type { JobSource } from "./types";
import { normalizeJobs } from "./normalize";

export class SourceRegistry {
  private readonly sources: JobSource[] = [];

  register(source: JobSource): void {
    this.sources.push(source);
  }

  async discoverAll() {
    const results = await Promise.allSettled(
      this.sources.map((source) => source.discover())
    );

    const jobs = results.flatMap((result) =>
      result.status === "fulfilled" ? result.value : []
    );

    return {
      jobs: normalizeJobs(jobs),
      sourcesCount: this.sources.length,
      failedSources: results.filter((result) => result.status === "rejected").length,
    };
  }
}
