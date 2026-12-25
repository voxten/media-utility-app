import { useEffect, useMemo, useState } from "react";
import { makeStyles, mergeClasses, Spinner } from "@fluentui/react-components";
import { ErrorCircle24Regular, Image24Regular } from "@fluentui/react-icons";
import { useTranslation } from "react-i18next";
import { ActionBar, type ActionBarResult } from "../../components/ActionBar";
import { AfterGallery } from "../../components/AfterGallery";
import { DropZone } from "../../components/DropZone";
import { EmptyState } from "../../components/EmptyState";
import { FileStrip } from "../../components/FileStrip";
import { ImageComparison } from "../../components/ImageComparison";
import { useNotify } from "../../components/notify";
import { useOutputDir } from "../../components/outputDir";
import { OutputFields } from "../../components/OutputFields";
import { RunButton } from "../../components/RunButton";
import { SettingsGroup, SettingsNumber, SettingsRow } from "../../components/SettingsPanel";
import { SingleFileHead, Workbench } from "../../components/Workbench";
import { UiPillGroup, UiSegmented, UiSelect, UiSlider } from "../../design/controls";
import { api } from "../../lib/bridge";
import { checkerboard } from "../../lib/checkerboard";
import { errorMessage } from "../../lib/errors";
import { addUnique, removeFileAt } from "../../lib/fileList";
import { dialogFilter, formatList, formatName, IMAGE_EXTENSIONS, imageFormatLabel, type ImageOutputFormat } from "../../lib/fileTypes";
import { formatBytes } from "../../lib/format";
import { useAcceptFiles } from "../../lib/useAcceptFiles";
import { useIncomingTransfer } from "../../lib/useIncomingTransfer";
import { useJobRunner } from "../../lib/useJobRunner";
import { useResultView } from "../../lib/useResultView";
import { useToolShortcuts } from "../../lib/useToolShortcuts";
import { useCompressorForm, type CompressMode } from "./store";

const FORMATS: ImageOutputFormat[] = ["original", "webp", "jpeg", "png"];
const TARGET_PRESETS_KB = [200, 500, 1000, 2000];
const PREVIEW_DELAY_MS = 200;

interface PreviewData {
  path: string;
  fileName: string;
  size: number;
  width: number;
  height: number;
  format: string;
  hasAlpha: boolean;
  dataUrl: string;
}

interface CompressedPreview {
  compressedBytes: number;
  savedBytes: number;
  savedPercent: number;
  dataUrl: string;
}

interface CompressResult {
  total: number;
  processed: number;
  failed: number;
  inBytes: number;
  outBytes: number;
  savedBytes: number;
  savedPercent: number;
  outputDir: string;
  outPath?: string;
  files?: string[];
  results: { file: string; dest: string; inBytes: number; outBytes: number; savedPercent: number; noGain?: boolean }[];
}

const useStyles = makeStyles({
  stage: { ...checkerboard() },
});

