import { useCallback, useEffect, useMemo, useState } from "react";
import { ClosedCaption24Regular, Copy16Regular } from "@fluentui/react-icons";
import { useTranslation } from "react-i18next";
import { ActionBar } from "../../components/ActionBar";
import { confirm } from "../../components/ConfirmDialog";
import { DropZone } from "../../components/DropZone";
import { hasPicture } from "../../components/film/film";
import { FilmView, useFilm } from "../../components/film/FilmView";
import { SoundControls, SoundSource, SoundWave } from "../../components/film/SoundPlayer";
import { ModelInstall } from "../../components/ModelBanner";
import { useNotify } from "../../components/notify";
import { useOutputDir } from "../../components/outputDir";
import { OutputFields } from "../../components/OutputFields";
import { RunButton } from "../../components/RunButton";
import { SettingsGroup, SettingsRow, SettingsSwitch } from "../../components/SettingsPanel";
import { SingleFileHead, Workbench } from "../../components/Workbench";
import { UiButton, UiSegmented, UiSelect } from "../../design/controls";
import { api } from "../../lib/bridge";
import { errorMessage, reportError } from "../../lib/errors";
import { allFilesFilter, AUDIO_EXTENSIONS, dialogFilter, formatList, formatName, VIDEO_EXTENSIONS } from "../../lib/fileTypes";
import { dirName, formatBytes, formatDuration, joinPath } from "../../lib/format";
import type {
  SubtitleLook,
  TranscribeOptions,
  TranscribeResult,
  TranscriptFormat,
  WaveformData,
  WhisperModelInfo,
} from "../../lib/types";
import { useIncomingTransfer } from "../../lib/useIncomingTransfer";
import { useJobRunner } from "../../lib/useJobRunner";
import { useToolShortcuts } from "../../lib/useToolShortcuts";
import { useSettings } from "../../stores/settings";
import { languageOptions } from "./languages";
import { LineList } from "./LineList";
import { spokenLines, withIds, type SubtitleLine } from "./lines";
import { Caption, DEFAULT_LOOK, LookFields } from "./LookFields";
import { useTranscribeForm } from "./store";
import { SubtitleTimeline } from "./SubtitleTimeline";

const MEDIA_EXTENSIONS = [...VIDEO_EXTENSIONS, ...AUDIO_EXTENSIONS];
const FORMATS: TranscriptFormat[] = ["srt", "vtt", "txt"];
const DEFAULTS: TranscribeOptions = { model: "small", language: "", format: "srt", translate: false };
const WAVE_POINTS_PER_SECOND = 12;
const MAX_WAVE_POINTS = 40_000;
const NO_WAVE: WaveformData = { points: [], sampleCount: 0, duration: 0, startSec: 0, maxPeak: 0 };

/** Asks before corrections that are not in the saved file are lost. */
async function discardEdits(t: (key: string) => string): Promise<boolean> {
  if (!useTranscribeForm.getState().edited) return true;
  return confirm({
    title: t("transcribe.discard.title"),
    body: t("transcribe.discard.body"),
    confirmLabel: t("transcribe.discard.confirm"),
    danger: true,
  });
}

