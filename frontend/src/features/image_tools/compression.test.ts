import { describe, expect, it } from "vitest";
import { compressionParams, currentMode, DEFAULT_COMPRESSION, modesFor, outputFormat, withMode } from "./compression";

describe("image compression", () => {
  it("reads the output format from the file when it is kept", () => {
    expect(outputFormat("original", "C:\\a.JPG")).toBe("jpeg");
    expect(outputFormat("original", "C:\\scan.tif")).toBe("tiff");
    expect(outputFormat("webp", "C:\\a.JPG")).toBe("webp");
  });

  it("offers only what a format can do", () => {
    expect(modesFor("jpeg")).not.toContain("lossless");
    expect(modesFor("tiff")).toEqual([]);
    expect(currentMode({ ...DEFAULT_COMPRESSION, mode: "lossless" }, "jpeg")).toBe("quality");
    expect(currentMode({ ...DEFAULT_COMPRESSION, mode: "lossless" }, "webp")).toBe("lossless");
  });

  it("limits the size of every format at once and lifts the limit at once", () => {
    const limited = { ...DEFAULT_COMPRESSION, ...withMode(DEFAULT_COMPRESSION, "jpeg", "target") };
    expect(limited).toMatchObject({ mode: "target", pngMode: "target" });
    expect(withMode(limited, "png", "colors")).toEqual({ mode: "quality", pngMode: "colors" });
    expect(withMode(limited, "webp", "lossless")).toEqual({ mode: "lossless", pngMode: "lossless" });
  });

  it("keeps the PNG choice when another format changes", () => {
    const colors = { ...DEFAULT_COMPRESSION, pngMode: "colors" as const };
    expect(withMode(colors, "webp", "lossless")).toEqual({ mode: "lossless", pngMode: "colors" });
  });

  it("sends the size limit only when it is used", () => {
    expect(compressionParams(DEFAULT_COMPRESSION)).not.toHaveProperty("targetKb");
    expect(compressionParams({ ...DEFAULT_COMPRESSION, mode: "target", targetKb: "" })).toMatchObject({ targetKb: 500 });
  });
});
