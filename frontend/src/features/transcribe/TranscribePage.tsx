import { useCallback, useEffect, useMemo, useState } from "react";
import { ClosedCaption24Regular, Copy16Regular } from "@fluentui/react-icons";
import { useTranslation } from "react-i18next";
import { ActionBar } from "../../components/ActionBar";
import { DropZone } from "../../components/DropZone";
import { EmptyState } from "../../components/EmptyState";
import { ModelInstall } from "../../components/ModelBanner";
import { useNotify } from "../../components/notify";
import { useOutputDir } from "../../components/outputDir";
import { OutputFields } from "../../components/OutputFields";
import { RunButton } from "../../components/RunButton";
import { SettingsGroup, SettingsRow, SettingsSwitch } from "../../components/SettingsPanel";
import { SingleFileHead, Workbench } from "../../components/Workbench";
import { UiButton, UiSelect } from "../../design/controls";
import { api } from "../../lib/bridge";
import { errorMessage } from "../../lib/errors";
import { allFilesFilter, AUDIO_EXTENSIONS, dialogFilter, formatList, formatName, VIDEO_EXTENSIONS } from "../../lib/fileTypes";
import { formatBytes, formatDuration, joinPath } from "../../lib/format";
import type { TranscribeOptions, TranscribeResult, TranscriptFormat, WhisperModelInfo } from "../../lib/types";
import { useIncomingTransfer } from "../../lib/useIncomingTransfer";
import { useJobRunner } from "../../lib/useJobRunner";
import { useToolShortcuts } from "../../lib/useToolShortcuts";
import { useSettings } from "../../stores/settings";
import { languageOptions } from "./languages";
import { useTranscribeForm } from "./store";

const MEDIA_EXTENSIONS = [...VIDEO_EXTENSIONS, ...AUDIO_EXTENSIONS];
const FORMATS: TranscriptFormat[] = ["srt", "vtt", "txt"];
const DEFAULTS: TranscribeOptions = { model: "small", language: "", format: "srt", translate: false };

export default function TranscribePage() {
  const { t, i18n } = useTranslation();
  const notify = useNotify();
  const stored = useSettings((s) => s.settings?.transcribe);
  const updateSettings = useSettings((s) => s.update);

  const form = useTranscribeForm();
  const { media } = form;
  const options = useMemo<TranscribeOptions>(() => form.options ?? { ...DEFAULTS, ...stored }, [form.options, stored]);
  const outputDir = useOutputDir(form.outputDir);
  const [models, setModels] = useState<WhisperModelInfo[]>([]);

  const job = useJobRunner<TranscribeResult>("transcribe", {
    onError: (err) => notify.error(t("transcribe.errors.run"), { body: err }),
  });

  const refreshModels = useCallback(() => {
    api.transcribe.models().then(setModels).catch(() => setModels([]));
  }, []);

  useEffect(refreshModels, [refreshModels]);

  const model = models.find((m) => m.id === options.model);
  const canTranslate = model?.translate ?? false;

  const setOption = (patch: Partial<TranscribeOptions>) => form.set({ options: { ...options, ...patch } });

  const load = async (path: string) => {
    try {
      const info = await api.transcribe.probe(path);
      if (!info.hasAudio) throw new Error(t("transcribe.errors.noAudio"));
      job.reset();
      form.set({ media: info });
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

  const canStart = !!media && !!model?.ready && !job.running && !!outputDir;
  const start = () => {
    if (!media || !model?.ready) return;
    const outPath = joinPath(outputDir, `${media.fileName.replace(/\.[^.]+$/, "")}.${options.format}`);
    updateSettings({ transcribe: options }).catch(() => undefined);
    job
      .start(() => api.transcribe.start({ ...options, translate: options.translate && canTranslate, path: media.path, outPath }))
      .catch((err) => notify.error(t("transcribe.errors.run"), { body: errorMessage(t, err) }));
  };

  useToolShortcuts({ run: canStart && start, open: browse });

  const copyText = (result: TranscribeResult) => {
    navigator.clipboard
      ?.writeText(result.segments.map((s) => s.text).join("\n"))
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

  const result = job.result;

  const settings = (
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
        <SettingsRow label={t("common.format")}>
          <UiSelect
            options={FORMATS.map((f) => ({ value: f, label: formatName(f) }))}
            value={options.format}
            ariaLabel={t("common.format")}
            onChange={(format) => setOption({ format })}
          />
        </SettingsRow>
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
      settings={settings}
    >
      <SingleFileHead
        path={media.path}
        toolId="transcribe"
        info={`${formatDuration(media.duration)} · ${formatBytes(media.size)}`}
        onRemove={() => {
          job.reset();
          form.set({ media: null });
        }}
      >
        {!!result?.segments.length && (
          <UiButton size="sm" variant="subtle" onClick={() => copyText(result)}>
            <Copy16Regular />
            {t("transcribe.copyText")}
          </UiButton>
        )}
      </SingleFileHead>
      {result?.segments.length ? (
        <div className="ui-wb-scroll ui-transcript">
          {result.segments.map((segment, index) => (
            <div key={index}>
              <time>{formatDuration(segment.start)}</time>
              <p>{segment.text}</p>
            </div>
          ))}
        </div>
      ) : (
        <div className="ui-wb-preview">
          <EmptyState icon={ClosedCaption24Regular} title={result ? t("transcribe.noSpeech") : t("transcribe.placeholder")} />
        </div>
      )}

      <ActionBar
        job={job.job}
        fields={<OutputFields dir={form.outputDir} onDirChange={(dir) => form.set({ outputDir: dir })} />}
        result={
          result && {
            title: t("transcribe.done"),
            detail: t("transcribe.doneDetail", {
              language: languages.find((l) => l.value === result.language)?.label ?? result.language,
              elapsed: formatDuration(result.elapsed),
            }),
            path: result.outPath,
            sourceToolId: "transcribe",
          }
        }
        onCancel={job.cancel}
      >
        <RunButton disabled={!canStart} onClick={start}>
          {t("transcribe.start")}
        </RunButton>
      </ActionBar>
    </Workbench>
  );
}
