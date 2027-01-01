import { describe, expect, it } from "vitest";
import {
  MAX_INPUT_IMAGE_BYTES,
  VIDEO_IMAGE_MODEL,
  VIDEO_TEXT_MODEL,
  validateVideoOptions,
  VideoProviderError,
} from "./video";

describe("validateVideoOptions", () => {
  it("defaults to a six-second text-to-video request", () => {
    expect(validateVideoOptions({})).toEqual({
      duration: 6,
      imageDataUrl: undefined,
      model: VIDEO_TEXT_MODEL,
      estimatedCostUsd: 0.36,
    });
  });

  it("accepts supported durations and calculates the displayed estimate", () => {
    expect(validateVideoOptions({ duration: 20 }).estimatedCostUsd).toBe(1.2);
    expect(validateVideoOptions({ duration: 12 }).duration).toBe(12);
  });

  it("rejects durations outside the provider allowlist", () => {
    expect(() => validateVideoOptions({ duration: 7 })).toThrow(VideoProviderError);
    expect(() => validateVideoOptions({ duration: 21 })).toThrow(VideoProviderError);
  });

  it("selects image-to-video for a valid supported data URL", () => {
    const base64 = Buffer.from("sample-image").toString("base64");
    const result = validateVideoOptions({ imageDataUrl: `data:image/png;base64,${base64}` });
    expect(result.model).toBe(VIDEO_IMAGE_MODEL);
    expect(result.imageDataUrl).toContain("data:image/png;base64,");
  });

  it("rejects unsupported image MIME types and malformed base64", () => {
    expect(() => validateVideoOptions({ imageDataUrl: "data:image/gif;base64,YQ==" })).toThrow(VideoProviderError);
    expect(() => validateVideoOptions({ imageDataUrl: "data:image/png;base64,not base64" })).toThrow(VideoProviderError);
  });

  it("rejects images larger than three megabytes", () => {
    const oversized = Buffer.alloc(MAX_INPUT_IMAGE_BYTES + 1).toString("base64");
    expect(() => validateVideoOptions({ imageDataUrl: `data:image/jpeg;base64,${oversized}` })).toThrow(VideoProviderError);
  });
});
