import { describe, expect, it } from "vitest";
import { buildProjectPlan } from "./planner";

describe("buildProjectPlan", () => {
  it("creates a planning-only video workflow with bounded estimates", () => {
    const plan = buildProjectPlan({
      title: "Edit a short video",
      description: "Edit clips and add captions",
      category: "video",
      scope: "Create a 60-second social clip",
    });

    expect(plan.mode).toBe("planning_only");
    expect(plan.category).toBe("video");
    expect(plan.estimatedHours).toEqual({ min: 3, max: 12 });
    expect(plan.steps.length).toBeGreaterThan(0);
    expect(plan.safeguards).toContain("هیچ پیام یا پیشنهادی برای مشتری ارسال نمی‌شود.");
  });

  it("falls back safely for an unknown category", () => {
    const plan = buildProjectPlan({
      title: "Unclassified task",
      description: "",
      category: "unknown",
      scope: "",
    });

    expect(plan.category).toBe("other");
    expect(plan.summary).toBe("Unclassified task");
  });

  it("uses the supplied scope as the plan summary", () => {
    const plan = buildProjectPlan({
      title: "Translation",
      description: "Translate a document",
      category: "translation",
      scope: "Translate 10 pages into Persian",
    });

    expect(plan.summary).toBe("Translate 10 pages into Persian");
  });
});
