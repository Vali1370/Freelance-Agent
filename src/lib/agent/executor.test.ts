import { describe, expect, it } from "vitest";
import { canExecuteCategory } from "./executor";

describe("execution capability registry", () => {
  it("allows supported text and image deliverables", () => {
    expect(canExecuteCategory("writing")).toBe(true);
    expect(canExecuteCategory("translation")).toBe(true);
    expect(canExecuteCategory("programming")).toBe(true);
    expect(canExecuteCategory("image")).toBe(true);
    expect(canExecuteCategory("graphic")).toBe(true);
  });

  it("keeps queued video work outside the synchronous text/image executor", () => {
    expect(canExecuteCategory("video")).toBe(false);
    expect(canExecuteCategory("unknown")).toBe(false);
  });
});
