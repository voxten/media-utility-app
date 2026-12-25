import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ModelInstall } from "../../components/ModelBanner";
import { UiSelect } from "../../design/controls";
import { api } from "../../lib/bridge";
import { formatBytes } from "../../lib/format";
import type { DownloadSubtitles, SubtitleMode, WhisperModelInfo } from "../../lib/types";
import { useSettings } from "../../stores/settings";

const DEFAULT_MODEL = "small";

export function useDownloadSubtitles() {
  const { i18n } = useTranslation();
  const mode = useSettings((s) => s.settings?.downloadSubtitles) ?? "off";
  const transcribe = useSettings((s) => s.settings?.transcribe);
  const updateSettings = useSettings((s) => s.update);
  const [models, setModels] = useState<WhisperModelInfo[]>([]);

  const refreshModels = useCallback(() => {
    api.transcribe.models().then(setModels).catch(() => setModels([]));
  }, []);

  useEffect(() => {
    if (mode === "auto") refreshModels();
  }, [mode, refreshModels]);

  const modelId = transcribe?.model ?? DEFAULT_MODEL;
  const language = transcribe?.language ?? "";

  const params = useMemo<DownloadSubtitles | undefined>(() => {
    if (mode === "off") return undefined;
    const preferred = language || i18n.language.split("-")[0];
    return { mode, languages: Array.from(new Set([preferred, "en"])), model: modelId, language };
  }, [mode, language, i18n.language, modelId]);

  return {
    mode,
    setMode: (next: SubtitleMode) => updateSettings({ downloadSubtitles: next }).catch(() => undefined),
    params,
    model: models.find((m) => m.id === modelId),
    refreshModels,
  };
}

export function SubtitlesField({ subtitles }: { subtitles: ReturnType<typeof useDownloadSubtitles> }) {
  const { t } = useTranslation();
  const { mode, setMode, model, refreshModels } = subtitles;

  return (
    <div className="ui-inspector-group">
      <div className="ui-inspector-row">
        <span className="ui-inspector-label">{t("download.subtitles.label")}</span>
        <div className="ui-inspector-control">
          <UiSelect<SubtitleMode>
            ariaLabel={t("download.subtitles.label")}
            value={mode}
            onChange={setMode}
            options={[
              { value: "off", label: t("download.subtitles.off") },
              { value: "site", label: t("download.subtitles.site") },
              { value: "auto", label: t("download.subtitles.autoShort") },
            ]}
          />
        </div>
      </div>
      {mode === "auto" && model && !model.ready && (
        <div className="ui-inspector-sub">
          <ModelInstall
            key={model.id}
            depId={model.depId}
            label={t("download.subtitles.modelHint", { model: model.id.charAt(0).toUpperCase() + model.id.slice(1) })}
            installLabel={t("transcribe.modelPromo.installBtn", { size: formatBytes(model.size) })}
            readyMessage={t("transcribe.modelPromo.ready")}
            onInstalled={refreshModels}
          />
        </div>
      )}
    </div>
  );
}
