// The open image: as it is, after the edits, and as the finished file.

import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { api } from "../../lib/bridge";
import { errorMessage } from "../../lib/errors";
import type { ImageResult, PreviewData, TransformResult } from "./types";

const EDIT_DELAY_MS = 150;
/** Compressing a large photo takes a while, so it waits until the settings stop changing. */
const RESULT_DELAY_MS = 350;

export interface ImageSettingsKey {
  /** The backend's operations, or null until the image is read. */
  operations: Record<string, unknown> | null;
  /** The backend's format and compression parameters. */
  output: Record<string, unknown>;
}

export function useImagePreview(path: string | null, onLoaded: (data: PreviewData) => void) {
  const { t } = useTranslation();
  const [source, setSource] = useState<PreviewData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setSource(null);
    setError(null);
    if (!path) return;
    let live = true;
    api.image_editor
      .loadPreview(path)
      .then((data) => {
        if (!live) return;
        onLoaded(data);
        setSource(data);
      })
      .catch((err) => live && setError(errorMessage(t, err)));
    return () => {
      live = false;
    };
  }, [path, t]); // eslint-disable-line react-hooks/exhaustive-deps -- `onLoaded` only reads the store

  return { source, error };
}

/** Runs `load` after a pause; `undefined` while the answer for the current `key` is on its way. */
function useDelayed<T>(key: string | null, delay: number, load: () => Promise<T>) {
  const { t } = useTranslation();
  const [state, setState] = useState<{ key: string; value?: T; error?: string } | null>(null);

  useEffect(() => {
    if (!key) return;
    let live = true;
    const timer = window.setTimeout(() => {
      load()
        .then((value) => live && setState({ key, value }))
        .catch((err) => live && setState({ key, error: errorMessage(t, err) }));
    }, delay);
    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, [key, delay, t]); // eslint-disable-line react-hooks/exhaustive-deps -- `key` holds everything `load` uses

  const current = state && state.key === key ? state : null;
  return { value: current?.value, error: current?.error, last: state };
}

export function useImageResult(source: PreviewData | null, { operations, output }: ImageSettingsKey) {
  const path = source?.path ?? null;
  const edits = JSON.stringify(operations);
  const edited = operations && Object.keys(operations).length > 0;
  const transform = useDelayed<TransformResult>(path && edited ? `${path}|${edits}` : null, EDIT_DELAY_MS, () =>
    api.image_editor.previewTransform(path ?? "", operations ?? {}),
  );
  const file = useDelayed<ImageResult>(
    path && operations ? `${path}|${edits}|${JSON.stringify(output)}` : null,
    RESULT_DELAY_MS,
    () => api.image_editor.previewResult(path ?? "", { ...output, operations: operations ?? {} }),
  );

  const previous = transform.last?.key.startsWith(`${path}|`) ? transform.last.value : undefined;

  return {
    /** The picture with its edits, before it is compressed. */
    picture: edited ? (transform.value ?? previous ?? source) : source,
    updating: !!edited && !transform.value && !transform.error,
    result: file.value,
    resultError: file.error,
  };
}
