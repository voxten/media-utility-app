import { describe, expect, it } from "vitest";
import {
  compileOps,
  croppedSize,
  fitOps,
  isEdited,
  turnRect,
  unturnRect,
  withCrop,
  withQuarterTurn,
  withResolution,
  withScale,
  withSide,
} from "./operations";
import { createDefaultOperations, type ImageOperations } from "./types";

const landscape = (patch: Partial<ImageOperations>): ImageOperations => ({ ...createDefaultOperations(4000, 3000), ...patch });

describe("image tool operations", () => {
  it("rotates and flips a file whose size was never loaded", () => {
    const ops = landscape({ rotation: 90, flipH: true });
    expect(compileOps(ops, 3000, 4000)).toEqual({ rotate: 90, flip_h: true });
  });

  it("resizes a portrait photo by the same share instead of stretching it", () => {
    const ops = landscape({ resizeActive: true, targetWidth: 2000, targetHeight: 1500 });
    expect(compileOps(ops, 3000, 4000).resize).toEqual({ width: 1500, height: 2000, filter: "lanczos" });
  });

  it("keeps a free crop's share of each side", () => {
    const ops = landscape({ cropActive: true, cropX: 1000, cropY: 750, cropW: 2000, cropH: 1500 });
    expect(compileOps(ops, 2000, 1500).crop).toEqual({ x: 500, y: 375, width: 1000, height: 750 });
  });

  it("keeps a preset crop's ratio on a photo of another shape", () => {
    const ops = landscape({ cropActive: true, cropPreset: "1_1", cropX: 500, cropY: 0, cropW: 3000, cropH: 3000 });
    const crop = compileOps(ops, 3000, 4000).crop as { x: number; y: number; width: number; height: number };
    expect(crop.width).toBe(crop.height);
    expect(crop.x + crop.width).toBeLessThanOrEqual(3000);
    expect(crop.y + crop.height).toBeLessThanOrEqual(4000);
  });

  it("leaves edits on the photo they were made on unchanged", () => {
    const ops = landscape({ cropActive: true, cropX: 10, cropY: 20, cropW: 100, cropH: 200 });
    expect(fitOps(ops, 4000, 3000)).toMatchObject({ cropX: 10, cropY: 20, cropW: 100, cropH: 200 });
    expect(compileOps(createDefaultOperations(4000, 3000), 4000, 3000)).toEqual({});
  });

  const size = { width: 4000, height: 3000 };

  it("puts a crop drawn on a turned picture back on the file", () => {
    const rect = { x: 100, y: 200, w: 500, h: 700 };
    expect(turnRect({ x: 0, y: 0, w: 10, h: 20 }, { rotation: 90, flipH: false, flipV: false }, size)).toEqual({ x: 2980, y: 0, w: 20, h: 10 });
    for (const rotation of [0, 90, 180, 270]) {
      for (const flipH of [false, true]) {
        for (const flipV of [false, true]) {
          const turn = { rotation, flipH, flipV };
          expect(unturnRect(turnRect(rect, turn, size), turn, size)).toEqual(rect);
        }
      }
    }
  });

  it("sizes the cropped and turned picture without stretching it", () => {
    const cropped = withCrop(landscape({}), size, { x: 0, y: 0, w: 3000, h: 3000 }, "1_1");
    expect(withSide(cropped, size, "width", 600)).toMatchObject({ targetWidth: 600, targetHeight: 600 });
    const turned = withQuarterTurn(withSide(landscape({}), size, "width", 2000), true);
    expect(compileOps(turned, 4000, 3000)).toEqual({ rotate: 90, resize: { width: 1500, height: 2000, filter: "lanczos" } });
    expect(withSide(withQuarterTurn(landscape({}), true), size, "width", 300)).toMatchObject({ targetHeight: 400 });
  });

  it("follows a new crop with the size, unless the shape stays the same", () => {
    const half = withScale(landscape({}), size, 50);
    expect(withCrop(half, size, { x: 0, y: 0, w: 1000, h: 1000 }, "free")).toMatchObject({ targetWidth: 500, targetHeight: 500 });
    const story = withResolution(landscape({}), size, { width: 1080, height: 1920 });
    const smaller = withCrop(story, size, { x: 0, y: 0, w: 900, h: 1600 }, "9_16");
    expect(smaller).toMatchObject({ targetWidth: 1080, targetHeight: 1920 });
  });

  it("crops to a ready size of another shape", () => {
    const story = withResolution(landscape({}), size, { width: 1080, height: 1920 });
    expect(story).toMatchObject({ cropPreset: "9_16", cropH: 3000, cropW: 1688 });
    expect(croppedSize(story, size)).toEqual({ width: 1688, height: 3000 });
    const fullHd = withResolution(createDefaultOperations(3840, 2160), { width: 3840, height: 2160 }, { width: 1920, height: 1080 });
    expect(fullHd.cropActive).toBe(false);
  });

  it("turns a flipped picture the way it is seen", () => {
    expect(withQuarterTurn(landscape({}), true).rotation).toBe(90);
    expect(withQuarterTurn(landscape({ flipH: true }), true).rotation).toBe(270);
    expect(withQuarterTurn(landscape({ flipH: true, flipV: true }), false).rotation).toBe(270);
  });

  it("knows which files carry an edit", () => {
    expect(isEdited(undefined)).toBe(false);
    expect(isEdited(createDefaultOperations(10, 10))).toBe(false);
    expect(isEdited(landscape({ flipV: true }))).toBe(true);
  });
});