export default function TranscribePage() {
  const { t, i18n } = useTranslation();
  const notify = useNotify();
  const stored = useSettings((s) => s.settings?.transcribe);
  const storedLook = useSettings((s) => s.settings?.subtitleLook);
  const updateSettings = useSettings((s) => s.update);

  const form = useTranscribeForm();
  const { media, lines, saved, side } = form;
  const look: SubtitleLook = form.look ?? storedLook ?? DEFAULT_LOOK;
  const options = useMemo<TranscribeOptions>(() => form.options ?? { ...DEFAULTS, ...stored }, [form.options, stored]);
  const outputDir = useOutputDir(form.outputDir);
  const [models, setModels] = useState<WhisperModelInfo[]>([]);

  /** null while the sound is being read. */
  const [wave, setWave] = useState<WaveformData | null>(null);
  const film = useFilm();

  const job = useJobRunner<TranscribeResult>("transcribe", {
    onResult: (result) =>
      form.set({
        lines: withIds(result.lines),
        edited: false,
        saved: { path: result.outPath, format: result.format },
        side: "lines",
        outcome: {
          title: t("transcribe.done"),
          path: result.outPath,
          detail: t("transcribe.doneDetail", {
            language: languages.find((l) => l.value === result.language)?.label ?? result.language,
            elapsed: formatDuration(result.elapsed),
          }),
        },
      }),
    onError: (err) => notify.error(t("transcribe.errors.run"), { body: err }),
  });
  const burn = useJobRunner<{ outPath: string; bytes: number }>("transcribe.burn", {
    onResult: (result) =>
      form.set({ outcome: { title: t("transcribe.burned"), path: result.outPath, detail: formatBytes(result.bytes) } }),
    onError: (err) => notify.error(t("transcribe.errors.burn"), { body: err }),
  });
  const running = job.running || burn.running;

  useEffect(() => film.open(media), [film, media]);

  useEffect(() => {
    setWave(null);
    if (!media) return;
    let current = true;
    const points = Math.min(MAX_WAVE_POINTS, Math.max(1200, Math.round(media.duration * WAVE_POINTS_PER_SECOND)));
    api.video_sync
      .waveform(media.path, points)
      .then((loaded) => current && setWave(loaded))
      .catch((err) => {
        reportError("waveform", err);
        if (current) setWave(NO_WAVE);
      });
    return () => {
      current = false;
    };
  }, [media]);

  const refreshModels = useCallback(() => {
    api.transcribe.models().then(setModels).catch(() => setModels([]));
  }, []);

  useEffect(refreshModels, [refreshModels]);

  const model = models.find((m) => m.id === options.model);
  const canTranslate = model?.translate ?? false;

  const setOption = (patch: Partial<TranscribeOptions>) => form.set({ options: { ...options, ...patch } });

  const clearLines = { lines: null, edited: false, saved: null, outcome: null };

  const load = async (path: string) => {
    if (!(await discardEdits(t))) return;
    try {
      const info = await api.transcribe.probe(path);
      if (!info.hasAudio) throw new Error(t("transcribe.errors.noAudio"));
      job.reset();
      burn.reset();
      form.set({ media: info, ...clearLines });
    } catch (err) {
      notify.error(t("transcribe.errors.load"), { body: errorMessage(t, err) });
    }
  };

  const browse = async () => {
    const [path] = await api.dialogs.openFiles(
      [dialogFilter(t, "videos"), dialogFilter(t, "audio"), allFilesFilter(t)],
      false,
    );
    if (path) load(path);
  };

  useIncomingTransfer("transcribe", (files) => {
    if (files[0]) load(files[0]);
  });

  const languages = useMemo(() => languageOptions(i18n.language, t("transcribe.autoLanguage")), [i18n.language, t]);
  const modelOptions = useMemo(() => models.map((m) => ({ value: m.id, label: t(`transcribe.models.${m.id}`) })), [models, t]);

  const canStart = !!media && !lines && !!model?.ready && !running && !!outputDir;
  const outPathOf = (name: string) => joinPath(outputDir, `${name.replace(/\.[^.]+$/, "")}.${options.format}`);
  const start = () => {
    if (!media || !model?.ready) return;
    updateSettings({ transcribe: options }).catch(() => undefined);
    job
      .start(() => api.transcribe.start({ ...options, translate: options.translate && canTranslate, path: media.path, outPath: outPathOf(media.fileName) }))
      .catch((err) => notify.error(t("transcribe.errors.run"), { body: errorMessage(t, err) }));
  };

  const editLines = useCallback((update: (lines: SubtitleLine[]) => SubtitleLine[]) => {
    const state = useTranscribeForm.getState();
    if (state.lines) state.set({ lines: update(state.lines), edited: true });
  }, []);
  const patchLine = useCallback(
    (id: number, patch: Partial<SubtitleLine>) => editLines((all) => all.map((line) => (line.id === id ? { ...line, ...patch } : line))),
    [editLines],
  );
  const setText = useCallback((id: number, text: string) => patchLine(id, { text }), [patchLine]);
  const removeLine = useCallback((id: number) => editLines((all) => all.filter((line) => line.id !== id)), [editLines]);

  const spoken = useMemo(() => (lines ? spokenLines(lines) : []), [lines]);
  const canSave = spoken.length > 0 && !!outputDir && !running;

  const save = async () => {
    if (!media) return;
    const target = outPathOf(media.fileName);
    const overwrite = !!saved && saved.format === options.format && dirName(saved.path) === outputDir;
    try {
      const path = await api.transcribe.save({
        lines: spoken,
        format: options.format,
        outPath: overwrite ? saved.path : target,
        overwrite,
      });
      form.set({ edited: false, saved: { path, format: options.format }, outcome: { title: t("transcribe.saved"), path } });
    } catch (err) {
      notify.error(t("transcribe.errors.save"), { body: errorMessage(t, err) });
    }
  };

  const burnIn = () => {
    if (!media) return;
    updateSettings({ subtitleLook: look }).catch(() => undefined);
    burn
      .start(() => api.transcribe.burn({ path: media.path, outputDir, lines: spoken, look }))
      .catch((err) => notify.error(t("transcribe.errors.burn"), { body: errorMessage(t, err) }));
  };

  const recognizeAgain = async () => {
    if (!(await discardEdits(t))) return;
    job.reset();
    form.set(clearLines);
  };

  useToolShortcuts({ run: lines ? canSave && save : canStart && start, open: browse });

  const copyText = () => {
    navigator.clipboard
      ?.writeText(spoken.map((line) => line.text).join("\n"))
      .then(() => notify.success(t("transcribe.copied")))
      .catch(() => undefined);
  };

  if (!media) {
    return (
      <Workbench
        toolId="transcribe"
        empty={
          <DropZone
            fill
            icon={ClosedCaption24Regular}
            title={t("transcribe.dropTitle")}
            hint={t("transcribe.dropHint", { formats: formatList(MEDIA_EXTENSIONS) })}
            accept={MEDIA_EXTENSIONS}
            onFiles={(files) => files[0] && load(files[0])}
            onBrowse={browse}
          />
        }
      />
    );
  }

  const picture = hasPicture(media);
  const formatSelect = (
    <UiSelect
      options={FORMATS.map((f) => ({ value: f, label: formatName(f) }))}
      value={options.format}
      ariaLabel={t("common.format")}
      onChange={(format) => setOption({ format })}
    />
  );
  const formatRow = <SettingsRow label={t("common.format")}>{formatSelect}</SettingsRow>;
  const lineList = lines && <LineList film={film} lines={lines} onText={setText} onRemove={removeLine} />;

  const editing = (
    <SettingsGroup>
      <div className="ui-set-tabs">
        <UiSegmented
          value={side}
          onChange={(next) => form.set({ side: next })}
          ariaLabel={t("transcribe.output")}
          options={[
            { value: "lines", label: t("transcribe.text") },
            { value: "look", label: t("transcribe.look.title") },
          ]}
        />
      </div>
      {side === "look" ? (
        <LookFields look={look} media={media} onChange={(next) => form.set({ look: next })} />
      ) : (
        <>
          {formatRow}
          {lineList}
        </>
      )}
    </SettingsGroup>
  );

  const recognition = (
    <>
      <SettingsGroup title={t("transcribe.speech")}>
        <SettingsRow label={t("transcribe.model")} stacked>
          <UiSelect
            options={modelOptions}
            value={options.model}
            ariaLabel={t("transcribe.model")}
            onChange={(m) => setOption({ model: m })}
          />
        </SettingsRow>
        {model && !model.ready && (
          <ModelInstall
            key={model.id}
            depId={model.depId}
            installLabel={t("transcribe.modelPromo.installBtn", { size: formatBytes(model.size) })}
            readyMessage={t("transcribe.modelPromo.ready")}
            onInstalled={refreshModels}
          />
        )}
        <SettingsRow label={t("transcribe.language")} stacked>
          <UiSelect
            searchable
            options={languages}
            value={options.language}
            ariaLabel={t("transcribe.language")}
            onChange={(language) => setOption({ language })}
          />
        </SettingsRow>
      </SettingsGroup>
      <SettingsGroup title={t("transcribe.output")}>
        {formatRow}
        <SettingsSwitch
          label={t("transcribe.translate")}
          hint={canTranslate ? undefined : t("transcribe.translateHint")}
          checked={options.translate && canTranslate}
          disabled={!canTranslate}
          onChange={(translate) => setOption({ translate })}
        />
      </SettingsGroup>
    </>
  );

  return (
    <Workbench
      toolId="transcribe"
      onBrowse={browse}
      browseLabel={t("transcribe.changeFile")}
      onFiles={(files) => files[0] && load(files[0])}
      settings={!lines ? recognition : picture && editing}
      logs={burn.job?.logs}
    >
      <SingleFileHead
        path={media.path}
        toolId="transcribe"
        info={`${formatDuration(media.duration)} · ${formatBytes(media.size)}`}
        onRemove={async () => {
          if (!(await discardEdits(t))) return;
          job.reset();
          burn.reset();
          form.set({ media: null, ...clearLines });
        }}
      >
        {lines && (
          <>
            <UiButton size="sm" variant="subtle" disabled={running} onClick={recognizeAgain}>
              {t("transcribe.again")}
            </UiButton>
            <UiButton size="sm" variant="subtle" onClick={copyText}>
              <Copy16Regular />
              {t("transcribe.copyText")}
            </UiButton>
          </>
        )}
      </SingleFileHead>
      {!picture && <SoundSource film={film} />}
      {picture ? (
        <div className="ui-wb-preview">
          <FilmView film={film} media={media}>
            {lines && <Caption film={film} lines={lines} look={look} />}
          </FilmView>
        </div>
      ) : lines ? (
        <div className="ui-wb-scroll ui-transcript">{lineList}</div>
      ) : (
        <div className="ui-wb-preview">
          <div className="ui-sound">
            <SoundWave film={film} duration={media.duration} wave={wave} />
            <SoundControls film={film} duration={media.duration} />
          </div>
        </div>
      )}
      {lines && (
        <div className="ui-wb-strip">
          {!picture && <SoundControls film={film} duration={media.duration} />}
          <SubtitleTimeline film={film} duration={media.duration} lines={lines} wave={wave} onRetime={patchLine} />
        </div>
      )}

      <ActionBar
        job={burn.running ? burn.job : job.job}
        fields={<OutputFields dir={form.outputDir} onDirChange={(dir) => form.set({ outputDir: dir })} />}
        result={form.outcome && { ...form.outcome, sourceToolId: "transcribe" }}
        onCancel={burn.running ? burn.cancel : job.cancel}
      >
        {lines ? (
          <>
            {picture ? (
              <UiButton disabled={!canSave} onClick={burnIn}>
                {t("transcribe.burn")}
              </UiButton>
            ) : (
              formatSelect
            )}
            <RunButton disabled={!canSave} onClick={save}>
              {t("transcribe.save")}
            </RunButton>
          </>
        ) : (
          <RunButton disabled={!canStart} onClick={start}>
            {t("transcribe.start")}
          </RunButton>
        )}
      </ActionBar>
    </Workbench>
  );
}