export default function CompressorPage() {
  const { t } = useTranslation();
  const styles = useStyles();
  const notify = useNotify();

  const form = useCompressorForm();
  const { files, selected, mode, format, quality, targetKb } = form;
  const outputDir = useOutputDir(form.outputDir);
  const [preview, setPreview] = useState<PreviewData | null>(null);
  const [compressed, setCompressed] = useState<CompressedPreview | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);

  const job = useJobRunner<CompressResult>("compressor", {
    onDone: (res) => {
      if (!res.processed) notify.warning(t("common.errorsCount", { count: res.failed }));
    },
    onError: (err) => notify.error(t("compressor.toast.error"), { body: err }),
  });

  const current = files[selected] ?? null;
  const params = useMemo(
    () => ({ format, mode, quality, targetKb: mode === "target" ? Number(targetKb) || 500 : undefined }),
    [format, mode, quality, targetKb],
  );

  const acceptFiles = useAcceptFiles(IMAGE_EXTENSIONS);
  const addFiles = (paths: string[]) => {
    const accepted = acceptFiles(paths);
    if (!accepted.length) return;
    job.reset();
    form.set({ files: addUnique(useCompressorForm.getState().files, accepted) });
  };

  const browse = async () => addFiles(await api.dialogs.openFiles([dialogFilter(t, "images")]));

  const removeAt = (index: number) => {
    job.reset();
    form.set(removeFileAt(files, selected, index));
  };

  useIncomingTransfer("compressor", addFiles);

  useEffect(() => {
    setPreview(null);
    setCompressed(null);
    setPreviewError(null);
    if (!current) return;
    let live = true;
    api.compressor
      .loadPreview(current)
      .then((p) => live && setPreview(p))
      .catch((err) => live && setPreviewError(errorMessage(t, err)));
    return () => {
      live = false;
    };
  }, [current, t]);

  useEffect(() => {
    if (!preview) return;
    let live = true;
    const timer = window.setTimeout(async () => {
      try {
        const res = await api.compressor.preview(preview.path, params);
        if (live) setCompressed(res);
      } catch (err) {
        if (live) setPreviewError(errorMessage(t, err));
      }
    }, PREVIEW_DELAY_MS);
    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, [preview, params, t]);

  const canStart = !job.running && !!outputDir && (!!compressed || (!!previewError && files.length > 1));
  const start = () =>
    job
      .start(() => api.compressor.start({ files, outputDir, ...params }))
      .catch((err) => notify.error(t("compressor.toast.error"), { body: errorMessage(t, err) }));

  useToolShortcuts({ run: canStart && start, open: browse });

  const result = job.result;
  const batchResult = result && !result.outPath && result.results.length > 0 ? result : null;
  const results = useResultView(job, !!batchResult);
  const outLabel = format === "original" ? (preview ? formatName(preview.format) : "—") : format.toUpperCase();

  const barResult: ActionBarResult | null = result?.outPath
    ? {
        title: t("compressor.toast.success"),
        detail: result.results[0]?.noGain ? t("compressor.noGain") : undefined,
        path: result.outPath,
        sourceToolId: "compressor",
      }
    : batchResult?.processed
      ? {
          title: t("compressor.compressedCount", { count: batchResult.processed }),
          detail: [
            t("compressor.summary", {
              processed: batchResult.processed,
              total: batchResult.total,
              saved: formatBytes(batchResult.savedBytes),
              percent: batchResult.savedPercent,
            }),
            batchResult.failed > 0 && t("common.errorsCount", { count: batchResult.failed }),
          ]
            .filter(Boolean)
            .join(" · "),
          path: batchResult.outputDir,
          folder: true,
          files: batchResult.files ?? batchResult.results.map((r) => r.dest),
          sourceToolId: "compressor",
        }
      : null;

  const settings = (
    <>
      <SettingsGroup title={t("compressor.sizeTitle")}>
        <div className="ui-set-result">
          <strong>{compressed ? formatBytes(compressed.compressedBytes) : "…"}</strong>
          {preview && <span className="ui-muted">{t("compressor.sizeOf", { size: formatBytes(preview.size) })}</span>}
          {compressed && compressed.savedPercent > 0 && <span className="ui-sage">−{compressed.savedPercent}%</span>}
        </div>
      </SettingsGroup>

      <SettingsGroup title={t("compressor.compression")}>
        <UiSegmented<CompressMode>
          value={mode}
          onChange={(next) => form.set({ mode: next })}
          options={[
            { value: "smart", label: t("compressor.quality") },
            { value: "target", label: t("compressor.modeTargetShort") },
            { value: "lossless", label: t("compressor.modeLossless") },
          ]}
          ariaLabel={t("compressor.mode")}
        />
        {mode === "smart" && (
          <UiSlider
            label={t("compressor.quality")}
            value={quality}
            min={20}
            max={100}
            format={(v) => `${v}%`}
            onChange={(next) => form.set({ quality: next })}
          />
        )}
        {mode === "target" && (
          <>
            <SettingsNumber
              label={t("compressor.targetSize")}
              unit="KB"
              min={1}
              value={targetKb}
              onChange={(next) => form.set({ targetKb: next })}
            />
            <UiPillGroup
              size="sm"
              value={String(targetKb)}
              onChange={(v) => form.set({ targetKb: v })}
              options={TARGET_PRESETS_KB.map((kb) => ({
                value: String(kb),
                label: kb >= 1000 ? `${kb / 1000} MB` : `${kb} KB`,
              }))}
            />
          </>
        )}
        <SettingsRow label={t("common.format")}>
          <UiSelect<ImageOutputFormat>
            options={FORMATS.map((f) => ({ value: f, label: imageFormatLabel(t, f) }))}
            value={format}
            ariaLabel={t("common.outputFormat")}
            onChange={(next) => form.set({ format: next })}
          />
        </SettingsRow>
      </SettingsGroup>
    </>
  );

  return (
    <Workbench
      toolId="compressor"
      empty={
        !files.length && (
          <DropZone
            fill
            icon={Image24Regular}
            title={t("compressor.dropTitle")}
            hint={t("compressor.dropHint", { formats: formatList(IMAGE_EXTENSIONS) })}
            onFiles={addFiles}
            onBrowse={browse}
          />
        )
      }
      onBrowse={browse}
      onFiles={addFiles}
      settings={settings}
    >
      {batchResult && results.open ? (
        <AfterGallery
          title={t("transfer.compressedTitle")}
          items={batchResult.results.map((r) => ({
            file: r.dest,
            originalSize: r.inBytes,
            size: r.outBytes,
            savedPercent: r.savedPercent,
            note: r.noGain ? t("compressor.noGain") : undefined,
          }))}
          onClose={results.close}
        />
      ) : (
        <>
          <SingleFileHead
            path={current ?? ""}
            toolId="compressor"
            info={preview && `${preview.width}×${preview.height} · ${formatName(preview.format)}`}
            onRemove={() => removeAt(selected)}
          />
          <div className={mergeClasses("ui-wb-preview", styles.stage)}>
            {preview && compressed?.dataUrl ? (
              <ImageComparison
                before={preview.dataUrl}
                after={compressed.dataUrl}
                beforeLabel={`${t("compressor.before")} · ${formatBytes(preview.size)}`}
                afterLabel={`${outLabel} · ${formatBytes(compressed.compressedBytes)}`}
              />
            ) : previewError ? (
              <EmptyState icon={ErrorCircle24Regular} title={previewError} />
            ) : (
              <Spinner label={t("common.loading")} />
            )}
          </div>
          {files.length > 1 && (
            <FileStrip files={files} selected={selected} onSelect={(i) => form.set({ selected: i })} onRemove={removeAt} />
          )}
        </>
      )}

      <ActionBar
        job={job.job}
        fields={<OutputFields dir={form.outputDir} onDirChange={(dir) => form.set({ outputDir: dir })} />}
        result={barResult}
        onCancel={job.cancel}
      >
        <RunButton disabled={!canStart} onClick={start}>
          {files.length > 1 ? t("compressor.compressAll", { count: files.length }) : t("compressor.compressAction")}
        </RunButton>
      </ActionBar>
    </Workbench>
  );
}
