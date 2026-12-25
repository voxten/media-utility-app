// Everything the image editor does, apart from how it looks.

import { useEffect, useMemo, useState } from "react";
import { useEventCallback } from "@fluentui/react-components";
import { useTranslation } from "react-i18next";
import type { ActionBarResult } from "../../components/ActionBar";
import type { CropRect } from "../../components/InteractiveCropOverlay";
import { useNotify } from "../../components/notify";
import { useOutputDir } from "../../components/outputDir";
import { api } from "../../lib/bridge";
import { errorMessage } from "../../lib/errors";
import { addUnique, removeFileAt } from "../../lib/fileList";
import { ALL_IMAGE_EXTENSIONS, dialogFilter } from "../../lib/fileTypes";
import { sizeChange } from "../../lib/jobSummary";
import { hasCommandModifier, isTypingTarget } from "../../lib/keyboard";
import { useAcceptFiles } from "../../lib/useAcceptFiles";
import { useIncomingTransfer } from "../../lib/useIncomingTransfer";
import { useJobRunner } from "../../lib/useJobRunner";
import { useResultView } from "../../lib/useResultView";
import { useToolShortcuts } from "../../lib/useToolShortcuts";
import { compressionParams, outputFormat, type Compression } from "./compression";
import { copyPicture } from "./copyPicture";
import { centeredRect, compileOps, CROP_RATIOS, fitOps, isEdited, seenCrop, seenSize, withCrop } from "./operations";
import { useImageToolsForm } from "./store";
import { createDefaultOperations, type ImageOperations, type PreviewData, type SaveResult } from "./types";
import { useImagePreview, useImageResult } from "./useImagePreview";

/** Remembers the size of an opened photo and fits edits copied from a photo of another size to it. */
function fitToPhoto(data: PreviewData) {
  const { sizes, opsByFile, set } = useImageToolsForm.getState();
  const { path, width, height } = data;
  const existing = opsByFile[path];
  set({ sizes: { ...sizes, [path]: { width, height } } });
  if (existing && existing.baseWidth === width && existing.baseHeight === height) return;
  set({
    opsByFile: { ...opsByFile, [path]: existing ? fitOps(existing, width, height) : createDefaultOperations(width, height) },
  });
}

/** The backend's operations of each edited file. Files never opened have their size read first, to fit the edits to them. */
async function editsOf(files: string[]): Promise<Record<string, Record<string, unknown>>> {
  const { opsByFile, sizes, set } = useImageToolsForm.getState();
  const edited = files.filter((file) => isEdited(opsByFile[file]));
  const unknown = edited.filter((file) => !sizes[file]);
  const known = { ...sizes };
  if (unknown.length) {
    const found = await api.image_editor.sizes(unknown);
    unknown.forEach((file, i) => {
      const size = found[i];
      if (size) known[file] = size;
    });
    set({ sizes: known });
  }
  return Object.fromEntries(
    edited.map((file) => {
      const ops = opsByFile[file];
      const size = known[file] ?? { width: ops.baseWidth ?? 0, height: ops.baseHeight ?? 0 };
      return [file, compileOps(ops, size.width, size.height)];
    }),
  );
}

