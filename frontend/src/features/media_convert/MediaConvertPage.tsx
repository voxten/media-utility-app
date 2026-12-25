import { useEffect, useMemo, useState } from "react";
import { Spinner } from "@fluentui/react-components";
import { MusicNote2Regular, Video24Regular } from "@fluentui/react-icons";
import { useTranslation } from "react-i18next";
import { ActionBar } from "../../components/ActionBar";
import { DropZone } from "../../components/DropZone";
import { FileList } from "../../components/FileList";
import { useNotify } from "../../components/notify";
import { useOutputDir } from "../../components/outputDir";
import { OutputFields } from "../../components/OutputFields";
import { RunButton } from "../../components/RunButton";
import { SettingsGroup, SettingsNumber, SettingsRow, SettingsSwitch } from "../../components/SettingsPanel";
import { TrimFields } from "../../components/timeline/TrimFields";
import { TrimTimeline } from "../../components/timeline/TrimTimeline";
import { SingleFileHead, Workbench } from "../../components/Workbench";
import { UiButton, UiPillGroup, UiSegmented, UiSelect } from "../../design/controls";
import { api } from "../../lib/bridge";
import { matchesExtensions } from "../../lib/drop";
import { errorMessage } from "../../lib/errors";
import { addUnique } from "../../lib/fileList";
import { AUDIO_EXTENSIONS, dialogFilter, formatList, VIDEO_EXTENSIONS } from "../../lib/fileTypes";
import { formatBytes, formatDuration } from "../../lib/format";
import type { MediaConvertResult, VideoCodec, VideoEncoders, VideoInfo } from "../../lib/types";
import { useAcceptFiles } from "../../lib/useAcceptFiles";
import { useIncomingTransfer } from "../../lib/useIncomingTransfer";
import { useJobRunner } from "../../lib/useJobRunner";
import { useToolShortcuts } from "../../lib/useToolShortcuts";
import { useSettings } from "../../stores/settings";
import { useFrameLoader } from "../gif/useFrameLoader";
import { useStillFrame } from "../gif/useStillFrame";
import {
  AUDIO_FORMATS,
  BITRATES,
  HEIGHTS,
  LOSSLESS,
  QUALITIES,
  useMediaConvertForm,
  VIDEO_FORMATS,
  type OutputFormat,
  type SizeMode,
  type VideoFormat,
} from "./store";

const MEDIA_EXTENSIONS = [...VIDEO_EXTENSIONS, ...AUDIO_EXTENSIONS];
const ENCODE_CODECS: Record<VideoFormat, readonly VideoCodec[]> = {
  mp4: ["h264", "hevc", "av1"],
  mkv: ["h264", "hevc", "av1"],
  mov: ["h264", "hevc"],
  webm: ["vp9", "av1"],
};
const CODEC_LABELS: Record<VideoCodec, string> = { h264: "H.264", hevc: "H.265", av1: "AV1", vp9: "VP9" };
const DEVICE_LABELS = { nvenc: "NVENC", qsv: "Quick Sync", amf: "AMF" } as const;
const TARGET_MB_PRESETS = [10, 25, 50, 100];

const isAudioFile = (path: string) => matchesExtensions(path, AUDIO_EXTENSIONS);
const isVideoFormat = (format: OutputFormat): format is VideoFormat => (VIDEO_FORMATS as readonly string[]).includes(format);

