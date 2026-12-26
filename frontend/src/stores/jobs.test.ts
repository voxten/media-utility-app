import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { api, emitLocal } from "../lib/bridge";
import type { HistoryEntry, JobInfo, Settings } from "../lib/types";
import { earlierJobs, historyJob, initJobEvents, isQuietJob, listedJobs, pruneJobs, rerunCancelled, retryFailedLinks, retryJob, useJobs } from "./jobs";
import { useSettings } from "./settings";

const started = (id: string, extra: Partial<JobInfo> = {}): JobInfo => ({
  id,
  kind: "converter",
  title: "WEBP",
  status: "running",
  startedAt: 1000,
  finishedAt: null,
  error: null,
  percent: null,
  message: null,
  params: {},
  ...extra,
});

beforeAll(() => initJobEvents());
beforeEach(() => useJobs.setState({ jobs: {}, order: [], history: [], retried: {} }));
afterEach(() => vi.restoreAllMocks());

describe("jobs store", () => {
  it("adds started jobs newest first", () => {
    emitLocal("job:started", started("a"));
    emitLocal("job:started", started("b"));
    expect(useJobs.getState().order).toEqual(["b", "a"]);
    expect(useJobs.getState().jobs.a).toMatchObject({ status: "running", logs: [], partials: [] });
  });

  it("applies progress, logs and partial results", () => {
    emitLocal("job:started", started("a"));
    emitLocal("job:progress", { jobId: "a", percent: 40, message: "imageTools.status.processing", params: { name: "x" }, speed: 12 });
    emitLocal("job:log", { jobId: "a", message: "log.line", params: {}, level: "info", time: 1 });
    emitLocal("job:partial", { jobId: "a", data: { index: 0 } });

    const job = useJobs.getState().jobs.a;
    expect(job).toMatchObject({ percent: 40, message: "imageTools.status.processing", params: { name: "x" }, extra: { speed: 12 } });
    expect(job.logs).toHaveLength(1);
    expect(job.partials).toEqual([{ index: 0 }]);
  });

  it("finishes with a result, an error or a cancellation", () => {
    for (const id of ["ok", "bad", "stop"]) emitLocal("job:started", started(id));
    emitLocal("job:done", { jobId: "ok", result: { outPath: "C:\\out.webp" } });
    emitLocal("job:error", { jobId: "bad", error: "boom" });
    emitLocal("job:cancelled", { jobId: "stop" });

    const { jobs } = useJobs.getState();
    expect(jobs.ok).toMatchObject({ status: "done", percent: 100, result: { outPath: "C:\\out.webp" } });
    expect(jobs.ok.finishedAt).not.toBeNull();
    expect(jobs.bad).toMatchObject({ status: "error", error: "boom" });
    expect(jobs.stop.status).toBe("cancelled");
  });

  it("ignores events for unknown jobs", () => {
    emitLocal("job:progress", { jobId: "ghost", percent: 10, message: null, params: {} });
    expect(useJobs.getState().jobs).toEqual({});
  });

  it("clears the history and finished jobs, but not a running one", async () => {
    emitLocal("job:started", started("run"));
    emitLocal("job:started", started("done"));
    emitLocal("job:done", { jobId: "done", result: null });
    useJobs.setState({ history: [saved("done"), saved("old")] });
    vi.spyOn(api.jobs, "clearHistory").mockResolvedValue();
    await useJobs.getState().clearHistory();

    const { jobs, history } = useJobs.getState();
    expect(history).toEqual([]);
    expect(jobs.run.dismissed).toBeUndefined();
    expect(jobs.done.dismissed).toBe(true);
  });

  it("removes one finished job from this session and from the history", async () => {
    emitLocal("job:started", started("done"));
    emitLocal("job:done", { jobId: "done", result: null });
    useJobs.setState({ history: [saved("done"), saved("old")] });
    const remove = vi.spyOn(api.jobs, "removeHistory").mockResolvedValue(true);
    await useJobs.getState().removeJob("done");

    expect(remove).toHaveBeenCalledWith("done");
    expect(useJobs.getState().history.map((e) => e.id)).toEqual(["old"]);
    expect(listedJobs(useJobs.getState())).toEqual([]);
  });
});

const saved = (id: string): HistoryEntry => ({
  id,
  kind: "converter",
  title: "WEBP",
  status: "done",
  startedAt: 1,
  finishedAt: 2,
  error: null,
  outputs: [`/out/${id}.webp`],
  available: true,
});

describe("job history", () => {
  it("puts newly saved jobs first without duplicates", () => {
    useJobs.setState({ history: [saved("old"), saved("a")] });
    emitLocal("jobs:history", saved("a"));
    expect(useJobs.getState().history.map((e) => e.id)).toEqual(["a", "old"]);
  });

  it("shows only entries that are not live jobs", async () => {
    emitLocal("job:started", started("live"));
    emitLocal("job:started", started("cleared"));
    emitLocal("job:done", { jobId: "cleared", result: null });
    vi.spyOn(api.jobs, "clearHistory").mockResolvedValue();
    await useJobs.getState().clearHistory();

    const history = [saved("live"), saved("cleared"), saved("old")];
    expect(earlierJobs(history, useJobs.getState().jobs).map((e) => e.id)).toEqual(["cleared", "old"]);
  });

  it("renders saved outputs as one file, the output folder or several files", () => {
    expect(historyJob({ ...saved("a"), singleFile: true })).toMatchObject({ status: "done", percent: 100, result: { path: "/out/a.webp" }, logs: [] });
    expect(historyJob({ ...saved("dir"), outputs: ["/dl"] }).result).toEqual({ outdir: "/dl" });
    expect(historyJob({ ...saved("many"), outputs: ["/1", "/2"] }).result).toEqual({ files: ["/1", "/2"] });
    expect(historyJob({ ...saved("b"), status: "error", error: "boom" }).result).toBeUndefined();
  });
});

