import { describe, expect, it } from "vitest";
import { lineAt, movedLine, spokenLines, withIds } from "./lines";

const LINES = withIds([
  { start: 1, end: 2, text: "Raz" },
  { start: 3, end: 5, text: " Dwa " },
  { start: 5, end: 6, text: "  " },
]);

describe("subtitle lines", () => {
  it("finds the line spoken at a time, the later one where two meet", () => {
    expect(lineAt(LINES, 3)?.id).toBe(2);
    expect(lineAt(LINES, 5)?.id).toBe(3);
    expect(lineAt(LINES, 2.5)).toBeUndefined();
  });

  it("moves an edge up to the neighbour and keeps a shortest length", () => {
    expect(movedLine(LINES, LINES[1], "start", 0, 10)).toEqual({ start: 2, end: 5 });
    expect(movedLine(LINES, LINES[1], "start", 9, 10)).toEqual({ start: 4.7, end: 5 });
    expect(movedLine(LINES, LINES[1], "end", 9, 10)).toEqual({ start: 3, end: 5 });
    expect(movedLine(LINES, LINES[2], "end", 99, 10)).toEqual({ start: 5, end: 10 });
  });

  it("moves a whole line without changing its length", () => {
    expect(movedLine(LINES, LINES[0], "whole", 1.5, 10)).toEqual({ start: 1.5, end: 2.5 });
    expect(movedLine(LINES, LINES[0], "whole", 8, 10)).toEqual({ start: 2, end: 3 });
    expect(movedLine(LINES, LINES[0], "whole", -4, 10)).toEqual({ start: 0, end: 1 });
  });

  it("sends only lines with text", () => {
    expect(spokenLines(LINES)).toEqual([
      { start: 1, end: 2, text: "Raz" },
      { start: 3, end: 5, text: "Dwa" },
    ]);
  });
});
