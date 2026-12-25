// The montage being put together, kept across page switches.

import { create } from "zustand";
import type { VideoInfo } from "../../lib/types";
import type { Aspect, MontageClip } from "./clips";

export const MONTAGE_FORMATS = ["mp4", "mkv", "webm"] as const;
export type MontageFormat = (typeof MONTAGE_FORMATS)[number];

interface MontageForm {
  clips: MontageClip[];
  selectedId: number | null;
  /** Null follows the first clip. */
  aspect: Aspect | null;
  /** Crops clips of another shape to fill the picture instead of adding bars. */
  fill: boolean;
  fade: boolean;
  mute: boolean;
  normalize: boolean;
  format: MontageFormat;
  outputDir: string;
  outputName: string;
  set: (patch: Partial<Omit<MontageForm, "set" | "add">>) => void;
  /** Appends a clip; without `cut` it is the whole film. */
  add: (media: VideoInfo, cut?: { start: number; end: number }) => void;
}

export const useMontageForm = create<MontageForm>((set) => ({
  clips: [],
  selectedId: null,
  aspect: null,
  fill: false,
  fade: false,
  mute: false,
  normalize: true,
  format: "mp4",
  outputDir: "",
  outputName: "",
  set: (patch) => set(patch),
  add: (media, cut = { start: 0, end: media.duration }) =>
    set(({ clips, selectedId }) => {
      const id = Math.max(0, ...clips.map((clip) => clip.id)) + 1;
      return { clips: [...clips, { id, media, ...cut }], selectedId: selectedId ?? id };
    }),
}));
