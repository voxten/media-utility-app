import { useEffect, useMemo, useState } from "react";
import { Spinner, useEventCallback } from "@fluentui/react-components";
import { Copy16Regular, ErrorCircle24Regular, Image24Regular } from "@fluentui/react-icons";
import { useTranslation } from "react-i18next";
import { ActionBar, type ActionBarResult } from "../../components/ActionBar";
import { AfterGallery } from "../../components/AfterGallery";
import { DropZone } from "../../components/DropZone";
import { EmptyState } from "../../components/EmptyState";
import { FileStrip } from "../../components/FileStrip";
import { ImageCanvasStage } from "../../components/ImageCanvasStage";
import type { CropRect } from "../../components/InteractiveCropOverlay";
import { useNotify } from "../../components/notify";
import { useOutputDir } from "../../components/outputDir";
import { OutputFields } from "../../components/OutputFields";
import { RunButton } from "../../components/RunButton";
import { SettingsGroup, SettingsRow } from "../../components/SettingsPanel";
import { SingleFileHead, Workbench } from "../../components/Workbench";
import { UiButton, UiSelect } from "../../design/controls";
import { api } from "../../lib/bridge";
import { errorMessage } from "../../lib/errors";
import { addUnique, removeFileAt } from "../../lib/fileList";
import { dialogFilter, formatList, formatName, IMAGE_EXTENSIONS, imageFormatLabel, type ImageOutputFormat } from "../../lib/fileTypes";
import { fileName, formatBytes, joinPath } from "../../lib/format";
import { hasCommandModifier, isTypingTarget } from "../../lib/keyboard";
import { useAcceptFiles } from "../../lib/useAcceptFiles";
import { useIncomingTransfer } from "../../lib/useIncomingTransfer";
import { useJobRunner } from "../../lib/useJobRunner";
import { useResultView } from "../../lib/useResultView";
import { useToolShortcuts } from "../../lib/useToolShortcuts";
import { ImageSettings } from "./ImageSettings";
import { compileOps, CROP_RATIOS, fitOps, isEdited } from "./operations";
import { useImageToolsForm } from "./store";
import {
  type ActiveTool,
  type BatchResult,
  type ImageOperations,
  type PreviewData,
  type TransformResult,
  createDefaultOperations,
} from "./types";

const PREVIEW_DELAY_MS = 150;
const OUTPUT_FORMATS: ImageOutputFormat[] = ["original", "png", "jpeg", "webp"];

const cropOf = (ops: ImageOperations, width: number, height: number): CropRect =>
  ops.cropActive ? { x: ops.cropX, y: ops.cropY, w: ops.cropW, h: ops.cropH } : { x: 0, y: 0, w: width, h: height };

