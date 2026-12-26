import { useEffect, useMemo, useRef, useState } from "react";
import { Spinner } from "@fluentui/react-components";
import {
  ArrowRotateClockwise20Regular,
  ArrowRotateCounterclockwise20Regular,
  Crop16Regular,
  Eye16Regular,
  FlipHorizontal20Regular,
  FlipVertical20Regular,
  Gif24Regular,
} from "@fluentui/react-icons";
import { useTranslation } from "react-i18next";
import { ActionBar, type ActionBarResult } from "../../components/ActionBar";
import { AfterGallery } from "../../components/AfterGallery";
import { DropZone } from "../../components/DropZone";
import { FileStrip } from "../../components/FileStrip";
import { CropBar } from "../../components/CropBar";
import { ImageCanvasStage } from "../../components/ImageCanvasStage";
import type { CropRect } from "../../components/InteractiveCropOverlay";
import { useNotify } from "../../components/notify";
import { useOutputDir } from "../../components/outputDir";
import { OutputFields } from "../../components/OutputFields";
import { RunButton } from "../../components/RunButton";
import { SettingsGroup, SettingsRow, SettingsSwitch } from "../../components/SettingsPanel";
import { TrimFields } from "../../components/timeline/TrimFields";
import { TrimTimeline } from "../../components/timeline/TrimTimeline";
import { SingleFileHead, Workbench } from "../../components/Workbench";
import { UiButton, UiSlider } from "../../design/controls";
import { api } from "../../lib/bridge";
import { errorMessage } from "../../lib/errors";
import { addUnique, removeFileAt } from "../../lib/fileList";
import { ANIMATION_EXTENSIONS, dialogFilter, formatList, formatName } from "../../lib/fileTypes";
import { formatBytes, formatDuration } from "../../lib/format";
import type { AnimationInfo, GifEditorPreview, GifEditorResult, GifFormat } from "../../lib/types";
import { useAcceptFiles } from "../../lib/useAcceptFiles";
import { useIncomingTransfer } from "../../lib/useIncomingTransfer";
import { useJobRunner } from "../../lib/useJobRunner";
import { useResultView } from "../../lib/useResultView";
import { useToolShortcuts } from "../../lib/useToolShortcuts";
import { GifOutputSettings } from "./GifOutputSettings";
import { NO_EDITS, toOperations, useGifEditorForm, type Edits } from "./store";
import { useCropKeys } from "./useCropKeys";
import { useFrameLoader } from "./useFrameLoader";
import { useGifOutput } from "./useGifOutput";

const FORMATS: GifFormat[] = ["gif", "webp", "apng", "mp4"];

const isEdited = (edits: Edits | undefined) => !!edits && Object.keys(toOperations(edits)).length > 0;

