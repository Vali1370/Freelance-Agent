import { describe, expect, it } from "vitest";
import type { JobListItem } from "./repository";
import { normalizeCandidateProfile, scoreJob } from "./scoring";

function makeJob(currency: string | null, budget: string | null): JobListItem {
  return {
    id: "job-1",
    source: "test",
    external_id: "external-1",
    title: "Persian video editing",
    description: "We need Persian video editing and motion graphics for a short promotional film. Please provide examples and delivery schedule.",
    url: "https://example.com/job",
    category: "video",
    status: "open",
    currency,
    budget_min: budget,
    budget_max: budget,
    published_at: null,
    deadline: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    created_at: new Date(),
  };
}

describe("currency-safe opportunity scoring", () => {
  it("compares a job budget when currencies match", () => {
    const result = scoreJob(makeJob("USD", "150"), {
      skills: ["video editing"],
      preferredCategories: ["video"],
      minimumBudget: 100,
      preferredCurrency: "USD",
    });

    expect(result.breakdown.budget).toBe(100);
    expect(result.cautions).not.toContain(
      "ارز پروژه (USD) با ارز حداقل بودجه (USD) متفاوت است؛ تبدیل ارز انجام نشده.",
    );
  });

  it("does not compare different currencies without an exchange rate", () => {
    const result = scoreJob(makeJob("AED", "150"), {
      skills: ["video editing"],
      preferredCategories: ["video"],
      minimumBudget: 100,
      preferredCurrency: "USD",
    });

    expect(result.breakdown.budget).toBe(50);
    expect(result.cautions.some((item) => item.includes("تبدیل ارز انجام نشده"))).toBe(true);
  });

  it("keeps budget neutral when the candidate currency is missing", () => {
    const result = scoreJob(makeJob("USD", "150"), {
      skills: [],
      preferredCategories: [],
      minimumBudget: 100,
    });

    expect(result.breakdown.budget).toBe(50);
    expect(result.cautions.some((item) => item.includes("ارز حداقل بودجه"))).toBe(true);
  });

  it("normalizes a valid preferred currency and rejects malformed codes", () => {
    expect(normalizeCandidateProfile({
      skills: ["Video Editing"],
      preferredCategories: ["Video"],
      minimumBudget: 100,
      preferredCurrency: " usd ",
    })?.preferredCurrency).toBe("USD");

    expect(normalizeCandidateProfile({
      skills: [],
      preferredCategories: [],
      minimumBudget: 100,
      preferredCurrency: "US DOLLAR",
    })?.preferredCurrency).toBeUndefined();
  });
});
