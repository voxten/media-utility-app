import { useEffect, useMemo, useRef, useState } from "react";
import { Crop16Regular, Eye16Regular, FilmstripImage24Regular } from "@fluentui/react-icons";
import { useTranslation } from "react-i18next";
import { ActionBar } from "../../components/ActionBar";
import { DropZone } from "../../components/DropZone";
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
import { UiButton, UiSelect, UiSlider } from "../../design/controls";
import { api } from "../../lib/bridge";
import { errorMessage } from "../../lib/errors";
import { allFilesFilter, dialogFilter, formatList, formatName, VIDEO_EXTENSIONS } from "../../lib/fileTypes";
import { formatBytes, joinPath } from "../../lib/format";
import type { GifFormat, VideoToGifPreview, VideoToGifResult } from "../../lib/types";
import { useIncomingTransfer } from "../../lib/useIncomingTransfer";
import { useJobRunner } from "../../lib/useJobRunner";
import { useToolShortcuts } from "../../lib/useToolShortcuts";
import { GifOutputSettings } from "./GifOutputSettings";
import { useVideoToGifForm } from "./store";
import { useCropKeys } from "./useCropKeys";
import { useFrameLoader } from "./useFrameLoader";
import { useGifOutput } from "./useGifOutput";
import { useStillFrame } from "./useStillFrame";

const FORMATS: GifFormat[] = ["gif", "webp", "apng"];
const WIDTHS = [0, 240, 320, 480, 640, 800];
const DEFAULT_WIDTH = 480;
const DEFAULT_CLIP_SEC = 5;

