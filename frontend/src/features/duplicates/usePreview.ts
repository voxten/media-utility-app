import { useEffect, useState } from "react";
import { api } from "../../lib/bridge";
import { reportError } from "../../lib/errors";
import type { MediaItem, Mode } from "./groups";

/** Long enough to skip the files passed while an arrow key is held down. */
const DELAY_MS = 80;

/** A large picture of `item`; its thumbnail until that is ready. */
export function usePreview({ path, thumb }: MediaItem, mode: Mode): string | null {
  const [preview, setPreview] = useState<{ path: string; url: string } | null>(null);

  useEffect(() => {
    let live = true;
    const timer = window.setTimeout(() => {
      api.duplicates
        .preview(path, mode)
        .then((url) => live && url && setPreview({ path, url }))
        .catch((err) => reportError("duplicates.preview", err));
    }, DELAY_MS);
    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, [path, mode]);

  return preview?.path === path ? preview.url : thumb;
}
