export type JobCategory =
  | "video"
  | "image"
  | "graphic"
  | "programming"
  | "translation"
  | "writing"
  | "other";

export interface DiscoveredJob {
  externalId: string;
  source: string;
  title: string;
  description: string;
  url: string;
  category: JobCategory;
  budgetMin?: number;
  budgetMax?: number;
  currency?: string;
  deadline?: string;
  publishedAt?: string;
}

export interface JobSource {
  name: string;
  discover(): Promise<DiscoveredJob[]>;
}
