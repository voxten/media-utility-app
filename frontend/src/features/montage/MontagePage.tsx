import { useEffect, useState } from "react";
import { VideoClipMultiple24Regular } from "@fluentui/react-icons";
import { useTranslation } from "react-i18next";
import { useStore } from "zustand";
import { ActionBar } from "../../components/ActionBar";
import { DropZone } from "../../components/DropZone";
import type { Film } from "../../components/film/film";
import { FilmView, useFilm } from "../../components/film/FilmView";
import { useNotify } from "../../components/notify";
import { useOutputDir } from "../../components/outputDir";
import { OutputFields } from "../../components/OutputFields";
import { RunButton } from "../../components/RunButton";
import { SettingsGroup, SettingsRow, SettingsSwitch } from "../../components/SettingsPanel";
import { TrimFields } from "../../components/timeline/TrimFields";
import { TrimTimeline } from "../../components/timeline/TrimTimeline";
import { FileHead, Workbench } from "../../components/Workbench";
import { UiSegmented, UiSelect } from "../../design/controls";
import { api } from "../../lib/bridge";
import { errorMessage } from "../../lib/errors";
import { dialogFilter, formatList, formatName, VIDEO_EXTENSIONS } from "../../lib/fileTypes";
import { formatBytes, formatDuration, joinPath } from "../../lib/format";
import type { MontageResult } from "../../lib/types";
import { useAcceptFiles } from "../../lib/useAcceptFiles";
import { useIncomingTransfer } from "../../lib/useIncomingTransfer";
import { useJobRunner } from "../../lib/useJobRunner";
import { useToolShortcuts } from "../../lib/useToolShortcuts";
import { useFrameLoader } from "../gif/useFrameLoader";
import {
  ASPECTS,
  filmLength,
  hasOtherShape,
  MAX_CLIPS,
  MIN_CLIP_SECONDS,
  moveClip,
  nearestAspect,
  RATIOS,
  type Aspect,
  type MontageClip,
} from "./clips";
import { ClipStrip } from "./ClipStrip";
import { MONTAGE_FORMATS, useMontageForm, type MontageFormat } from "./store";

const EXTENSION = /\.(mp4|mkv|webm)$/i;
/** The picture shown while the end is dragged is the last one of the clip, not the first one after it. */
const LAST_FRAME = 0.05;

