import { describe, expect, it } from "vitest";
import type { VideoInfo } from "../../lib/types";
import { filmLength, hasOtherShape, moveClip, nearestAspect, type MontageClip } from "./clips";

const media = (width: number, height: number) => ({ width, height }) as VideoInfo;
const clip = (id: number, start: number, end: number, size = media(1920, 1080)): MontageClip => ({ id, media: size, start, end });

describe("montage clips", () => {
  it("adds up the cuts and takes off the crossfades", () => {
    const clips = [clip(1, 1, 6), clip(2, 0, 0.4), clip(3, 2, 7)];
    expect(filmLength(clips, false)).toBeCloseTo(10.4);
    expect(filmLength(clips, true)).toBeCloseTo(10);
    expect(filmLength([], true)).toBe(0);
  });

  it("proposes the shape closest to the clip", () => {
    expect(nearestAspect(media(1920, 1080))).toBe("16_9");
    expect(nearestAspect(media(1080, 1920))).toBe("9_16");
    expect(nearestAspect(media(1000, 1100))).toBe("1_1");
  });

  it("notices clips that do not fill the film's shape", () => {
    expect(hasOtherShape([clip(1, 0, 1), clip(2, 0, 1, media(854, 480))], "16_9")).toBe(false);
    expect(hasOtherShape([clip(1, 0, 1), clip(2, 0, 1, media(1080, 1920))], "16_9")).toBe(true);
  });

  it("moves a clip only within the list", () => {
    const clips = [clip(1, 0, 1), clip(2, 0, 1), clip(3, 0, 1)];
    expect(moveClip(clips, 0, 2).map((c) => c.id)).toEqual([2, 3, 1]);
    expect(moveClip(clips, 0, -1)).toBe(clips);
    expect(moveClip(clips, 2, 3)).toBe(clips);
  });
});
