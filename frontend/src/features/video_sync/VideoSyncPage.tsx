import { useCallback, useEffect, useRef, useState } from "react";
import { Spinner } from "@fluentui/react-components";
import { VideoSwitch20Regular } from "@fluentui/react-icons";
import { useTranslation } from "react-i18next";
import { ActionBar } from "../../components/ActionBar";
import { DropZone } from "../../components/DropZone";
import { useNotify } from "../../components/notify";
import { useOutputDir } from "../../components/outputDir";
import { OutputFields } from "../../components/OutputFields";
import { RunButton } from "../../components/RunButton";
import { SettingsGroup, SettingsRow } from "../../components/SettingsPanel";
import { SingleFileHead, Workbench } from "../../components/Workbench";
import { UiButton, UiSelect, UiSlider } from "../../design/controls";
import { PlayIcon } from "../../design/icons";
import { api } from "../../lib/bridge";
import { errorMessage } from "../../lib/errors";
import { allFilesFilter, dialogFilter, formatList, formatName, VIDEO_EXTENSIONS } from "../../lib/fileTypes";
import { fileName, formatDuration, joinPath } from "../../lib/format";
import { useIncomingTransfer } from "../../lib/useIncomingTransfer";
import { useJobRunner } from "../../lib/useJobRunner";
import { useToolShortcuts } from "../../lib/useToolShortcuts";
import { useVideoSyncForm, type ExportMode } from "./store";
import { OFFSET_LIMIT_SEC, WaveformTimeline } from "./WaveformTimeline";

const WAVEFORM_POINTS = 4000;
const PREVIEW_LENGTHS = [10, 15, 30, 60];

interface ExportResult {
  outputPath: string;
  fileName: string;
  bytes: number;
  offsetSec: number;
}

