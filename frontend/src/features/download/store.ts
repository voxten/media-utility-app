// Download form state, kept across page switches.

import { create } from "zustand";
import { mainFormats, sortFormats } from "./formats";
import type { BatchItem, BatchMode, Mode, ProbeResult } from "./types";

/** Choices of a download opened from the task history, applied once its link has been checked. */
export interface DownloadRestore {
  mode: Mode;
  formatId: string;
  clipStart: string;
  clipEnd: string;
}

interface DownloadForm {
  tab: "single" | "batch";
  url: string;
  probe: ProbeResult | null;
  mode: Mode;
  formatId: string;
  audioCodec: string;
  /** What queued links and playlists download; ``maxHeight`` 0 means the best quality. */
  batchMode: BatchMode;
  maxHeight: number;
  /** Indices of the checked playlist entries. */
  selectedEntries: number[];
  batchText: string;
  /** Items of the last finished queue, shown until the next one starts. */
  lastBatch: BatchItem[] | null;
  outdir: string;
  template: string;
  /** Check the link as soon as the page shows it (set when a copied link is opened). */
  autoProbe: boolean;
  restore: DownloadRestore | null;
  sponsorblock: boolean;
  clip: boolean;
  clipStart: string;
  clipEnd: string;
  set: (patch: Partial<Omit<DownloadForm, "set">>) => void;
}

/** The media id tells apart posts with the same title (X and TikTok titles repeat often). */
export const DEFAULT_TEMPLATE = "{title} [{id}].{ext}";
const OLD_DEFAULT_TEMPLATE = "{title}.{ext}";

/** Template of a download opened from the task history; one saved with the old default gives way to ``current``. */
export function restoredTemplate(saved: unknown, current: string): string {
  return typeof saved === "string" && saved && saved !== OLD_DEFAULT_TEMPLATE ? saved : current;
}

export const useDownloadForm = create<DownloadForm>((set) => ({
  tab: "single",
  url: "",
  probe: null,
  mode: "video",
  formatId: "",
  audioCodec: "mp3",
  batchMode: "video",
  maxHeight: 0,
  selectedEntries: [],
  batchText: "",
  lastBatch: null,
  outdir: "",
  template: DEFAULT_TEMPLATE,
  autoProbe: false,
  restore: null,
  sponsorblock: false,
  clip: false,
  clipStart: "",
  clipEnd: "",
  set: (patch) => set(patch),
}));

/**
 * The form after a link check: the restored choice when the result still offers it, else what was picked
 * in the toolbar before the check (audio, or the best video within the maximum quality).
 */
export function probedForm(
  result: ProbeResult,
  restore: DownloadRestore | null,
  picked?: Pick<DownloadForm, "batchMode" | "maxHeight">,
): Partial<DownloadForm> {
  const wanted: Mode = restore?.mode ?? picked?.batchMode ?? "video";
  const mode = result.formats[wanted]?.length ? wanted : "video";
  const offered = result.formats[mode];
  const maxHeight = !restore && mode === "video" ? (picked?.maxHeight ?? 0) : 0;
  const withinMax = maxHeight
    ? mainFormats(sortFormats(offered), "").find((f) => f.height != null && f.height <= maxHeight)
    : undefined;
  const clip = !!restore?.clipEnd && !result.isPlaylist;
  return {
    probe: result,
    mode,
    formatId: offered.find((f) => f.id === restore?.formatId)?.id ?? withinMax?.id ?? offered[0]?.id ?? "",
    selectedEntries: (result.entries ?? []).map((_, i) => i),
    clip,
    clipStart: clip ? restore?.clipStart ?? "" : "",
    clipEnd: clip ? restore?.clipEnd ?? "" : "",
    restore: null,
  };
}
