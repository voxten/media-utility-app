// Transcription form state, kept across page switches.

import { create } from "zustand";
import type { SubtitleLook, TranscribeOptions, TranscriptFormat, VideoInfo } from "../../lib/types";
import type { SubtitleLine } from "./lines";

interface TranscribeForm {
  media: VideoInfo | null;
  /** Options changed in this session; null until then, so the ones saved in Settings apply. */
  options: TranscribeOptions | null;
  look: SubtitleLook | null;
  outputDir: string;
  /** The transcript being edited; null before the speech is recognized. */
  lines: SubtitleLine[] | null;
  /** Whether the lines differ from the file they were saved to. */
  edited: boolean;
  saved: { path: string; format: TranscriptFormat } | null;
  /** What the last action wrote, shown in the bottom bar. */
  outcome: { title: string; path: string; detail?: string } | null;
  side: "lines" | "look";
  set: (patch: Partial<Omit<TranscribeForm, "set">>) => void;
}

export const useTranscribeForm = create<TranscribeForm>((set) => ({
  media: null,
  options: null,
  look: null,
  outputDir: "",
  lines: null,
  edited: false,
  saved: null,
  outcome: null,
  side: "lines",
  set: (patch) => set(patch),
}));
