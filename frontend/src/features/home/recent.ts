// Finished jobs shown on the Home page by the files they wrote.

import { formatDateTime, formatTime } from "../../lib/format";
import type { HistoryEntry } from "../../lib/types";

export interface RecentFile {
  id: string;
  kind: string;
  /** The first written file, or the output folder when the job names no files. */
  path: string;
  files: string[];
  /** How many files the job wrote; 0 for a folder. */
  count: number;
  finishedAt: number;
}

/** The newest finished jobs whose output still exists, a file written by several of them only once. */
export function recentFiles(history: HistoryEntry[], limit: number): RecentFile[] {
  const seen = new Set<string>();
  const recent: RecentFile[] = [];
  for (const entry of history) {
    const path = entry.outputs[0];
    if (entry.status !== "done" || !entry.available || !path || entry.finishedAt == null || seen.has(path)) continue;
    seen.add(path);
    const folder = !entry.singleFile && entry.outputs.length === 1;
    const files = folder ? [] : entry.outputs;
    const written = entry.stats?.fileCount;
    recent.push({
      id: entry.id,
      kind: entry.kind,
      path,
      files,
      count: folder ? 0 : Math.max(files.length, typeof written === "number" ? written : 0),
      finishedAt: entry.finishedAt,
    });
    if (recent.length === limit) break;
  }
  return recent;
}

/** "5 min ago" within the hour, then the time, "yesterday", and the date for anything older. */
export function formatAgo(seconds: number, now: number, language: string): string {
  const relative = new Intl.RelativeTimeFormat(language, { numeric: "auto", style: "short" });
  const minutes = Math.floor((now - seconds) / 60);
  if (minutes < 1) return relative.format(0, "second");
  if (minutes < 60) return relative.format(-minutes, "minute");
  const day = (at: number) => new Date(at * 1000).setHours(0, 0, 0, 0);
  const days = Math.round((day(now) - day(seconds)) / 86_400_000);
  if (days <= 0) return formatTime(seconds, language);
  return days === 1 ? relative.format(-1, "day") : formatDateTime(seconds, language).split(",")[0];
}