export default function ImageToolsPage() {
  const { t } = useTranslation();
  const notify = useNotify();

  const form = useImageToolsForm();
  const { files, selected, opsByFile, sizes, activeTool, outputFormat, saved } = form;
  const outputDir = useOutputDir(form.outputDir);
  const [preview, setPreview] = useState<PreviewData | null>(null);
  const [transformed, setTransformed] = useState<TransformResult | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [updating, setUpdating] = useState(false);
  const [crop, setCrop] = useState<CropRect>({ x: 0, y: 0, w: 0, h: 0 });
  const setActiveTool = (tool: ActiveTool) => form.set({ activeTool: tool });
  const setOpsByFile = (update: (prev: Record<string, ImageOperations>) => Record<string, ImageOperations>) =>
    form.set({ opsByFile: update(useImageToolsForm.getState().opsByFile) });

  const job = useJobRunner<BatchResult>("image_editor", {
    onDone: (res) => {
      if (!res.processed) notify.warning(t("common.errorsCount", { count: res.failed }));
    },
    onError: (err) => notify.error(t("imageTools.toast.error"), { body: err }),
  });

  const batchResult = job.result?.results.length ? job.result : null;
  const results = useResultView(job, !!batchResult);

  const current = files[selected] ?? null;
  const ops = useMemo(
    () => (current && preview ? (opsByFile[current] ?? createDefaultOperations(preview.width, preview.height)) : null),
    [current, preview, opsByFile],
  );

  const resetResults = () => {
    job.reset();
    form.set({ saved: null });
  };

  const acceptFiles = useAcceptFiles(IMAGE_EXTENSIONS);
  const addFiles = (paths: string[]) => {
    const accepted = acceptFiles(paths);
    if (!accepted.length) return;
    resetResults();
    form.set({ files: addUnique(useImageToolsForm.getState().files, accepted) });
  };

  const browse = async () => addFiles(await api.dialogs.openFiles([dialogFilter(t, "images")]));

  const removeAt = (index: number) => {
    resetResults();
    form.set(removeFileAt(files, selected, index));
  };

  useIncomingTransfer("image_tools", addFiles);

  useEffect(() => {
    setPreview(null);
    setTransformed(null);
    setPreviewError(null);
    if (!current) return;
    let live = true;
    api.image_editor
      .loadPreview(current)
      .then((data) => {
        if (!live) return;
        setPreview(data);
        const state = useImageToolsForm.getState();
        state.set({ sizes: { ...state.sizes, [current]: { width: data.width, height: data.height } } });
        const { opsByFile } = useImageToolsForm.getState();
        const existing = opsByFile[current];
        // Edits copied from a photo of another size are carried over to this one's size.
        if (!existing || existing.baseWidth !== data.width || existing.baseHeight !== data.height) {
          const fitted = existing ? fitOps(existing, data.width, data.height) : createDefaultOperations(data.width, data.height);
          state.set({ opsByFile: { ...opsByFile, [current]: fitted } });
        }
      })
      .catch((err) => live && setPreviewError(errorMessage(t, err)));
    return () => {
      live = false;
    };
  }, [current, t]);

  // Sync the crop box with the stored crop whenever the file changes or its preview arrives.
  useEffect(() => {
    if (preview && ops) setCrop(cropOf(ops, preview.width, preview.height));
  }, [preview]); // eslint-disable-line react-hooks/exhaustive-deps -- `ops` changes on every edit and must not reset an in-progress crop

  useEffect(() => {
    if (!current || !preview || !ops) return;
    let live = true;
    const timer = window.setTimeout(async () => {
      setUpdating(true);
      try {
        const res = await api.image_editor.previewTransform(current, compileOps(ops, preview.width, preview.height));
        if (live) setTransformed(res);
      } catch (err) {
        console.warn("Image preview failed:", err);
      } finally {
        if (live) setUpdating(false);
      }
    }, PREVIEW_DELAY_MS);
    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, [current, preview, ops]);

  const updateOps = (updater: (prev: ImageOperations) => ImageOperations) => {
    if (!current || !preview) return;
    resetResults();
    setOpsByFile((prev) => ({ ...prev, [current]: updater(prev[current] ?? createDefaultOperations(preview.width, preview.height)) }));
  };

  const applyCrop = () => {
    updateOps((prev) => ({ ...prev, cropActive: true, cropX: crop.x, cropY: crop.y, cropW: crop.w, cropH: crop.h }));
    setActiveTool("select");
  };

  const cancelCrop = () => {
    if (preview && ops) setCrop(cropOf(ops, preview.width, preview.height));
    setActiveTool("select");
  };

  const resetCrop = () => {
    if (!preview) return;
    updateOps((prev) => ({ ...prev, cropActive: false, cropPreset: "free", cropX: 0, cropY: 0, cropW: preview.width, cropH: preview.height }));
    setCrop({ x: 0, y: 0, w: preview.width, h: preview.height });
  };

  const changeCropPreset = (preset: string) => {
    if (!preview) return;
    setActiveTool("crop");
    updateOps((prev) => ({ ...prev, cropPreset: preset }));
    const ratio = CROP_RATIOS[preset];
    if (!ratio) return;
    let w = preview.width;
    let h = Math.round(w / ratio);
    if (h > preview.height) {
      h = preview.height;
      w = Math.round(h * ratio);
    }
    setCrop({ x: Math.round((preview.width - w) / 2), y: Math.round((preview.height - h) / 2), w, h });
  };

  const resetAll = () => {
    if (!preview) return;
    updateOps(() => createDefaultOperations(preview.width, preview.height));
    setCrop({ x: 0, y: 0, w: preview.width, h: preview.height });
  };

  const applyToAll = () => {
    if (!ops) return;
    resetResults();
    form.set({ opsByFile: Object.fromEntries(files.map((f) => [f, { ...ops }])) });
    notify.success(t("imageTools.appliedToAll"));
  };

  const copyToClipboard = async () => {
    if (!transformed?.dataUrl) return;
    try {
      const blob = await (await fetch(transformed.dataUrl)).blob();
      await navigator.clipboard.write([new ClipboardItem({ [blob.type]: blob })]);
      notify.success(t("imageTools.copied"));
    } catch {
      notify.error(t("imageTools.toast.copyError"));
    }
  };

  // A file that cannot be previewed must not block saving the others.
  const canSave = !job.running && !!outputDir && (!!preview || files.length > 1);
  const save = async () => {
    if (!outputDir) return;
    if (files.length === 1) {
      if (!current || !preview || !ops) return;
      form.set({ saved: null });
      const ext = preview.format.toLowerCase() === "jpeg" ? "jpg" : preview.format.toLowerCase();
      const outPath = joinPath(outputDir, `${fileName(current).replace(/\.[^.]+$/, "")}_edited.${ext}`);
      try {
        form.set({ saved: await api.image_editor.saveTransformed(current, outPath, compileOps(ops, preview.width, preview.height)) });
      } catch (err) {
        notify.error(t("imageTools.toast.error"), { body: errorMessage(t, err) });
      }
      return;
    }
    // Files never opened have no known size yet; crop and resize need it to fit each photo.
    const unknown = files.filter((f) => opsByFile[f] && !sizes[f]);
    let known = sizes;
    if (unknown.length) {
      try {
        const found = await api.image_editor.sizes(unknown);
        known = { ...sizes };
        unknown.forEach((f, i) => {
          const size = found[i];
          if (size) known[f] = size;
        });
        form.set({ sizes: known });
      } catch (err) {
        notify.error(t("imageTools.toast.error"), { body: errorMessage(t, err) });
        return;
      }
    }
    const perFile = Object.fromEntries(
      files.map((f) => {
        const fileOps = opsByFile[f];
        if (!fileOps) return [f, {}];
        const size = known[f] ?? { width: fileOps.baseWidth ?? 0, height: fileOps.baseHeight ?? 0 };
        return [f, compileOps(fileOps, size.width, size.height)];
      }),
    );
    job
      .start(() => api.image_editor.startBatch(files, outputDir, perFile, outputFormat === "original" ? undefined : outputFormat))
      .catch((err) => notify.error(errorMessage(t, err)));
  };

  const onKey = useEventCallback((e: KeyboardEvent) => {
    if (!preview || hasCommandModifier(e) || isTypingTarget(e.target)) return;
    const key = e.key.toLowerCase();
    if (key === "c") setActiveTool("crop");
    else if (key === "v") setActiveTool("select");
    else if ((e.key === "Enter" || e.key === "Escape") && activeTool === "crop") {
      e.preventDefault();
      if (e.key === "Enter") applyCrop();
      else cancelCrop();
    }
  });

  useEffect(() => {
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onKey]);

  useToolShortcuts({ run: canSave && save, open: browse });

  if (!files.length) {
    return (
      <Workbench
        toolId="image_tools"
        empty={
          <DropZone
            fill
            icon={Image24Regular}
            title={t("imageTools.dropTitle")}
            hint={t("imageTools.dropHint", { formats: formatList(IMAGE_EXTENSIONS) })}
            accept={IMAGE_EXTENSIONS}
            onFiles={addFiles}
            onBrowse={browse}
          />
        }
      />
    );
  }

  const cropping = activeTool === "crop";
  const edited = new Set(files.filter((f) => isEdited(opsByFile[f])));
  const resized = current && edited.has(current) && transformed && preview && (transformed.width !== preview.width || transformed.height !== preview.height);

  const infoLine =
    preview &&
    [
      `${preview.width}×${preview.height}${resized ? ` → ${transformed.width}×${transformed.height}` : ""}`,
      formatName(preview.format),
      formatBytes(preview.size),
    ].join(" · ");

  const barResult: ActionBarResult | null = saved
    ? {
        title: t("imageTools.toast.saveSuccess"),
        detail: `${saved.width}×${saved.height} · ${formatBytes(saved.bytes)}`,
        path: saved.outPath,
        sourceToolId: "image_tools",
      }
    : batchResult && {
        title: t("imageTools.toast.batchSuccess", { count: batchResult.processed }),
        detail: batchResult.failed > 0 ? t("common.errorsCount", { count: batchResult.failed }) : undefined,
        path: batchResult.outputDir,
        folder: true,
        files: batchResult.files ?? batchResult.results.map((r) => r.dest),
        sourceToolId: "image_tools",
      };

  const settings = preview && ops && (
    <>
      <ImageSettings
        ops={ops}
        naturalWidth={preview.width}
        naturalHeight={preview.height}
        cropping={cropping}
        onOpsChange={updateOps}
        onCropStart={() => setActiveTool("crop")}
        onCropPresetChange={changeCropPreset}
      />
      {files.length > 1 && (
        <SettingsGroup>
          <SettingsRow label={t("common.outputFormat")}>
            <UiSelect
              options={OUTPUT_FORMATS.map((f) => ({ value: f, label: imageFormatLabel(t, f) }))}
              value={outputFormat}
              ariaLabel={t("common.outputFormat")}
              onChange={(next) => form.set({ outputFormat: next })}
            />
          </SettingsRow>
        </SettingsGroup>
      )}
    </>
  );

  return (
    <Workbench toolId="image_tools" onBrowse={browse} onFiles={addFiles} settings={settings}>
      {batchResult && results.open ? (
        <AfterGallery
          title={t("transfer.processedTitle")}
          items={batchResult.results.map((r) => ({ file: r.dest, size: r.bytes, width: r.width, height: r.height }))}
          onClose={results.close}
        />
      ) : (
        <>
          <SingleFileHead path={current ?? ""} toolId="image_tools" info={infoLine} onRemove={() => removeAt(selected)}>
            {current && edited.has(current) && (
              <UiButton size="sm" variant="subtle" onClick={resetAll}>
                {t("imageTools.reset")}
              </UiButton>
            )}
          </SingleFileHead>
          <div className="ui-wb-preview is-flush">
            {preview && ops ? (
              <ImageCanvasStage
                imageSrc={cropping ? preview.dataUrl : (transformed?.dataUrl ?? preview.dataUrl)}
                naturalWidth={cropping || !transformed ? preview.width : transformed.width}
                naturalHeight={cropping || !transformed ? preview.height : transformed.height}
                cropping={cropping}
                crop={crop}
                cropPreset={ops.cropPreset}
                isLoading={updating}
                onCropChange={setCrop}
                onApplyCrop={applyCrop}
                onCancelCrop={cancelCrop}
                onResetCrop={resetCrop}
              />
            ) : previewError ? (
              <EmptyState icon={ErrorCircle24Regular} title={previewError} />
            ) : (
              <Spinner label={t("common.loading")} />
            )}
          </div>
          {files.length > 1 && (
            <FileStrip
              files={files}
              selected={selected}
              onSelect={(index) => form.set({ selected: index })}
              onRemove={removeAt}
              edited={edited}
              actions={
                <UiButton size="sm" variant="subtle" onClick={applyToAll}>
                  {t("imageTools.applyToAll")}
                </UiButton>
              }
            />
          )}
        </>
      )}

      <ActionBar
        job={job.job}
        fields={<OutputFields dir={form.outputDir} onDirChange={(dir) => form.set({ outputDir: dir })} />}
        result={barResult}
        onCancel={job.cancel}
      >
        <UiButton disabled={!transformed} onClick={copyToClipboard}>
          <Copy16Regular />
          {t("imageTools.copyClipboard")}
        </UiButton>
        <RunButton disabled={!canSave} onClick={save}>
          {files.length > 1 ? t("imageTools.processBatch", { count: files.length }) : t("imageTools.saveAction")}
        </RunButton>
      </ActionBar>
    </Workbench>
  );
}