export default function VideoSyncPage() {
  const { t } = useTranslation();
  const notify = useNotify();
  const videoRef = useRef<HTMLVideoElement>(null);
  const framesErrorFor = useRef<string | null>(null);

  const form = useVideoSyncForm();
  const { video, trackWave, externalAudio, externalWave, source, trackIndex, offsetSec, previewStartSec, previewDuration, previewClip, outputDir, outputName, exportMode } =
    form;
  const setOffsetSec = (next: number) => form.set({ offsetSec: next });
  const setPreviewStartSec = (next: number) => form.set({ previewStartSec: next });
  const [previewing, setPreviewing] = useState(false);
  const [playheadSec, setPlayheadSec] = useState<number | null>(null);

  const runner = useJobRunner<ExportResult>("video_sync", {
    onError: (err) => notify.error(t("video_sync.export.error"), { body: err }),
  });

  const external = source === "external" ? externalAudio : null;
  const trackStreamIndex = video?.audioTracks[trackIndex]?.streamIndex;

  // The waveform is kept in the store, so returning to the page does not compute it again.
  useEffect(() => {
    const key = video?.hasAudio ? `${video.path}#${trackStreamIndex ?? ""}` : "";
    const state = useVideoSyncForm.getState();
    if (state.trackWaveKey === key) return;
    state.set({ trackWave: null, trackWaveKey: key });
    if (!video || !key) return;
    api.video_sync
      .waveform(video.path, WAVEFORM_POINTS, 0, undefined, trackStreamIndex)
      .then((wave) => {
        if (useVideoSyncForm.getState().trackWaveKey === key) useVideoSyncForm.getState().set({ trackWave: wave });
      })
      .catch((err) => {
        if (useVideoSyncForm.getState().trackWaveKey === key) useVideoSyncForm.getState().set({ trackWaveKey: "" });
        notify.error(t("video_sync.errors.loadVideo"), { body: errorMessage(t, err) });
      });
  }, [video, trackStreamIndex, notify, t]);

  // A ref, so a stored preview plays by itself only right after it is made, not on every visit.
  const playPreviewRef = useRef(false);
  useEffect(() => {
    if (!previewClip || !playPreviewRef.current) return;
    playPreviewRef.current = false;
    videoRef.current?.play().catch(() => undefined);
  }, [previewClip]);

  const loadVideo = async (path: string) => {
    try {
      const meta = await api.video_sync.probe(path);
      form.set({
        video: meta,
        source: 0,
        trackIndex: 0,
        offsetSec: 0,
        previewStartSec: 0,
        previewClip: null,
        outputName: `${fileName(path).replace(/\.[^.]+$/, "")}_synced.mp4`,
      });
      setPlayheadSec(null);
      runner.reset();
    } catch (err) {
      notify.error(t("video_sync.errors.loadVideo"), { body: errorMessage(t, err) });
    }
  };

  useIncomingTransfer("video_sync", (files) => {
    if (files[0]) loadVideo(files[0]);
  });

  const browseVideo = async () => {
    const [path] = await api.dialogs.openFiles([dialogFilter(t, "videos"), allFilesFilter(t)], false);
    if (path) loadVideo(path);
  };

  const browseAudio = async () => {
    const [path] = await api.dialogs.openFiles([dialogFilter(t, "audio"), allFilesFilter(t)], false);
    if (!path) return;
    try {
      form.set({ externalAudio: await api.video_sync.probe(path), externalWave: null, source: "external" });
      form.set({ externalWave: await api.video_sync.waveform(path, WAVEFORM_POINTS) });
    } catch (err) {
      notify.error(t("video_sync.errors.loadAudio"), { body: errorMessage(t, err) });
    }
  };

  // An external file is a single-stream input, so its audio index is always 0.
  const audioParams = () =>
    external ? { audioPath: external.path, audioTrackIndex: 0 } : { audioPath: undefined, audioTrackIndex: trackIndex };

  const generatePreview = async () => {
    if (!video) return;
    setPreviewing(true);
    try {
      const res = await api.video_sync.preview({
        videoPath: video.path,
        offsetSec,
        startSec: previewStartSec,
        duration: previewDuration,
        ...audioParams(),
      });
      playPreviewRef.current = true;
      form.set({ previewClip: { url: res.previewUrl, startSec: previewStartSec } });
    } catch (err) {
      notify.error(t("video_sync.errors.preview"), { body: errorMessage(t, err) });
    } finally {
      setPreviewing(false);
    }
  };

  const exportDir = useOutputDir(outputDir);
  const outputPath = exportDir && outputName.trim() ? joinPath(exportDir, outputName.trim()) : "";
  const canExport = !!video && !!outputPath && !runner.running;
  const startExport = () => {
    if (!video || !outputPath) return;
    runner
      .start(() => api.video_sync.start({ videoPath: video.path, offsetSec, outputPath, mode: exportMode, ...audioParams() }))
      .catch((err) => notify.error(t("video_sync.export.error"), { body: errorMessage(t, err) }));
  };

  useToolShortcuts({ run: canExport && startExport, open: browseVideo });

  // The timeline refetches frames on every scroll/zoom, so report a failure once per video.
  const loadFrames = useCallback(
    (startSec: number, length: number, count: number, height: number) => {
      const path = video!.path;
      return api.video_sync
        .frames(path, startSec, length, count, height)
        .then((r) => r.frames)
        .catch((err) => {
          if (framesErrorFor.current !== path) {
            framesErrorFor.current = path;
            notify.error(t("video_sync.errors.frames"), { body: errorMessage(t, err) });
          }
          return [];
        });
    },
    [video, notify, t],
  );

  const trackLabel = (index: number) => {
    const track = video?.audioTracks[index];
    if (!track) return "";
    return [track.title || t("video_sync.trackNum", { num: index + 1 }), formatName(track.codec), `${track.channels} ch`].join(" · ");
  };

  const modeLabel: Record<ExportMode, string> = {
    fast_copy: t("video_sync.export.fastCopy"),
    reencode: t("video_sync.export.reencode"),
  };

  if (!video) {
    return (
      <Workbench
        toolId="video_sync"
        empty={
          <DropZone
            fill
            icon={VideoSwitch20Regular}
            title={t("video_sync.dropTitle")}
            hint={t("video_sync.dropHint", { formats: formatList(VIDEO_EXTENSIONS) })}
            accept={VIDEO_EXTENSIONS}
            onFiles={(files) => files[0] && loadVideo(files[0])}
            onBrowse={browseVideo}
          />
        }
      />
    );
  }

  const settings = (
    <>
      <SettingsGroup title={t("video_sync.audioSource")}>
        <SettingsRow label={t("video_sync.audioTrack")} stacked>
          <UiSelect
            options={[
              ...video.audioTracks.map((_, i) => ({ value: String(i), label: trackLabel(i) })),
              ...(externalAudio ? [{ value: "external", label: fileName(externalAudio.path) }] : []),
              { value: "pick", label: t("video_sync.pickAudio") },
            ]}
            value={String(source)}
            ariaLabel={t("video_sync.audioTrack")}
            onChange={(v) => {
              if (v === "pick") browseAudio();
              else if (v === "external") form.set({ source: "external" });
              else form.set({ source: Number(v), trackIndex: Number(v) });
            }}
          />
        </SettingsRow>
        <UiSlider
          label={t("video_sync.offset")}
          value={Math.round(offsetSec * 1000)}
          min={-OFFSET_LIMIT_SEC * 1000}
          max={OFFSET_LIMIT_SEC * 1000}
          format={(ms) => `${ms > 0 ? "+" : ""}${ms} ms`}
          onChange={(ms) => setOffsetSec(ms / 1000)}
        />
      </SettingsGroup>
      <SettingsGroup title={t("video_sync.preview")}>
        <SettingsRow label={t("video_sync.previewLength")}>
          <UiSelect
            options={PREVIEW_LENGTHS.map((len) => ({ value: String(len), label: `${len} s` }))}
            value={String(previewDuration)}
            ariaLabel={t("video_sync.previewLength")}
            onChange={(v) => form.set({ previewDuration: Number(v) })}
          />
        </SettingsRow>
        <div className="ui-set-buttons">
          <UiButton size="sm" disabled={previewing} onClick={generatePreview}>
            {previewing ? <Spinner size="extra-tiny" /> : <PlayIcon size={12} />}
            {t("video_sync.playPreview")}
          </UiButton>
        </div>
      </SettingsGroup>
      <SettingsGroup>
        <SettingsRow label={t("video_sync.export.mode")} stacked>
          <UiSelect<ExportMode>
            options={(["fast_copy", "reencode"] as const).map((m) => ({ value: m, label: modeLabel[m] }))}
            value={exportMode}
            ariaLabel={t("video_sync.export.mode")}
            onChange={(next) => form.set({ exportMode: next })}
          />
        </SettingsRow>
      </SettingsGroup>
    </>
  );

  return (
    <Workbench
      toolId="video_sync"
      onBrowse={browseVideo}
      browseLabel={t("video_sync.changeVideo")}
      onFiles={(files) => files[0] && loadVideo(files[0])}
      settings={settings}
    >
      <SingleFileHead
        path={video.path}
        toolId="video_sync"
        info={formatDuration(video.duration)}
        onRemove={() => {
          runner.reset();
          form.set({ video: null, externalAudio: null, externalWave: null, previewClip: null });
        }}
      />
      <div className="ui-wb-preview">
        <video
          ref={videoRef}
          src={previewClip?.url}
          poster={video.thumbnail || undefined}
          controls={!!previewClip}
          loop
          onTimeUpdate={(e) => previewClip && setPlayheadSec(previewClip.startSec + e.currentTarget.currentTime)}
        />
      </div>
      <div className="ui-wb-strip">
        <WaveformTimeline
          duration={video.duration}
          frameAspect={video.hasVideo && video.height > 0 ? video.width / video.height : 0}
          loadFrames={loadFrames}
          reference={external ? trackWave : null}
          shifted={external ? externalWave : trackWave}
          shiftedDuration={external ? external.duration : video.duration}
          offsetSec={offsetSec}
          onOffsetChange={setOffsetSec}
          playheadSec={playheadSec}
          previewStartSec={previewStartSec}
          previewDuration={previewDuration}
          onPreviewStartChange={setPreviewStartSec}
        />
      </div>

      <ActionBar
        job={runner.job}
        fields={
          <OutputFields
            dir={outputDir}
            onDirChange={(dir) => form.set({ outputDir: dir })}
            name={outputName}
            onNameChange={(name) => form.set({ outputName: name })}
          />
        }
        result={
          runner.result && {
            title: t("video_sync.export.success"),
            path: runner.result.outputPath,
            sourceToolId: "video_sync",
          }
        }
        onCancel={runner.cancel}
      >
        <RunButton disabled={!canExport} onClick={startExport}>
          {t("video_sync.export.action")}
        </RunButton>
      </ActionBar>
    </Workbench>
  );
}
