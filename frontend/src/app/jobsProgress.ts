// Overall progress and time left of the running jobs, for the jobs button in the navigation.

import type { JobState } from "../stores/jobs";
import { taskbarProgress } from "./useTaskbarProgress";

type ProgressJob = Pick<JobState, "startedAt" | "percent" | "extra">;

/** Below these the average pace is still a guess that jumps around. */
const MIN_ELAPSED_S = 5;
const MIN_PERCENT = 2;
const MAX_LEFT_S = 24 * 3600;
/** An estimate from the pace is not exact to the second, so it is rounded up to steps. */
const ESTIMATE_STEP_S = 5;

const positive = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value) && value > 0 ? value : null;

/** Seconds until the whole job ends, or null while that cannot be told. */
export function jobTimeLeft(job: ProgressJob, nowS: number): number | null {
  // A queue's speed and eta cover only the links downloading now, not the ones still waiting.
  if (!Array.isArray(job.extra.running)) {
    const total = positive(job.extra.total);
    const downloaded = positive(job.extra.downloaded);
    const speed = positive(job.extra.speed);
    if (total && downloaded && speed && total > downloaded) return Math.ceil((total - downloaded) / speed);
    const eta = positive(job.extra.eta);
    if (eta) return Math.ceil(eta);
  }
  const elapsed = nowS - job.startedAt;
  if (job.percent == null || job.percent < MIN_PERCENT || job.percent >= 100 || elapsed < MIN_ELAPSED_S) return null;
  const left = (elapsed * (100 - job.percent)) / job.percent;
  return left > MAX_LEFT_S ? null : Math.ceil(left / ESTIMATE_STEP_S) * ESTIMATE_STEP_S;
}

/** The running jobs as one: average percent, and the time until the last of them ends (null when any is unknown). */
export function jobsProgress(running: JobState[], nowS: number): { percent: number | null; timeLeft: number | null } {
  const { state, value } = taskbarProgress(running);
  const left = running.map((job) => jobTimeLeft(job, nowS));
  const known = left.filter((seconds): seconds is number => seconds != null);
  return {
    percent: state === "normal" ? value : null,
    timeLeft: known.length > 0 && known.length === left.length ? Math.max(...known) : null,
  };
}