export function useImageEditor() {
  const { t } = useTranslation();
  const notify = useNotify();
  const form = useImageToolsForm();
  const { files, selected, opsByFile } = form;
  const outputDir = useOutputDir(form.outputDir);
  /** The crop being drawn, on the picture as it is seen. */
  const [draft, setDraft] = useState<{ rect: CropRect; preset: string } | null>(null);

  const job = useJobRunner<SaveResult>("image_editor", {
    onDone: (res) => {
      if (!res.processed) notify.warning(t("common.errorsCount", { count: res.failed }));
    },
    onError: (err) => notify.error(t("imageTools.toast.error"), { body: err }),
  });
  const batchResult = job.result && !job.result.outPath && job.result.processed > 0 ? job.result : null;
  const results = useResultView(job, !!batchResult);

  const current = files[selected] ?? null;
  const { source: preview, error: previewError } = useImagePreview(current, fitToPhoto);
  const ops = useMemo(
    () => (current && preview ? (opsByFile[current] ?? createDefaultOperations(preview.width, preview.height)) : null),
    [current, preview, opsByFile],
  );
  const operations = useMemo(() => (ops && preview ? compileOps(ops, preview.width, preview.height) : null), [ops, preview]);
  const { picture, updating, result, resultError } = useImageResult(preview, { operations, output: compressionParams(form) });
  const edited = new Set(files.filter((file) => isEdited(opsByFile[file])));

  useEffect(() => setDraft(null), [current]);

  const change = (patch: Parameters<typeof form.set>[0]) => {
    job.reset();
    form.set(patch);
  };

  const acceptFiles = useAcceptFiles(ALL_IMAGE_EXTENSIONS);
  const addFiles = (paths: string[]) => {
    const accepted = acceptFiles(paths);
    if (accepted.length) change({ files: addUnique(useImageToolsForm.getState().files, accepted) });
  };
  const browse = async () => addFiles(await api.dialogs.openFiles([dialogFilter(t, "images", ALL_IMAGE_EXTENSIONS)]));
  const browseFolder = async () => {
    const folder = await api.dialogs.openFolder();
    if (!folder) return;
    try {
      const found = await api.image_editor.folderImages(folder);
      if (found.length) addFiles(found);
      else notify.warning(t("imageTools.folderEmpty"));
    } catch (err) {
      notify.error(errorMessage(t, err));
    }
  };
  useIncomingTransfer("image_tools", addFiles);

  const updateOps = (updater: (prev: ImageOperations) => ImageOperations) => {
    if (!current || !preview) return;
    const { opsByFile: all } = useImageToolsForm.getState();
    change({ opsByFile: { ...all, [current]: updater(all[current] ?? createDefaultOperations(preview.width, preview.height)) } });
  };

  const seen = ops && preview && seenSize(ops, preview);
  const startCrop = () => ops && preview && !draft && setDraft({ rect: seenCrop(ops, preview), preset: ops.cropPreset });
  const changeCropPreset = (preset: string) => {
    if (!ops || !preview || !seen) return;
    const whole = { x: 0, y: 0, w: seen.width, h: seen.height };
    const ratio = CROP_RATIOS[preset];
    const rect = ratio ? centeredRect(ratio, whole) : preset === "original" ? whole : (draft?.rect ?? seenCrop(ops, preview));
    setDraft({ rect, preset });
  };
  const applyCrop = () => {
    if (!draft || !preview) return;
    updateOps((prev) => withCrop(prev, preview, draft.rect, draft.preset));
    setDraft(null);
  };

  const applyToAll = () => {
    if (!ops) return;
    change({ opsByFile: Object.fromEntries(files.map((file) => [file, { ...ops }])) });
    notify.success(t("imageTools.appliedToAll"));
  };

  const copy = async () => {
    const shown = result?.dataUrl ?? picture?.dataUrl;
    if (!shown) return;
    try {
      await copyPicture(shown);
      notify.success(t("imageTools.copied"));
    } catch {
      notify.error(t("imageTools.toast.copyError"));
    }
  };

  // A file that cannot be previewed must not block saving the others.
  const canSave = !job.running && !!outputDir && (files.length > 1 || (!!preview && !resultError));
  const save = async () => {
    applyCrop();
    try {
      const edits = await editsOf(files);
      await job.start(() => api.image_editor.start({ files, outputDir, operations: edits, ...compressionParams(form) }));
    } catch (err) {
      notify.error(t("imageTools.toast.error"), { body: errorMessage(t, err) });
    }
  };
  useToolShortcuts({ run: canSave && save, open: browse });

  const onKey = useEventCallback((e: KeyboardEvent) => {
    if (!preview || hasCommandModifier(e) || isTypingTarget(e.target)) return;
    if (e.key.toLowerCase() === "c") startCrop();
    else if (draft && (e.key === "Enter" || e.key === "Escape")) {
      e.preventDefault();
      if (e.key === "Enter") applyCrop();
      else setDraft(null);
    }
  });
  useEffect(() => {
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onKey]);

  const saved = job.result;
  const barResult: ActionBarResult | null = !saved?.processed
    ? null
    : saved.outPath
      ? {
          title: t("imageTools.toast.saveSuccess"),
          detail: saved.results[0]?.noGain ? t("imageTools.noGain") : sizeChange(saved.inBytes, saved.outBytes),
          path: saved.outPath,
          sourceToolId: "image_tools",
        }
      : {
          title: t("imageTools.toast.batchSuccess", { count: saved.processed }),
          detail: [
            sizeChange(saved.inBytes, saved.outBytes),
            saved.failed > 0 && t("common.errorsCount", { count: saved.failed }),
          ]
            .filter(Boolean)
            .join(" · "),
          path: saved.outputDir,
          folder: true,
          files: saved.files,
          sourceToolId: "image_tools",
        };

  return {
    files,
    selected,
    current,
    edited,
    addFiles,
    browse,
    browseFolder,
    select: (index: number) => {
      applyCrop();
      form.set({ selected: index });
    },
    removeAt: (index: number) => change(removeFileAt(files, selected, index)),

    preview,
    picture,
    updating,
    result,
    error: previewError ?? resultError,

    ops,
    updateOps,
    resetAll: () => {
      setDraft(null);
      if (preview) updateOps(() => createDefaultOperations(preview.width, preview.height));
    },
    applyToAll,

    draft,
    /** Size of the picture the crop is drawn on. */
    seen,
    startCrop,
    changeCrop: (rect: CropRect) => setDraft((prev) => prev && { ...prev, rect }),
    changeCropPreset,
    resetCrop: () => seen && setDraft({ rect: { x: 0, y: 0, w: seen.width, h: seen.height }, preset: "free" }),
    cancelCrop: () => setDraft(null),
    applyCrop,

    compression: form as Compression,
    changeCompression: (patch: Partial<Compression>) => change(patch),
    format: current ? outputFormat(form.format, current) : "",

    outputDir: form.outputDir,
    setOutputDir: (dir: string) => form.set({ outputDir: dir }),
    copy,
    canSave,
    save,
    job,
    batchResult,
    results,
    barResult,
  };
}

export type ImageEditor = ReturnType<typeof useImageEditor>;
