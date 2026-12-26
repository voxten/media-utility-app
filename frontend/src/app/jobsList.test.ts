import { describe, expect, it } from "vitest";
import i18n from "../i18n";
import type { HistoryEntry } from "../lib/types";
import type { JobState } from "../stores/jobs";
import { groupByDay, jobsList, searchJobs, type ListedJob } from "./jobsList";

const entry = (id: string, fields: Partial<HistoryEntry>): HistoryEntry => ({
  id,
  kind: "converter",
  title: "",
  status: "done",
  startedAt: 0,
  finishedAt: 0,
  error: null,
  outputs: [],
  available: true,
  ...fields,
});

const job = (id: string, fields: Partial<JobState> = {}): JobState => ({
  id,
  kind: "converter",
  title: "",
  status: "running",
  startedAt: 0,
  finishedAt: null,
  error: null,
  percent: null,
  message: null,
  params: {},
  logs: [],
  partials: [],
  extra: {},
  ...fields,
});

const ids = (list: Array<{ id: string }>) => list.map((e) => e.id);

describe("jobsList", () => {
  it("puts running jobs before queued ones, each oldest first", () => {
    const pending = { message: "jobs.pending" };
    const { active } = jobsList([job("q2", pending), job("q1", pending), job("run2"), job("run1")], [], {});
    expect(ids(active)).toEqual(["run1", "run2", "q1", "q2"]);
  });

  it("merges this session's finished jobs with the history, newest first and without duplicates", () => {
    const session = [job("b", { status: "done", finishedAt: 30 }), job("a", { status: "error", finishedAt: 10 })];
    const history = [entry("b", { finishedAt: 30 }), entry("old", { finishedAt: 20 }), entry("a", { finishedAt: 10 })];
    const { active, finished } = jobsList(session, history, {});
    expect(active).toEqual([]);
    expect(ids(finished)).toEqual(["b", "old", "a"]);
    expect(finished.map((item) => !!item.live)).toEqual([true, false, true]);
    expect(finished[0].entry).toBe(history[0]);
  });

  it("leaves out a failed job that already runs again, but not a finished queue whose failed links do", () => {
    const history = [entry("failed", { status: "error" }), entry("queue", { kind: "download.batch" })];
    expect(ids(jobsList([], history, { failed: true, queue: true }).finished)).toEqual(["queue"]);
  });
});

describe("searchJobs", () => {
  const { t } = i18n;
  const listed = (history: HistoryEntry[]): ListedJob[] => jobsList([], history, {}).finished;
  const find = (history: HistoryEntry[], query: string) => ids(searchJobs(t, listed(history), query));

  const history = [
    entry("webp", { kind: "converter", title: "WEBP", outputs: ["C:\\Pictures\\Wakacje.webp"] }),
    entry("clip", { kind: "download", title: "Żółty rower", outputs: ["D:/Downloads/bike.mp4"] }),
    entry("pdf", { kind: "pdf.split", title: "raport.pdf", status: "error" }),
  ];

  it("keeps everything without a query", () => {
    expect(find(history, "  ")).toEqual(["webp", "clip", "pdf"]);
  });

  it("finds the title or an output file name, ignoring case and accents", () => {
    expect(find(history, "zolty")).toEqual(["clip"]);
    expect(find(history, " wakacje ")).toEqual(["webp"]);
    expect(find(history, "pictures")).toEqual([]);
  });

  it("finds by tool and state, and needs every word", () => {
    expect(find(history, t("tools.pdf_split.name"))).toEqual(["pdf"]);
    expect(find(history, t("common.jobStatus.error"))).toEqual(["pdf"]);
    expect(find(history, "raport webp")).toEqual([]);
  });

  it("finds a download by its link or a queue item's title", () => {
    const downloads = [
      entry("single", { kind: "download", title: "Clip", meta: { url: "https://youtu.be/abc" } }),
      entry("queue", { kind: "download.batch", items: [{ index: 0, url: "https://x.com/u/status/1", title: "Kot na rowerze" }] }),
      entry("cancelled", { kind: "download.batch", status: "cancelled", meta: { urls: ["https://vimeo.com/42"] } }),
    ];
    expect(find(downloads, "youtu.be")).toEqual(["single"]);
    expect(find(downloads, "x.com")).toEqual(["queue"]);
    expect(find(downloads, "kot")).toEqual(["queue"]);
    expect(find(downloads, "vimeo")).toEqual(["cancelled"]);
  });
});

describe("groupByDay", () => {
  const now = new Date(2026, 10, 11, 15, 0);
  const at = (day: number, hour: number) => new Date(2026, 10, day, hour, 0).getTime() / 1000;

  it("splits newest-first entries into today, yesterday and older dates", () => {
    const list = [
      entry("a", { finishedAt: at(11, 14) }),
      entry("b", { finishedAt: at(11, 0) }),
      entry("c", { finishedAt: at(10, 23) }),
      entry("d", { finishedAt: at(3, 9) }),
      entry("e", { finishedAt: at(3, 8) }),
    ];
    const groups = groupByDay(list, now);
    expect(groups.map((g) => [g.day, ids(g.entries)])).toEqual([
      ["today", ["a", "b"]],
      ["yesterday", ["c"]],
      ["2026-11-03", ["d", "e"]],
    ]);
    expect(groups[2].date).toEqual(new Date(2026, 10, 3));
  });

  it("uses the start time when a job never finished", () => {
    const groups = groupByDay([entry("x", { finishedAt: null, startedAt: at(10, 12) })], now);
    expect(groups[0].day).toBe("yesterday");
  });

  it("returns no groups for an empty list", () => {
    expect(groupByDay([], now)).toEqual([]);
  });
});