export default function GifEditorPage() {
  const { t } = useTranslation();
  const notify = useNotify();

  const form = useGifEditorForm();
  const { files, selected, editsByFile } = form;
  const outputDir = useOutputDir(form.outputDir);
  const [info, setInfo] = useState<AnimationInfo | null>(null);
  const [gifsicle, setGifsicle] = useState(false);
  const [draftCrop, setDraftCrop] = useState<CropRect | null>(null);
  const [preview, setPreview] = useState<GifEditorPreview | null>(null);
  const [previewing, setPreviewing] = useState(false);

  const output = useGifOutput("gif_editor", FORMATS, gifsicle);
  const job = useJobRunner<GifEditorResult>("gif_editor", {
    onError: (err) => notify.error(t("gif_editor.errors.render"), { body: err }),
  });

  const single = files.length === 1 && job.result?.results.length === 1 ? job.result.results[0] : null;
  const batchResult = !single && job.result?.results.length ? job.result : null;
  const results = useResultView(job, !!batchResult);

  const current = files[selected] ?? null;
  const edits = (current && editsByFile[current]) || NO_EDITS;
  const operations = useMemo(() => toOperations(edits), [edits]);
  const loadFrames = useFrameLoader(api.gif_editor.frames, current);

  const acceptFiles = useAcceptFiles(ANIMATION_EXTENSIONS);
  const addFiles = (paths: string[]) => {
    const accepted = acceptFiles(paths);
    if (!accepted.length) return;
    job.reset();
    form.set({ files: addUnique(useGifEditorForm.getState().files, accepted) });
  };

  const browse = async () => addFiles(await api.dialogs.openFiles([dialogFilter(t, "animations")]));

  useIncomingTransfer("gif_editor", addFiles);

  const removeAt = (index: number) => {
    job.reset();
    form.set(removeFileAt(files, selected, index));
  };

  const setEdits = (patch: Partial<Edits>) => {
    if (!current) return;
    job.reset();
    const prev = useGifEditorForm.getState().editsByFile;
    form.set({ editsByFile: { ...prev, [current]: { ...(prev[current] ?? NO_EDITS), ...patch } } });
  };

  const applyToAll = () => form.set({ editsByFile: Object.fromEntries(files.map((f) => [f, edits])) });

  useEffect(() => {
    setInfo(null);
    setDraftCrop(null);
    if (!current) return;
    let live = true;
    api.gif_editor
      .load(current)
      .then((res) => {
        if (!live) return;
        setInfo(res);
        setGifsicle(res.gifsicle);
      })
      .catch((err) => notify.error(t("gif_editor.errors.load"), { body: errorMessage(t, err) }));
    return () => {
      live = false;
    };
  }, [current, notify, t]);

  const previewRequest = useRef(0);
  useEffect(() => {
    previewRequest.current += 1;
    setPreview(null);
    setPreviewing(false);
  }, [current, operations, output.params]);

  const runPreview = async () => {
    if (!current) return;
    const request = ++previewRequest.current;
    setPreviewing(true);
    try {
      const result = await api.gif_editor.preview(current, operations, output.params);
      if (request === previewRequest.current) setPreview(result);
    } catch (err) {
      if (request === previewRequest.current) notify.error(t("gif_editor.errors.preview"), { body: errorMessage(t, err) });
    } finally {
      if (request === previewRequest.current) setPreviewing(false);
    }
  };

  const canStart = !!info && !job.running && draftCrop === null && !!outputDir;
  const start = () => {
    output.remember();
    const perFile = Object.fromEntries(files.map((f) => [f, toOperations(editsByFile[f] ?? NO_EDITS)]));
    job
      .start(() => api.gif_editor.start({ files, outputDir, operations: perFile, output: output.params }))
      .catch((err) => notify.error(t("gif_editor.errors.render"), { body: errorMessage(t, err) }));
  };

  const applyCrop = () => {
    if (!info || !draftCrop) return;
    const full = draftCrop.w >= info.width && draftCrop.h >= info.height;
    setEdits({ crop: full ? null : draftCrop });
    setDraftCrop(null);
  };

  useCropKeys(draftCrop !== null, applyCrop, () => setDraftCrop(null));
  useToolShortcuts({ run: canStart && start, open: browse });

  if (!files.length) {
    return (
      <Workbench
        toolId="gif_editor"
        empty={
          <DropZone
            fill
            icon={Gif24Regular}
            title={t("gif_editor.dropTitle")}
            hint={t("gif_editor.dropHint", { formats: formatList(ANIMATION_EXTENSIONS) })}
            accept={ANIMATION_EXTENSIONS}
            onFiles={addFiles}
            onBrowse={browse}
          />
        }
      />
    );
  }

  const fullCrop: CropRect | null = info && { x: 0, y: 0, w: info.width, h: info.height };
  const area = edits.crop ?? fullCrop;
  const cropping = draftCrop !== null;
  const quarterTurn = edits.rotate % 180 !== 0;
  const outWidth = area ? Math.max(1, Math.floor(((quarterTurn ? area.h : area.w) * edits.scale) / 100)) : 0;
  const outHeight = area ? Math.max(1, Math.floor(((quarterTurn ? area.w : area.h) * edits.scale) / 100)) : 0;
  const trim = edits.trim ?? { start: 0, end: info?.duration ?? 0 };
  const showPreview = !cropping && preview;
  const edited = new Set(files.filter((f) => isEdited(editsByFile[f])));

  const changeTrim = (start: number, end: number) => {
    if (!info) return;
    setEdits({ trim: start <= 0 && end >= info.duration ? null : { start, end } });
  };

  const infoLine =
    info &&
    [
      outWidth === info.width && outHeight === info.height
        ? `${info.width}×${info.height}`
        : `${info.width}×${info.height} → ${outWidth}×${outHeight}`,
      t("gif_editor.frameCount", { count: info.frames }),
      formatDuration(info.duration),
      preview ? `${formatBytes(info.size)} → ${formatBytes(preview.size)}` : formatBytes(info.size),
    ].join(" · ");

  const barResult: ActionBarResult | null = single
    ? {
        title: t("gif_editor.done"),
        detail: `${single.width}×${single.height} · ${formatBytes(single.originalSize)} → ${formatBytes(single.size)}`,
        path: single.dest,
        sourceToolId: "gif_editor",
      }
    : batchResult && {
        title: t("gif_editor.summary", {
          processed: batchResult.processed,
          total: batchResult.total,
          percent: batchResult.savedPercent,
        }),
        detail: batchResult.failed > 0 ? t("common.errorsCount", { count: batchResult.failed }) : undefined,
        path: batchResult.outputDir,
        folder: true,
        files: batchResult.files,
        sourceToolId: "gif_editor",
      };

  const turns = [
    { label: t("gif_editor.rotateLeft"), icon: <ArrowRotateCounterclockwise20Regular />, on: false, patch: { rotate: (edits.rotate + 270) % 360 } },
    { label: t("gif_editor.rotateRight"), icon: <ArrowRotateClockwise20Regular />, on: false, patch: { rotate: (edits.rotate + 90) % 360 } },
    { label: t("gif_editor.flipH"), icon: <FlipHorizontal20Regular />, on: edits.flipH, patch: { flipH: !edits.flipH } },
    { label: t("gif_editor.flipV"), icon: <FlipVertical20Regular />, on: edits.flipV, patch: { flipV: !edits.flipV } },
  ];

  const settings = (
    <>
      <SettingsGroup
        title={t("gif_editor.edit")}
        actions={
          isEdited(edits) && (
            <UiButton size="sm" variant="subtle" onClick={() => setEdits(NO_EDITS)}>
              {t("gif_editor.reset")}
            </UiButton>
          )
        }
      >
        <UiSlider
          label={t("gif_editor.scale")}
          value={edits.scale}
          min={10}
          max={100}
          step={5}
          format={(v) => `${v}%`}
          onChange={(scale) => setEdits({ scale })}
        />
        <UiSlider
          label={t("gif.speed")}
          value={edits.speed}
          min={0.25}
          max={4}
          step={0.25}
          format={(v) => `${v}×`}
          onChange={(speed) => setEdits({ speed })}
        />
        <SettingsRow label={t("gif_editor.orientation")}>
          <div className="ui-set-tools">
            {turns.map(({ label, icon, on, patch }) => (
              <UiButton
                key={label}
                size="sm"
                variant="subtle"
                iconOnly
                className={on ? "is-active" : undefined}
                title={label}
                aria-label={label}
                aria-pressed={on}
                onClick={() => setEdits(patch)}
              >
                {icon}
              </UiButton>
            ))}
          </div>
        </SettingsRow>
        <SettingsSwitch label={t("gif.reverse")} checked={edits.reverse} onChange={(reverse) => setEdits({ reverse })} />
        <SettingsSwitch
          label={t("gif_editor.boomerang")}
          hint={t("gif_editor.boomerangHint")}
          checked={edits.boomerang}
          onChange={(boomerang) => setEdits({ boomerang })}
        />
      </SettingsGroup>
      <GifOutputSettings output={output} onGifsicleInstalled={() => setGifsicle(true)} />
    </>
  );

  return (
    <Workbench toolId="gif_editor" onBrowse={browse} onFiles={addFiles} settings={settings}>
      {batchResult && results.open ? (
        <AfterGallery
          title={t("transfer.processedTitle")}
          items={batchResult.results.map((r) => ({
            file: r.dest,
            originalSize: r.originalSize,
            size: r.size,
            savedPercent: r.savedPercent,
          }))}
          onClose={results.close}
        />
      ) : (
        <>
          <SingleFileHead path={current ?? ""} toolId="gif_editor" info={infoLine} onRemove={() => removeAt(selected)}>
            <UiButton size="sm" variant="subtle" disabled={!area || cropping} onClick={() => setDraftCrop(area)}>
              <Crop16Regular />
              {t("gif_editor.crop")}
            </UiButton>
          </SingleFileHead>
          {cropping && (
            <CropBar onReset={() => fullCrop && setDraftCrop(fullCrop)} onCancel={() => setDraftCrop(null)} onApply={applyCrop} />
          )}
          <div className="ui-wb-preview">
            {info && area ? (
              <ImageCanvasStage
                imageSrc={showPreview ? preview.dataUrl : info.dataUrl}
                naturalWidth={showPreview ? preview.width : info.width}
                naturalHeight={showPreview ? preview.height : info.height}
                cropping={cropping}
                crop={draftCrop ?? area}
                cropPreset="free"
                onCropChange={setDraftCrop}
                onApplyCrop={applyCrop}
              />
            ) : (
              <Spinner label={t("common.loading")} />
            )}
          </div>
          {info && info.frames > 1 && (
            <div className="ui-wb-strip">
              <TrimTimeline
                duration={info.duration}
                frameAspect={info.height > 0 ? info.width / info.height : 0}
                loadFrames={loadFrames}
                start={trim.start}
                end={trim.end}
                onChange={changeTrim}
                minLength={info.duration / info.frames}
                snap={0.01}
              />
              <TrimFields
                start={trim.start}
                end={trim.end}
                duration={info.duration}
                onChange={changeTrim}
                minLength={info.duration / info.frames}
                outputSeconds={((trim.end - trim.start) / edits.speed) * (edits.boomerang ? 2 : 1)}
              />
            </div>
          )}
          {files.length > 1 && (
            <FileStrip
              files={files}
              selected={selected}
              onSelect={(index) => form.set({ selected: index })}
              onRemove={removeAt}
              edited={edited}
              actions={
                <UiButton size="sm" variant="subtle" onClick={applyToAll}>
                  {t("gif_editor.applyToAll")}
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
        <UiButton disabled={!info || previewing || job.running || cropping} onClick={runPreview}>
          <Eye16Regular />
          {previewing ? t("common.loading") : t("gif.preview")}
        </UiButton>
        <RunButton disabled={!canStart} onClick={start}>
          {files.length > 1
            ? t("gif_editor.saveAll", { count: files.length })
            : t("gif_editor.save", { format: formatName(output.output.format) })}
        </RunButton>
      </ActionBar>
    </Workbench>
  );
}
