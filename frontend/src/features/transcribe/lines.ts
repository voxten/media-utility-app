import type { TranscriptLine } from "../../lib/types";

export interface SubtitleLine extends TranscriptLine {
  id: number;
}

export type LinePart = "start" | "end" | "whole";

export const MIN_LINE_SECONDS = 0.3;

const round = (sec: number) => Math.round(sec * 100) / 100;
const clamp = (sec: number, low: number, high: number) => Math.max(low, Math.min(high, sec));

export function withIds(lines: TranscriptLine[]): SubtitleLine[] {
  return lines.map((line, index) => ({ ...line, id: index + 1 }));
}

export function lineAt(lines: SubtitleLine[], time: number): SubtitleLine | undefined {
  return lines.find((line) => time >= line.start && time < line.end);
}

/** The times of `line` with one edge, or its start with the length kept, at `sec`; it never runs into its neighbours. */
export function movedLine(lines: SubtitleLine[], line: SubtitleLine, part: LinePart, sec: number, duration: number) {
  const index = lines.findIndex((l) => l.id === line.id);
  const low = lines[index - 1]?.end ?? 0;
  const high = lines[index + 1]?.start ?? Math.max(duration, line.end);
  if (part === "start") return { start: round(clamp(sec, low, line.end - MIN_LINE_SECONDS)), end: line.end };
  if (part === "end") return { start: line.start, end: round(clamp(sec, line.start + MIN_LINE_SECONDS, high)) };
  const length = line.end - line.start;
  const start = round(clamp(sec, low, high - length));
  return { start, end: round(start + length) };
}

/** Lines for the backend, without the ones whose text was cleared. */
export function spokenLines(lines: SubtitleLine[]): TranscriptLine[] {
  return lines.filter((line) => line.text.trim()).map(({ start, end, text }) => ({ start, end, text: text.trim() }));
}
