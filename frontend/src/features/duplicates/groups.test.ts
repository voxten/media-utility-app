import { describe, expect, it } from "vitest";
import { folderIn, groupsBetween, groupTops, LINE_HEIGHT, nearestLeft, ROW_HEIGHT, toGroup, withoutFiles, type MediaItem } from "./groups";

const file = (path: string, width = 100, size = 10): MediaItem => ({
  path,
  filename: path,
  size,
  width,
  height: width,
  duration: null,
  thumb: null,
});
const paths = (items: MediaItem[]) => items.map((item) => item.path);

const groups = [
  toGroup([file("a1"), file("a2", 50), file("a3", 40)]),
  toGroup([file("b1"), file("b2", 50)]),
  toGroup([file("c1"), file("c2", 50)]),
];

describe("toGroup", () => {
  it("puts the highest resolution first, then the largest file", () => {
    const group = toGroup([file("small", 50, 99), file("light", 100, 5), file("best", 100, 8)]);
    expect(group.best.path).toBe("best");
    expect(paths(group.files)).toEqual(["best", "light", "small"]);
    expect(paths(group.copies)).toEqual(["light", "small"]);
  });
});

describe("withoutFiles", () => {
  it("drops groups left with one file and picks a new best one", () => {
    const left = withoutFiles(groups, new Set(["a1", "b2"]));
    expect(left.map((group) => paths(group.files))).toEqual([["a2", "a3"], ["c1", "c2"]]);
    expect(left[0].best.path).toBe("a2");
  });
});

describe("nearestLeft", () => {
  const after = (focused: string, removed: string[]) =>
    nearestLeft(groups, focused, withoutFiles(groups, new Set(removed)));

  it("stays on a file that is still listed", () => {
    expect(after("a2", ["a3"])).toBe("a2");
  });
  it("goes to the next file, past groups that are gone", () => {
    expect(after("b2", ["b2"])).toBe("c1");
  });
  it("goes back when nothing is left below", () => {
    expect(after("c2", ["c2"])).toBe("b2");
  });
  it("is null once nothing is left", () => {
    expect(after("a1", ["a2", "a3", "b2", "c2"])).toBeNull();
  });
});

describe("groupsBetween", () => {
  const tops = groupTops(groups);

  it("measures groups by their files", () => {
    expect(tops).toEqual([0, LINE_HEIGHT + 3 * ROW_HEIGHT, 2 * LINE_HEIGHT + 5 * ROW_HEIGHT, 3 * LINE_HEIGHT + 7 * ROW_HEIGHT]);
  });
  it("takes every group that is at least partly inside", () => {
    expect(groupsBetween(tops, -500, 1)).toEqual([0, 1]);
    expect(groupsBetween(tops, tops[1] - 1, tops[1] + 1)).toEqual([0, 2]);
    expect(groupsBetween(tops, tops[1], tops[2])).toEqual([1, 2]);
    expect(groupsBetween(tops, 0, 9999)).toEqual([0, 3]);
  });
  it("is empty past the end", () => {
    expect(groupsBetween(tops, 9999, 12000)).toEqual([3, 3]);
  });
});

describe("folderIn", () => {
  it("is relative to the scanned folder", () => {
    expect(folderIn("D:\\Zdjęcia", "D:\\Zdjęcia\\2024\\wakacje\\IMG.jpg")).toBe("2024\\wakacje");
  });
  it("names the scanned folder for files lying directly in it", () => {
    expect(folderIn("D:\\Zdjęcia\\", "D:\\Zdjęcia\\IMG.jpg")).toBe("Zdjęcia");
    expect(folderIn("D:\\", "D:\\IMG.jpg")).toBe("D:");
  });
});
