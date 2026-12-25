import { describe, expect, it } from "vitest";
import type { JobState } from "../stores/jobs";
import { jobsProgress, jobTimeLeft } from "./jobsProgress";

const NOW = 1000;
const job = (fields: Partial<JobState>) =>
  ({ status: "running", startedAt: NOW - 60, percent: null, extra: {}, ...fields }) as JobState;

describe("jobTimeLeft", () => {
  it("counts the bytes left at the current speed, over the eta of one stream", () => {
    expect(jobTimeLeft(job({ extra: { downloaded: 40, total: 100, speed: 2, eta: 3 } }), NOW)).toBe(30);
  });

  it("uses the reported eta when the size is unknown", () => {
    expect(jobTimeLeft(job({ extra: { eta: 12.2, speed: 5, total: 0 } }), NOW)).toBe(13);
  });

  it("estimates a queue from its pace, not from the link downloading now", () => {
    const queue = job({ percent: 25, extra: { running: [{ index: 0 }], eta: 4, downloaded: 90, total: 100, speed: 5 } });
    expect(jobTimeLeft(queue, NOW)).toBe(180);
  });

  it("is unknown at the very start, without a percentage and at the end", () => {
    expect(jobTimeLeft(job({ percent: 50, startedAt: NOW - 1 }), NOW)).toBeNull();
    expect(jobTimeLeft(job({ percent: 1 }), NOW)).toBeNull();
    expect(jobTimeLeft(job({}), NOW)).toBeNull();
    expect(jobTimeLeft(job({ percent: 100 }), NOW)).toBeNull();
  });
});

describe("jobsProgress", () => {
  it("averages the percent and waits for the slowest job", () => {
    expect(jobsProgress([job({ percent: 50 }), job({ percent: 20 })], NOW)).toEqual({ percent: 35, timeLeft: 240 });
  });

  it("tells no time while one job cannot", () => {
    expect(jobsProgress([job({ percent: 50 }), job({})], NOW)).toEqual({ percent: 50, timeLeft: null });
  });
});
