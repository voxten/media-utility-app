import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { ModelInstall } from "../../components/ModelBanner";
import { useNotify } from "../../components/notify";
import { useSaveOutput } from "../../components/SaveOutput";
import { SettingsGroup, SettingsRow, SettingsSwitch } from "../../components/SettingsPanel";
import { SingleImageTool } from "../../components/SingleImageTool";
import { UiSegmented, UiSelect } from "../../design/controls";
import { api } from "../../lib/bridge";
import { formatList, IMAGE_EXTENSIONS } from "../../lib/fileTypes";
import { fileName } from "../../lib/format";
import type { UpscaleOptions, UpscaleResult } from "../../lib/types";
import { useJobRunner } from "../../lib/useJobRunner";
import { errorMessage } from "../../lib/errors";
import { useUpscaleForm, type AlphaMode, type ModelType } from "./store";

const MODELS: Record<ModelType, { depId: string; size: string }> = {
  general: { depId: "upscale_general", size: "~4.8 MB" },
  anime: { depId: "upscale_anime", size: "~17.9 MB" },
};

export default function UpscalePage() {
  const { t } = useTranslation();
  const notify = useNotify();
  const form = useUpscaleForm();
  const output = useSaveOutput("upscale", api.upscale.save);

  const [modelsReady, setModelsReady] = useState<{ general: boolean; anime: boolean }>({
    general: false,
    anime: false,
  });

  const checkModels = () => {
    api.upscale
      .modelsStatus()
      .then(setModelsReady)
      .catch(() => setModelsReady({ general: false, anime: false }));
  };

  useEffect(() => {
    checkModels();
  }, []);

  const runner = useJobRunner<UpscaleResult>("upscale", {
    onResult: (result) => form.set({ result }),
    onError: (error) => notify.error(t("upscale.toast.error"), { body: error }),
  });

  const getDefaultOutFileName = (sourcePath: string, scale: number) => {
    const base = fileName(sourcePath).replace(/\.[^.]+$/, "");
    const ext = (sourcePath.match(/\.[^.]+$/)?.[0] ?? ".png").toLowerCase();
    return `${base}${t("upscale.suffix")}_${scale}x${ext}`;
  };

  const load = async (path: string, keepSource = false) => {
    try {
      const image = await api.upscale.load(path);
      form.set({ image, result: null, ...(keepSource ? {} : { sourcePath: path }) });
      const currentSrc = keepSource ? form.sourcePath || path : path;
      output.reset(getDefaultOutFileName(currentSrc, form.scale));
    } catch (err) {
      notify.error(t("upscale.toast.loadError"), { body: errorMessage(t, err) });
    }
  };

  // A file put in the store without its preview (opened from the task history).
  useEffect(() => {
    if (form.sourcePath && !form.image) load(form.sourcePath);
  }, [form.sourcePath, form.image]); // eslint-disable-line react-hooks/exhaustive-deps -- load once per file

  const currentModelReady = modelsReady[form.model];

  const run = () => {
    if (!form.image) return;

    const opts: UpscaleOptions = {
      path: form.image.path,
      model: form.model,
      scale: form.scale,
      alphaMode: form.alphaMode,
      antiHalo: form.antiHalo,
    };

    runner.start(() => api.upscale.start(opts)).catch((err) => notify.error(errorMessage(t, err)));
  };

  const modelOptions = (Object.keys(MODELS) as ModelType[]).map((id) => ({ value: id, label: t(`upscale.models.${id}`) }));

  const alphaOptions = [
    { value: "smooth" as AlphaMode, label: t("upscale.options.alphaSmooth") },
    { value: "ai" as AlphaMode, label: t("upscale.options.alphaAi") },
  ];

  const settings = (
    <>
      <SettingsGroup title={t("upscale.options.scale")}>
        <UiSegmented
          options={[
            { value: "2", label: t("upscale.options.scale2x") },
            { value: "4", label: t("upscale.options.scale4x") },
          ]}
          value={String(form.scale)}
          ariaLabel={t("upscale.options.scale")}
          onChange={(v) => {
            const scale = Number(v) as 2 | 4;
            form.set({ scale });
            if (form.sourcePath) output.setName(getDefaultOutFileName(form.sourcePath, scale));
          }}
        />
        <SettingsRow label={t("upscale.options.model")} stacked>
          <UiSelect
            options={modelOptions}
            value={form.model}
            ariaLabel={t("upscale.options.model")}
            onChange={(model) => form.set({ model })}
          />
        </SettingsRow>
        {!currentModelReady && (
          <ModelInstall
            key={form.model}
            depId={MODELS[form.model].depId}
            installLabel={t("upscale.modelPromo.installBtn", { size: MODELS[form.model].size })}
            readyMessage={t("upscale.modelPromo.ready")}
            onInstalled={checkModels}
          />
        )}
      </SettingsGroup>
      {form.image?.hasAlpha && (
        <SettingsGroup title={t("upscale.options.alphaMode")}>
          <SettingsRow label={t("upscale.options.alphaMethod")}>
            <UiSelect
              options={alphaOptions}
              value={form.alphaMode}
              ariaLabel={t("upscale.options.alphaMethod")}
              onChange={(alphaMode) => form.set({ alphaMode })}
            />
          </SettingsRow>
          <SettingsSwitch
            label={t("upscale.options.antiHalo")}
            hint={t("upscale.options.antiHaloHint")}
            checked={form.antiHalo}
            onChange={(antiHalo) => form.set({ antiHalo })}
          />
        </SettingsGroup>
      )}
    </>
  );

  return (
    <SingleImageTool
      toolId="upscale"
      image={form.image}
      sourcePath={form.sourcePath}
      result={form.result}
      onLoad={load}
      onClose={() => form.set({ image: null, sourcePath: "", result: null })}
      dropTitle={t("upscale.dropTitle")}
      dropHint={t("upscale.dropHint", { formats: formatList(IMAGE_EXTENSIONS) })}
      caption={form.image && `${form.image.width}×${form.image.height} → ${form.image.width * form.scale}×${form.image.height * form.scale}`}
      settings={settings}
      output={output}
      saveExtensions={[".png", ".jpg", ".webp"]}
      job={runner.job}
      onCancel={runner.cancel}
      runLabel={t("upscale.runBtn")}
      onRun={currentModelReady && !runner.running && run}
      onContinue={() => form.result && load(form.result.resultPath, true)}
    />
  );
}