export default function MontagePage() {
  const { t } = useTranslation();
  const notify = useNotify();
  const form = useMontageForm();
  const { clips } = form;
  const clip = clips.find((c) => c.id === form.selectedId) ?? clips[0];
  const aspect = form.aspect ?? (clips[0] ? nearestAspect(clips[0].media) : "16_9");
  const outputDir = useOutputDir(form.outputDir);
  const [adding, setAdding] = useState(false);
  const film = useFilm();

  const runner = useJobRunner<MontageResult>("montage", {
    onError: (error) => notify.error(t("montage.error"), { body: error }),
  });

  const media = clip?.media ?? null;
  const clipId = clip?.id;
  useEffect(() => {
    const opened = useMontageForm.getState().clips.find((c) => c.id === clipId);
    film.open(media, opened?.start);
  }, [film, media, clipId]);
  useEffect(() => film.setRange(clip ? { start: clip.start, end: clip.end } : null), [film, clip]);

  const change = (patch: Parameters<typeof form.set>[0]) => {
    runner.reset();
    form.set(patch);
  };

  const acceptFiles = useAcceptFiles(VIDEO_EXTENSIONS);
  const addFiles = async (paths: string[]) => {
    const accepted = acceptFiles(paths);
    if (!accepted.length) return;
    runner.reset();
    setAdding(true);
    for (const path of accepted) {
      if (useMontageForm.getState().clips.length >= MAX_CLIPS) {
        notify.warning(t("montage.tooMany", { count: MAX_CLIPS }));
        break;
      }
      try {
        const info = await api.media_convert.probe(path);
        if (!info.hasVideo || info.duration < MIN_CLIP_SECONDS) throw new Error(t("errors.noVideo", { file: info.fileName }));
        form.add(info);
      } catch (err) {
        notify.error(t("montage.loadError"), { body: errorMessage(t, err) });
      }
    }
    setAdding(false);
  };
  const browse = async () => addFiles(await api.dialogs.openFiles([dialogFilter(t, "videos", VIDEO_EXTENSIONS)]));
  useIncomingTransfer("montage", addFiles);

  const trim = (start: number, end: number) => {
    if (!clip) return;
    film.pause();
    film.seek(start !== clip.start ? start : Math.max(start, end - LAST_FRAME));
    change({ clips: clips.map((c) => (c.id === clip.id ? { ...c, start, end } : c)) });
  };

  const remove = (id: number) => {
    const index = clips.findIndex((c) => c.id === id);
    const rest = clips.filter((c) => c.id !== id);
    change({ clips: rest, selectedId: id === clip?.id ? (rest[Math.min(index, rest.length - 1)]?.id ?? null) : clip?.id });
  };

  const defaultName = clips[0] ? `${clips[0].media.fileName.replace(/\.[^.]+$/, "")}_montage` : "";
  const outputName = `${form.outputName.trim().replace(EXTENSION, "") || defaultName}.${form.format}`;
  const canStart = clips.length > 0 && !adding && !!outputDir && !runner.running;
  const start = () => {
    film.pause();
    runner
      .start(() =>
        api.montage.start({
          clips: clips.map((c) => ({ path: c.media.path, start: c.start, end: c.end })),
          outPath: joinPath(outputDir, outputName),
          aspect,
          fill: form.fill,
          fade: form.fade,
          mute: form.mute,
          normalize: form.normalize && !form.mute,
          format: form.format,
        }),
      )
      .catch((err) => notify.error(t("montage.error"), { body: errorMessage(t, err) }));
  };

  useToolShortcuts({ run: canStart && start, open: browse });

  const settings = (
    <>
      <SettingsGroup title={t("montage.picture")}>
        <SettingsRow label={t("montage.aspect")}>
          <UiSelect<Aspect>
            options={ASPECTS.map((a) => ({ value: a, label: t(`montage.aspects.${a}`) }))}
            value={aspect}
            ariaLabel={t("montage.aspect")}
            onChange={(next) => change({ aspect: next })}
          />
        </SettingsRow>
        {hasOtherShape(clips, aspect) && (
          <SettingsRow label={t("montage.otherShape")} stacked>
            <UiSegmented
              value={form.fill ? "fill" : "fit"}
              onChange={(value) => change({ fill: value === "fill" })}
              ariaLabel={t("montage.otherShape")}
              options={[
                { value: "fit", label: t("montage.fit") },
                { value: "fill", label: t("montage.fill") },
              ]}
            />
          </SettingsRow>
        )}
        {clips.length > 1 && (
          <SettingsSwitch label={t("montage.fade")} checked={form.fade} onChange={(fade) => change({ fade })} />
        )}
      </SettingsGroup>
      <SettingsGroup title={t("media_convert.audio")}>
        <SettingsSwitch label={t("media_convert.mute")} checked={form.mute} onChange={(mute) => change({ mute })} />
        <SettingsSwitch
          label={t("media_convert.normalize")}
          checked={form.normalize && !form.mute}
          disabled={form.mute}
          onChange={(normalize) => change({ normalize })}
        />
      </SettingsGroup>
      <SettingsGroup title={t("media_convert.output")}>
        <SettingsRow label={t("common.format")}>
          <UiSelect<MontageFormat>
            options={MONTAGE_FORMATS.map((f) => ({ value: f, label: formatName(f) }))}
            value={form.format}
            ariaLabel={t("common.format")}
            onChange={(format) => change({ format })}
          />
        </SettingsRow>
      </SettingsGroup>
    </>
  );

  const result = runner.result;

  return (
    <Workbench
      toolId="montage"
      empty={
        !clip && (
          <DropZone
            fill
            icon={VideoClipMultiple24Regular}
            title={t("montage.dropTitle")}
            hint={formatList(VIDEO_EXTENSIONS)}
            onFiles={addFiles}
            onBrowse={browse}
          />
        )
      }
      onFiles={addFiles}
      settings={settings}
      logs={runner.job?.logs}
    >
      {clip && (
        <>
          <FileHead
            name={formatDuration(filmLength(clips, form.fade))}
            info={t("montage.clipCount", { count: clips.length })}
            onRemove={() => change({ clips: [], selectedId: null, aspect: null, outputName: "" })}
          />
          <div className="ui-wb-preview">
            <FilmView film={film} media={clip.media} ratio={RATIOS[aspect]} fill={form.fill} />
          </div>
          <div className="ui-wb-strip">
            <ClipTimeline key={clip.id} film={film} clip={clip} onChange={trim} />
            <TrimFields start={clip.start} end={clip.end} duration={clip.media.duration} minLength={MIN_CLIP_SECONDS} onChange={trim} />
          </div>
          <ClipStrip
            clips={clips}
            selectedId={clip.id}
            adding={adding}
            onSelect={(id) => form.set({ selectedId: id })}
            onMove={(from, to) => change({ clips: moveClip(clips, from, to) })}
            onRemove={remove}
            onAdd={browse}
          />
        </>
      )}

      <ActionBar
        job={runner.job}
        fields={
          <OutputFields
            dir={form.outputDir}
            onDirChange={(dir) => form.set({ outputDir: dir })}
            name={form.outputName}
            defaultName={outputName}
            onNameChange={(name) => form.set({ outputName: name })}
          />
        }
        result={
          result && {
            title: t("montage.done"),
            detail: `${formatDuration(result.duration)} · ${formatBytes(result.bytes)}`,
            path: result.outPath,
            sourceToolId: "montage",
          }
        }
        onCancel={runner.cancel}
      >
        <RunButton disabled={!canStart} onClick={start}>
          {t("montage.start")}
        </RunButton>
      </ActionBar>
    </Workbench>
  );
}

/** Apart from the page, so only the timeline is drawn again while the clip plays. */
function ClipTimeline({ film, clip, onChange }: { film: Film; clip: MontageClip; onChange: (start: number, end: number) => void }) {
  const { path, duration, width, height } = clip.media;
  const loadFrames = useFrameLoader(api.media_convert.frames, path);
  const time = useStore(film.store, (s) => Math.round(s.time * 20) / 20);
  return (
    <TrimTimeline
      duration={duration}
      frameAspect={height > 0 ? width / height : 0}
      loadFrames={loadFrames}
      start={clip.start}
      end={clip.end}
      onChange={onChange}
      playheadSec={time}
      onSeek={film.seek}
      minLength={MIN_CLIP_SECONDS}
      snap={0.01}
    />
  );
}
