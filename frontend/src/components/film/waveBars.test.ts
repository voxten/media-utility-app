import { describe, expect, it } from "vitest";
import { waveBars } from "./waveBars";

describe("waveBars", () => {
  it("gives as many bars as asked, the loudest at full height", () => {
    const bars = waveBars([0.1, 0.1, 0.4, 0.4, 0.2, 0.2], 3);
    expect(bars).toHaveLength(3);
    expect(bars[1]).toBe(1);
    expect(bars[0]).toBeLessThan(bars[2]);
  });

  it("covers the recording to its last point", () => {
    const points = Array<number>(1001).fill(0);
    points[1000] = 1;
    const bars = waveBars(points, 7);
    expect(bars[6]).toBe(1);
    expect(bars.slice(0, 6)).toEqual([0, 0, 0, 0, 0, 0]);
  });

  it("repeats points when there are fewer of them than bars", () => {
    expect(waveBars([1, 0], 4)).toEqual([1, 1, 0, 0]);
  });

  it("stays flat for silence and before the sound is read", () => {
    expect(waveBars([0, 0, 0], 3)).toEqual([0, 0, 0]);
    expect(waveBars([], 2)).toEqual([0, 0]);
    expect(waveBars([1], 0)).toEqual([]);
  });
});
