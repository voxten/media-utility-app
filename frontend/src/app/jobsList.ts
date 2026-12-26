// The jobs panel's one list: what runs now, then every finished job of this session and earlier ones, by day.

import type { TFunction } from "i18next";
import { extractSubtasks, jobLinks } from "../components/jobRow/targets";
import { isQueued, jobName, jobToolName } from "../components/jobRow/view";
import { fileName } from "../lib/format";
import { jobSummary } from "../lib/jobSummary";
import type { HistoryEntry } from "../lib/types";
import { historyJob, type JobState } from "../stores/jobs";

/** A job this session holds, with its saved entry once there is one, or an entry from the history alone. */
export type ListedJob = { id: string; startedAt: number; finishedAt: number | null } & (
  | { live: JobState; entry?: HistoryEntry }
  | { live?: undefined; entry: HistoryEntry }
);

/** The whole list from this session's jobs and the history, both newest first. */
export function jobsList(session: JobState[], history: HistoryEntry[], retried: Record<string, true>) {
  const inSession = new Set(session.map((job) => job.id));
  const entries = new Map(history.map((entry) => [entry.id, entry]));
  const listed = (job: JobState): ListedJob => ({
    id: job.id,
    startedAt: job.startedAt,
    finishedAt: job.finishedAt,
    live: job,
    entry: entries.get(job.id),
  });

  // Oldest first, the order in which the queue moves.
  const running = session.filter((job) => job.status === "running").reverse();
  const finished = [
    ...session.filter((job) => job.status !== "running").map(listed),
    ...history
      .filter((entry) => !inSession.has(entry.id) && !(retried[entry.id] && entry.status !== "done"))
      .map((entry): ListedJob => ({ id: entry.id, startedAt: entry.startedAt, finishedAt: entry.finishedAt, entry })),
  ];
  const endedAt = (item: ListedJob) => item.finishedAt ?? item.startedAt;
  finished.sort((a, b) => endedAt(b) - endedAt(a));

  return {
    active: [...running.filter((job) => !isQueued(job)), ...running.filter(isQueued)].map(listed),
    finished,
  };
}

// "ł" has no decomposed form, so NFD alone would not match it with "l".
const normalize = (s: string) =>
  s.toLocaleLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "").replace(/ł/g, "l");

function searchedText(t: TFunction, item: ListedJob): string {
  const job = item.live ?? historyJob(item.entry);
  const subtasks = extractSubtasks(job);
  return normalize(
    [
      jobName(t, job),
      jobToolName(t, job.kind),
      isQueued(job) ? t("jobs.pending") : t(`common.jobStatus.${job.status}`),
      job.meta?.uploader ?? "",
      ...(job.status === "done" ? jobSummary(t, job.kind, job.result) : []),
      ...(item.entry?.outputs ?? []).map(fileName),
      ...jobLinks(job, subtasks),
      ...subtasks.map((file) => file.title),
    ].join("\n"),
  );
}

/** Jobs that contain every word of the query: in the name, tool, state, author, result, output files or links. */
export function searchJobs(t: TFunction, items: ListedJob[], query: string): ListedJob[] {
  const words = normalize(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return items;
  return items.filter((item) => {
    const text = searchedText(t, item);
    return words.every((word) => text.includes(word));
  });
}

export interface DayGroup<T> {
  /** "today", "yesterday", or the local date as YYYY-MM-DD. */
  day: string;
  /** Midnight of that day, for formatting the heading. */
  date: Date;
  entries: T[];
}

const dayKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** Entries (newest first) split into local days by when they finished, or started when they never finished. */
export function groupByDay<T extends { startedAt: number; finishedAt: number | null }>(entries: T[], now = new Date()): DayGroup<T>[] {
  const today = dayKey(now);
  const yesterday = dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
  const groups: DayGroup<T>[] = [];
  for (const entry of entries) {
    const when = new Date((entry.finishedAt ?? entry.startedAt) * 1000);
    const key = dayKey(when);
    const day = key === today ? "today" : key === yesterday ? "yesterday" : key;
    const last = groups[groups.length - 1];
    if (last?.day === day) last.entries.push(entry);
    else groups.push({ day, date: new Date(when.getFullYear(), when.getMonth(), when.getDate()), entries: [entry] });
  }
  return groups;
}