describe("retryJob", () => {
  it("hides the failed job once the new one starts", async () => {
    emitLocal("job:started", started("bad", { retryable: true }));
    emitLocal("job:error", { jobId: "bad", error: "boom" });
    const retry = vi.spyOn(api.jobs, "retry").mockResolvedValue("again");

    await expect(retryJob("bad")).resolves.toBe("again");
    expect(retry).toHaveBeenCalledWith("bad");
    expect(useJobs.getState().jobs.bad.dismissed).toBe(true);
  });

  it("drops the retry option when the backend cannot run the job again", async () => {
    emitLocal("job:started", started("bad", { retryable: true }));
    emitLocal("job:error", { jobId: "bad", error: "boom" });
    vi.spyOn(api.jobs, "retry").mockResolvedValue(null);

    await retryJob("bad");
    const job = useJobs.getState().jobs.bad;
    expect(job.retryable).toBe(false);
    expect(job.dismissed).toBeUndefined();
    expect(useJobs.getState().retried.bad).toBeUndefined();
  });

  it("remembers a started retry by job id, also of a job known only from the history", async () => {
    vi.spyOn(api.jobs, "retry").mockResolvedValue("again");
    await retryJob("saved-failed");
    expect(useJobs.getState().retried["saved-failed"]).toBe(true);
  });

  it("lets a cancelled job give way to its new run", async () => {
    emitLocal("job:started", started("stopped"));
    emitLocal("job:cancelled", { jobId: "stopped" });
    vi.spyOn(api.jobs, "rerun").mockResolvedValue("again");

    await expect(rerunCancelled("stopped")).resolves.toBe("again");
    expect(useJobs.getState().retried.stopped).toBe(true);
    expect(listedJobs(useJobs.getState())).toEqual([]);
  });

  it("remembers failed links handed to a new queue, but not ones a running queue takes back", async () => {
    const retryFailed = vi.spyOn(api.download, "retryFailed").mockResolvedValueOnce("new-queue").mockResolvedValueOnce("running");
    await retryFailedLinks("finished");
    await retryFailedLinks("running");
    expect(retryFailed).toHaveBeenCalledWith("finished");
    expect(useJobs.getState().retried.finished).toBe(true);
    expect(useJobs.getState().retried.running).toBeUndefined();
  });
});

describe("quiet jobs", () => {
  it("covers link checks, PDF thumbnails and engine updates", () => {
    for (const kind of ["download.probe", "instagram.probe", "pdf.inspect", "download.engines"]) {
      expect(isQuietJob(kind)).toBe(true);
    }
    expect(isQuietJob("download")).toBe(false);
    expect(isQuietJob(undefined)).toBe(false);
  });

  it("sends desktop notifications only for other jobs", () => {
    useSettings.setState({ settings: { desktopNotifications: true, completionSound: false } as Settings });
    const notify = vi.spyOn(api.app, "notify").mockResolvedValue(true);
    emitLocal("job:started", started("probe", { kind: "instagram.probe", title: "https://www.instagram.com/p/x/" }));
    emitLocal("job:done", { jobId: "probe", result: null });
    emitLocal("job:started", started("engines", { kind: "download.engines" }));
    emitLocal("job:error", { jobId: "engines", error: "offline" });
    expect(notify).not.toHaveBeenCalled();

    emitLocal("job:started", started("convert"));
    emitLocal("job:done", { jobId: "convert", result: null });
    expect(notify).toHaveBeenCalledTimes(1);
  });
});

describe("listedJobs", () => {
  it("leaves out cleared jobs and quiet helper steps", async () => {
    emitLocal("job:started", started("work"));
    emitLocal("job:started", started("probe", { kind: "download.probe" }));
    emitLocal("job:started", started("old"));
    emitLocal("job:done", { jobId: "old", result: {} });
    vi.spyOn(api.jobs, "clearHistory").mockResolvedValue();
    await useJobs.getState().clearHistory();
    emitLocal("job:started", started("new"));

    expect(listedJobs(useJobs.getState()).map((j) => j.id)).toEqual(["new", "work"]);
  });
});

describe("pruneJobs", () => {
  const state = (specs: [string, string, JobInfo["status"]][]) => ({
    jobs: Object.fromEntries(
      specs.map(([id, kind, status]) => [id, { ...started(id, { kind, status }), logs: [], partials: [], extra: {} }]),
    ),
    order: specs.map(([id]) => id),
  });

  it("keeps everything within the limits", () => {
    expect(pruneJobs(state([["a", "converter", "done"], ["b", "converter", "done"]]), { finished: 5, quiet: 5 })).toBeNull();
  });

  it("drops the oldest finished jobs but never a running one", () => {
    const pruned = pruneJobs(
      state([
        ["new", "converter", "done"],
        ["mid", "converter", "done"],
        ["run", "converter", "running"],
        ["old", "converter", "error"],
      ]),
      { finished: 1, quiet: 5 },
    );
    expect(pruned?.order).toEqual(["new", "mid", "run"]);
    expect(Object.keys(pruned!.jobs).sort()).toEqual(["mid", "new", "run"]);
  });

  it("keeps the newest job of each kind and limits helper steps on their own", () => {
    const pruned = pruneJobs(
      state([
        ["p3", "pdf.inspect", "done"],
        ["p2", "pdf.inspect", "done"],
        ["p1", "pdf.inspect", "done"],
        ["tts", "tts", "done"],
      ]),
      { finished: 0, quiet: 1 },
    );
    expect(pruned?.order).toEqual(["p3", "p2", "tts"]);
  });
});
