import { describe, expect, it } from "vitest";
import type { HistoryEntry } from "../../lib/types";
import { formatAgo, recentFiles } from "./recent";

const entry = (id: string, outputs: string[], extra: Partial<HistoryEntry> = {}): HistoryEntry => ({
  id,
  kind: "converter",
  title: "WEBP",
  status: "done",
  startedAt: 0,
  finishedAt: 100,
  error: null,
  outputs,
  available: true,
  singleFile: outputs.length === 1,
  ...extra,
});

describe("recentFiles", () => {
  it("keeps finished jobs whose files still exist, up to the limit", () => {
    const history = [
      entry("a", ["C:\\a.webp"]),
      entry("b", ["C:\\b.webp"], { status: "error" }),
      entry("c", ["C:\\c.webp"], { available: false }),
      entry("d", []),
      entry("e", ["C:\\e.webp"]),
      entry("f", ["C:\\f.webp"]),
    ];
    expect(recentFiles(history, 2).map((file) => file.id)).toEqual(["a", "e"]);
  });

  it("shows a file written twice once, by its newest job", () => {
    const history = [entry("new", ["C:\\a.webp"]), entry("old", ["C:\\a.webp"])];
    expect(recentFiles(history, 5).map((file) => file.id)).toEqual(["new"]);
  });

  it("counts every written file, also those the history leaves out", () => {
    const [file] = recentFiles([entry("a", ["C:\\1.jpg", "C:\\2.jpg"], { stats: { fileCount: 120 } })], 5);
    expect(file.count).toBe(120);
    expect(file.files).toHaveLength(2);
  });

  it("treats an output folder as a folder without files", () => {
    const [folder] = recentFiles([entry("a", ["C:\\out"], { singleFile: false })], 5);
    expect(folder).toMatchObject({ path: "C:\\out", files: [], count: 0 });
  });
});

describe("formatAgo", () => {
  const now = new Date(2026, 11, 24, 15, 0).getTime() / 1000;

  it("counts minutes within the hour", () => {
    expect(formatAgo(now - 5 * 60, now, "en")).toBe("5 min. ago");
    expect(formatAgo(now - 5, now, "en")).toBe("now");
  });

  it("shows the hour today, then yesterday, then the date", () => {
    expect(formatAgo(now - 3 * 3600, now, "pl")).toBe("12:00");
    expect(formatAgo(now - 20 * 3600, now, "pl")).toBe("wczoraj");
    expect(formatAgo(now - 4 * 86400, now, "en")).toBe("12/20/26");
  });
});