export default function MediaConvertPage() {
  const { t } = useTranslation();
  const notify = useNotify();
  const form = useMediaConvertForm();
  const outputDir = useOutputDir(form.outputDir);
  const single = form.files.length === 1 ? form.files[0] : null;
  const [info, setInfo] = useState<VideoInfo | null>(null);
  const [encoders, setEncoders] = useState<VideoEncoders | null>(null);
  const [copyFormats, setCopyFormats] = useState<string[]>([]);
  const hardware = useSettings((s) => s.settings?.videoHardwareEncoding ?? true);
  const video = isVideoFormat(form.format);
  const copy = video && form.sizeMode === "copy";
  const hwDevice = hardware ? encoders?.devices[0] : undefined;
  const av1Ready = hardware && !!encoders?.devices.some((device) => device.codecs.includes("av1"));
  const codecs = isVideoFormat(form.format) ? ENCODE_CODECS[form.format].filter((codec) => codec !== "av1" || av1Ready) : [];
  const codec = codecs.includes(form.codec) ? form.codec : (codecs[0] ?? "h264");

  const runner = useJobRunner<MediaConvertResult>("media_convert", {
    onError: (error) => notify.error(t("media_convert.toast.error"), { body: error }),
  });

  useEffect(() => {
    setInfo(null);
    if (!single) return;
    let current = true;
    api.media_convert
      .probe(single)
      .then((probed) => current && setInfo(probed))
      .catch((err) => current && notify.error(t("media_convert.toast.error"), { body: errorMessage(t, err) }));
    return () => {
      current = false;
    };
  }, [single, notify, t]);

  useEffect(() => {
    api.media_convert.encoders().then(setEncoders).catch(() => setEncoders(null));
  }, []);

  useEffect(() => {
    let current = true;
    const apply = (formats: string[]) => {
      if (!current) return;
      setCopyFormats(formats);
      const state = useMediaConvertForm.getState();
      if (state.sizeMode !== "copy") return;
      if (!formats.length) state.set({ sizeMode: "quality" });
      else if (!formats.includes(state.format)) state.set({ format: formats[0] as OutputFormat });
    };
    if (!form.files.length) apply([]);
    else api.media_convert.copyFormats(form.files).then(apply).catch(() => apply([]));
    return () => {
      current = false;
    };
  }, [form.files]);

  const selectSizeMode = (sizeMode: SizeMode) => {
    if (sizeMode === "copy" && !copyFormats.includes(form.format)) form.set({ sizeMode, format: copyFormats[0] as OutputFormat });
    else form.set({ sizeMode });
  };

  const loadFrames = useFrameLoader(api.media_convert.frames, info?.hasVideo ? single : null);

  const acceptFiles = useAcceptFiles(MEDIA_EXTENSIONS);
  const addFiles = (paths: string[]) => {
    const accepted = acceptFiles(paths);
    if (accepted.length) form.set({ files: addUnique(useMediaConvertForm.getState().files, accepted), range: null });
  };
  const browse = async () =>
    addFiles(await api.dialogs.openFiles([dialogFilter(t, "videos", MEDIA_EXTENSIONS)]));

  useIncomingTransfer("media_convert", addFiles);

  const canStart = form.files.length > 0 && !!outputDir && !runner.running;

  const start = () =>
    runner
      .start(() =>
        api.media_convert.start({
          paths: form.files,
          outputDir,
          format: form.format,
          codec,
          copy,
          quality: form.quality,
          targetMb: video && form.sizeMode === "size" ? form.targetMb : 0,
          height: Number(form.height),
          mute: form.mute,
          audioKbps: Number(form.audioKbps),
          normalize: form.normalize && !copy,
          start: single && form.range && !copy ? form.range.start : 0,
          end: single && form.range && !copy ? form.range.end : 0,
        }),
      )
      .catch((err) => notify.error(t("media_convert.toast.error"), { body: errorMessage(t, err) }));

  useToolShortcuts({ run: canStart && start, open: browse });

  const formatOptions = useMemo(
    () => [
      ...VIDEO_FORMATS.filter((f) => !copy || copyFormats.includes(f)),
      ...(copy ? [] : AUDIO_FORMATS),
    ].map((f) => ({ value: f as OutputFormat, label: f.toUpperCase() })),
    [copy, copyFormats],
  );

  const sizeModes: Array<{ value: SizeMode; label: string }> = [
    { value: "quality", label: t("media_convert.byQuality") },
    { value: "size", label: t("media_convert.bySize") },
  ];
  if (copyFormats.length > 0) sizeModes.push({ value: "copy", label: t("media_convert.copyOnly") });

  const duration = info?.duration ?? 0;
  const range = form.range ?? { start: 0, end: duration };
  const still = useStillFrame(api.media_convert.frames, info?.hasVideo ? info.path : null, info?.height ?? 0, range.start);
  const setRange = (start: number, end: number) => form.set({ range: { start, end } });
  const result = runner.result;

  const infoLine =
    info &&
    [
      info.hasVideo && info.width > 0 && `${info.width}×${info.height}`,
      info.hasVideo && info.fps > 0 && `${Math.round(info.fps)} fps`,
      info.videoCodec?.toUpperCase(),
      duration > 0 && formatDuration(duration),
      formatBytes(info.size),
    ]
      .filter(Boolean)
      .join(" · ");

  const settings = (
    <>
      <SettingsGroup title={t("media_convert.output")}>
        <SettingsRow label={t("media_convert.format")}>
          <UiSelect<OutputFormat>
            searchable
            options={formatOptions}
            value={form.format}
            ariaLabel={t("media_convert.format")}
            onChange={(format) => form.set({ format })}
          />
        </SettingsRow>
        {video && !copy && (
          <>
            <SettingsRow label={t("media_convert.codec")}>
              {hwDevice && <span className="ui-muted">{DEVICE_LABELS[hwDevice.id]}</span>}
              <UiSelect<VideoCodec>
                options={codecs.map((c) => ({ value: c, label: CODEC_LABELS[c] }))}
                value={codec}
                ariaLabel={t("media_convert.codec")}
                onChange={(value) => form.set({ codec: value })}
              />
            </SettingsRow>
            <SettingsRow label={t("media_convert.resolution")}>
              <UiSelect
                options={HEIGHTS.map((h) => ({ value: h, label: h === "0" ? t("media_convert.keepResolution") : `${h}p` }))}
                value={form.height}
                ariaLabel={t("media_convert.resolution")}
                onChange={(height) => form.set({ height })}
              />
            </SettingsRow>
          </>
        )}
        {!video && !LOSSLESS.has(form.format) && (
          <SettingsRow label={t("media_convert.bitrate")}>
            <UiSelect
              options={BITRATES.map((b) => ({ value: b, label: `${b} kb/s` }))}
              value={form.audioKbps}
              ariaLabel={t("media_convert.bitrate")}
              onChange={(audioKbps) => form.set({ audioKbps })}
            />
          </SettingsRow>
        )}
      </SettingsGroup>

      {video && (
        <SettingsGroup title={t("media_convert.compression")}>
          <UiSegmented<SizeMode>
            value={form.sizeMode}
            onChange={selectSizeMode}
            options={sizeModes}
            ariaLabel={t("media_convert.compression")}
          />
          {copy && <p className="ui-set-note">{t("media_convert.copyHint")}</p>}
          {form.sizeMode === "quality" && (
            <SettingsRow label={t("media_convert.qualityLabel")}>
              <UiSelect
                options={QUALITIES.map((q) => ({ value: q, label: t(`media_convert.quality.${q}`) }))}
                value={form.quality}
                ariaLabel={t("media_convert.qualityLabel")}
                onChange={(quality) => form.set({ quality })}
              />
            </SettingsRow>
          )}
          {form.sizeMode === "size" && (
            <>
              <SettingsNumber
                label={form.files.length > 1 ? t("media_convert.targetSizeEach") : t("media_convert.targetSize")}
                unit="MB"
                min={1}
                step={1}
                value={form.targetMb}
                onChange={(value) => form.set({ targetMb: Math.max(1, Number(value) || 1) })}
              />
              <UiPillGroup
                size="sm"
                value={String(form.targetMb)}
                onChange={(v) => form.set({ targetMb: Number(v) })}
                options={TARGET_MB_PRESETS.map((mb) => ({ value: String(mb), label: `${mb} MB` }))}
              />
            </>
          )}
        </SettingsGroup>
      )}

      {(video || !copy) && (
        <SettingsGroup title={t("media_convert.audio")}>
          {video && (
            <SettingsSwitch label={t("media_convert.mute")} checked={form.mute} onChange={(mute) => form.set({ mute })} />
          )}
          {!copy && (
            <SettingsSwitch
              label={t("media_convert.normalize")}
              checked={form.normalize && !(video && form.mute)}
              disabled={video && form.mute}
              onChange={(normalize) => form.set({ normalize })}
            />
          )}
        </SettingsGroup>
      )}
    </>
  );

  return (
    <Workbench
      toolId="media_convert"
      empty={
        !form.files.length && (
          <DropZone
            fill
            icon={Video24Regular}
            title={t("media_convert.dropTitle")}
            hint={formatList(MEDIA_EXTENSIONS)}
            onFiles={addFiles}
            onBrowse={browse}
          />
        )
      }
      onBrowse={browse}
      onFiles={addFiles}
      settings={settings}
      logs={runner.job?.logs}
    >
      {single ? (
        <>
          <SingleFileHead
            path={single}
            toolId="media_convert"
            info={infoLine}
            onRemove={() => form.set({ files: [], range: null })}
          />
          <div className="ui-wb-preview">
            {!info ? (
              <Spinner size="small" />
            ) : info.thumbnail ? (
              <img src={still ?? info.thumbnail} alt="" />
            ) : (
              <span className="ui-icon-tile">{info.hasVideo ? <Video24Regular /> : <MusicNote2Regular />}</span>
            )}
          </div>
          {duration > 0 && !copy && (
            <div className="ui-wb-strip">
              <TrimTimeline
                duration={duration}
                frameAspect={info?.hasVideo && info.height > 0 ? info.width / info.height : 0}
                loadFrames={loadFrames}
                start={range.start}
                end={range.end}
                onChange={setRange}
                snap={0.01}
              />
              <TrimFields start={range.start} end={range.end} duration={duration} onChange={setRange}>
                {form.range && (
                  <UiButton size="sm" variant="subtle" onClick={() => form.set({ range: null })}>
                    {t("media_convert.wholeFile")}
                  </UiButton>
                )}
              </TrimFields>
            </div>
          )}
        </>
      ) : (
        <FileList
          files={form.files}
          toolId="media_convert"
          icon={(file) => (isAudioFile(file) ? <MusicNote2Regular /> : <Video24Regular />)}
          onChange={(files) => form.set({ files, range: null })}
        />
      )}

      <ActionBar
        job={runner.job}
        fields={<OutputFields dir={form.outputDir} onDirChange={(dir) => form.set({ outputDir: dir })} />}
        result={
          !!result?.converted && {
            title: t("media_convert.done", { count: result.converted }),
            path: result.outPath ?? result.outputDir,
            folder: !result.outPath,
            files: result.files,
            sourceToolId: "media_convert",
            detail: `${formatBytes(result.inBytes)} → ${formatBytes(result.outBytes)}`,
          }
        }
        onCancel={runner.cancel}
      >
        <RunButton disabled={!canStart} onClick={start}>
          {t("media_convert.start")}
        </RunButton>
      </ActionBar>
    </Workbench>
  );
}
