import { arrayMove } from "@dnd-kit/sortable";
import type { VideoInfo } from "../../lib/types";

export interface MontageClip {
  id: number;
  media: VideoInfo;
  start: number;
  end: number;
}

export const ASPECTS = ["16_9", "9_16", "1_1"] as const;
export type Aspect = (typeof ASPECTS)[number];
export const RATIOS: Record<Aspect, number> = { "16_9": 16 / 9, "9_16": 9 / 16, "1_1": 1 };

// The same as in backend/services/montage.py.
export const MAX_CLIPS = 40;
export const MIN_CLIP_SECONDS = 0.1;
const FADE_SECONDS = 0.5;

const RATIO_TOLERANCE = 0.02;

const ratioOf = (media: VideoInfo) => (media.height > 0 ? media.width / media.height : RATIOS["16_9"]);

export const clipLength = (clip: MontageClip) => clip.end - clip.start;

/** Length of the joined film; each crossfade makes it shorter by the part in which two clips overlap. */
export function filmLength(clips: MontageClip[], fade: boolean): number {
  const total = clips.reduce((sum, clip) => sum + clipLength(clip), 0);
  if (!fade) return total;
  return clips.slice(1).reduce((sum, clip, i) => sum - Math.min(FADE_SECONDS, clipLength(clips[i]) / 2, clipLength(clip) / 2), total);
}

export function nearestAspect(media: VideoInfo): Aspect {
  const distance = (aspect: Aspect) => Math.abs(Math.log(ratioOf(media) / RATIOS[aspect]));
  return ASPECTS.reduce((best, aspect) => (distance(aspect) < distance(best) ? aspect : best));
}

/** Whether some clip has another shape than the film and has to get bars or be cropped. */
export function hasOtherShape(clips: MontageClip[], aspect: Aspect): boolean {
  return clips.some((clip) => Math.abs(ratioOf(clip.media) / RATIOS[aspect] - 1) > RATIO_TOLERANCE);
}

export function moveClip(clips: MontageClip[], from: number, to: number): MontageClip[] {
  return to < 0 || to >= clips.length || from < 0 || from === to ? clips : arrayMove(clips, from, to);
}