export default function VideoToGifPage() {
  const { t } = useTranslation();
  const notify = useNotify();

  const form = useVideoToGifForm();
  const { video, range, fps, width, speed, reverse, crop } = form;
  const outputDir = useOutputDir(form.outputDir);
  const setRange = (next: { start: number; end: number }) => form.set({ range: next });
  const [draftCrop, setDraftCrop] = useState<CropRect | null>(null);
  const [preview, setPreview] = useState<VideoToGifPreview | null>(null);
  const [previewing, setPreviewing] = useState(false);

  const output = useGifOutput("video_to_gif", FORMATS, video?.gifsicle ?? false);
  const job = useJobRunner<VideoToGifResult>("video_to_gif", {
    onError: (err) => notify.error(t("video_to_gif.errors.render"), { body: err }),
  });
  const loadFrames = useFrameLoader(api.video_to_gif.frames, video?.path ?? null);
  const still = useStillFrame(api.video_to_gif.frames, video?.path ?? null, video?.height ?? 0, range.start);

  const load = async (path: string) => {
    try {
      const info = await api.video_to_gif.probe(path);
      if (!info.hasVideo) throw new Error(t("video_to_gif.errors.noVideo"));
      job.reset();
      form.set({
        video: info,
        range: { start: 0, end: Math.min(info.duration, DEFAULT_CLIP_SEC) },
        width: info.width > DEFAULT_WIDTH ? DEFAULT_WIDTH : 0,
        crop: null,
      });
      setDraftCrop(null);
    } catch (err) {
      notify.error(t("video_to_gif.errors.load"), { body: errorMessage(t, err) });
    }
  };

  const close = () => {
    job.reset();
    form.set({ video: null, crop: null });
    setDraftCrop(null);
  };

  const browse = async () => {
    const [path] = await api.dialogs.openFiles([dialogFilter(t, "videos"), allFilesFilter(t)], false);
    if (path) load(path);
  };

  useIncomingTransfer("video_to_gif", (files) => {
    if (files[0]) load(files[0]);
  });

  const params = useMemo(
    () =>
      video && {
        path: video.path,
        duration: video.duration,
        start: range.start,
        end: range.end,
        fps,
        width,
        speed,
        reverse,
        crop: crop && { x: crop.x, y: crop.y, width: crop.w, height: crop.h },
        output: output.params,
      },
    [video, range, fps, width, speed, reverse, crop, output.params],
  );

  const previewRequest = useRef(0);
  useEffect(() => {
    previewRequest.current += 1;
    setPreview(null);
    setPreviewing(false);
  }, [params]);

  const runPreview = async () => {
    if (!params) return;
    const request = ++previewRequest.current;
    setPreviewing(true);
    try {
      const result = await api.video_to_gif.preview(params);
      if (request === previewRequest.current) setPreview(result);
    } catch (err) {
      if (request === previewRequest.current) notify.error(t("video_to_gif.errors.preview"), { body: errorMessage(t, err) });
    } finally {
      if (request === previewRequest.current) setPreviewing(false);
    }
  };

  const canCreate = !!params && !job.running && draftCrop === null && !!outputDir;
  const create = () => {
    if (!params || !video) return;
    const outPath = joinPath(outputDir, `${video.fileName.replace(/\.[^.]+$/, "")}${output.extension}`);
    output.remember();
    job
      .start(() => api.video_to_gif.start({ ...params, outPath }))
      .catch((err) => notify.error(t("video_to_gif.errors.render"), { body: errorMessage(t, err) }));
  };

  const applyCrop = () => {
    const full = draftCrop && video && draftCrop.w >= video.width && draftCrop.h >= video.height;
    form.set({ crop: full ? null : draftCrop });
    setDraftCrop(null);
  };

  useCropKeys(draftCrop !== null, applyCrop, () => setDraftCrop(null));
  useToolShortcuts({ run: canCreate && create, open: browse });

  if (!video) {
    return (
      <Workbench
        toolId="video_to_gif"
        empty={
          <DropZone
            fill
            icon={FilmstripImage24Regular}
            title={t("video_to_gif.dropTitle")}
            hint={t("video_to_gif.dropHint", { formats: formatList(VIDEO_EXTENSIONS) })}
            accept={VIDEO_EXTENSIONS}
            onFiles={(files) => files[0] && load(files[0])}
            onBrowse={browse}
          />
        }
      />
    );
  }

  const fullCrop: CropRect = { x: 0, y: 0, w: video.width, h: video.height };
  const area = crop ?? fullCrop;
  const outWidth = width || area.w;
  const outHeight = Math.round((area.h * outWidth) / area.w / 2) * 2;
  const cropping = draftCrop !== null;
  const showPreview = !cropping && preview;
  const clipSeconds = (range.end - range.start) / speed;
  const result = job.result;

  const infoLine = [
    `${outWidth}×${outHeight}`,
    t("video_to_gif.frameCount", { count: Math.max(1, Math.round(clipSeconds * fps)) }),
    preview && t("video_to_gif.estimatedSize", { size: formatBytes(preview.estimatedSize) }),
  ]
    .filter(Boolean)
    .join(" · ");

  const settings = (
    <>
      <SettingsGroup title={t("video_to_gif.frames")}>
        <SettingsRow label={t("video_to_gif.width")}>
          <UiSelect
            options={WIDTHS.map((w) => ({ value: String(w), label: w ? `${w} px` : t("common.formatOriginal") }))}
            value={String(width)}
            ariaLabel={t("video_to_gif.width")}
            onChange={(w) => form.set({ width: Number(w) })}
          />
        </SettingsRow>
        <UiSlider label={t("video_to_gif.fps")} value={fps} min={5} max={30} onChange={(next) => form.set({ fps: next })} />
        <UiSlider
          label={t("gif.speed")}
          value={speed}
          min={0.25}
          max={4}
          step={0.25}
          format={(s) => `${s}×`}
          onChange={(next) => form.set({ speed: next })}
        />
        <SettingsSwitch label={t("gif.reverse")} checked={reverse} onChange={(next) => form.set({ reverse: next })} />
      </SettingsGroup>
      <GifOutputSettings output={output} onGifsicleInstalled={() => form.set({ video: { ...video, gifsicle: true } })} />
    </>
  );

  return (
    <Workbench
      toolId="video_to_gif"
      onBrowse={browse}
      browseLabel={t("video_to_gif.changeVideo")}
      onFiles={(files) => files[0] && load(files[0])}
      settings={settings}
    >
      <SingleFileHead path={video.path} toolId="video_to_gif" info={infoLine} onRemove={close}>
        <UiButton size="sm" variant="subtle" disabled={cropping} onClick={() => setDraftCrop(area)}>
          <Crop16Regular />
          {t("video_to_gif.crop")}
        </UiButton>
      </SingleFileHead>
      {cropping && (
        <CropBar onReset={() => setDraftCrop(fullCrop)} onCancel={() => setDraftCrop(null)} onApply={applyCrop} />
      )}
      <div className="ui-wb-preview">
        <ImageCanvasStage
          imageSrc={showPreview ? preview.dataUrl : (still ?? video.thumbnail)}
          naturalWidth={showPreview ? outWidth : video.width}
          naturalHeight={showPreview ? outHeight : video.height}
          cropping={cropping}
          crop={draftCrop ?? area}
          cropPreset="free"
          onCropChange={setDraftCrop}
          onApplyCrop={applyCrop}
        />
      </div>
      <div className="ui-wb-strip">
        <TrimTimeline
          duration={video.duration}
          frameAspect={video.height > 0 ? video.width / video.height : 0}
          loadFrames={loadFrames}
          start={range.start}
          end={range.end}
          onChange={(start, end) => setRange({ start, end })}
          snap={0.01}
        />
        <TrimFields
          start={range.start}
          end={range.end}
          duration={video.duration}
          onChange={(start, end) => setRange({ start, end })}
          outputSeconds={clipSeconds}
        />
      </div>

      <ActionBar
        job={job.job}
        fields={<OutputFields dir={form.outputDir} onDirChange={(dir) => form.set({ outputDir: dir })} />}
        result={
          result && {
            title: t("video_to_gif.done"),
            detail: `${result.width}×${result.height} · ${t("video_to_gif.frameCount", { count: result.frames })} · ${formatBytes(result.size)}`,
            path: result.outPath,
            sourceToolId: "video_to_gif",
          }
        }
        onCancel={job.cancel}
      >
        <UiButton disabled={previewing || job.running || cropping} onClick={runPreview}>
          <Eye16Regular />
          {previewing ? t("common.loading") : t("gif.preview")}
        </UiButton>
        <RunButton disabled={!canCreate} onClick={create}>
          {t("video_to_gif.create", { format: formatName(output.output.format) })}
        </RunButton>
      </ActionBar>
    </Workbench>
  );
}
