import { useEffect, useState } from "react";
import { reportError } from "../../lib/errors";
import type { VideoFrame } from "../../lib/types";

const DELAY_MS = 200;
const MAX_HEIGHT = 720;

type FetchFrames = (path: string, startSec: number, duration: number, count: number, height: number) => Promise<{ frames: VideoFrame[] }>;

/** One frame of a video at `time`, large enough for the preview; null until it is ready. */
export function useStillFrame(fetchFrames: FetchFrames, path: string | null, height: number, time: number) {
  const [still, setStill] = useState<{ path: string; url: string } | null>(null);

  useEffect(() => {
    if (!path || height <= 0) return;
    let live = true;
    const timer = window.setTimeout(() => {
      fetchFrames(path, time, 0.01, 1, Math.min(height, MAX_HEIGHT))
        .then((r) => live && r.frames[0] && setStill({ path, url: r.frames[0].dataUrl }))
        .catch((err) => reportError("preview", err));
    }, DELAY_MS);
    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, [fetchFrames, path, height, time]);

  return still && still.path === path ? still.url : null;
}
