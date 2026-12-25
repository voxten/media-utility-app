import { useEffect, useState } from "react";
import { makeStyles, mergeClasses, Tooltip } from "@fluentui/react-components";
import { useTranslation } from "react-i18next";
import { ModelInstall } from "../../components/ModelBanner";
import { useNotify } from "../../components/notify";
import { useSaveOutput } from "../../components/SaveOutput";
import { SettingsGroup, SettingsRow, SettingsSwitch } from "../../components/SettingsPanel";
import { SingleImageTool } from "../../components/SingleImageTool";
import { UiSelect } from "../../design/controls";
import { api } from "../../lib/bridge";
import { checkerboard } from "../../lib/checkerboard";
import { formatList, IMAGE_EXTENSIONS } from "../../lib/fileTypes";
import { fileName } from "../../lib/format";
import type { RemBgOptions, RemBgResult } from "../../lib/types";
import { useJobRunner } from "../../lib/useJobRunner";
import { errorMessage } from "../../lib/errors";
import { useRemBgForm, type BgMode, type ModelType } from "./store";

// Literal backdrops for judging the cutout; theme tokens would shift with light/dark mode.
const PREVIEW_COLORS = { black: "#000000", white: "#ffffff", green: "#00b140" } as const;

const BG_MODES: { id: BgMode; labelKey: string }[] = [
  { id: "checker", labelKey: "rembg.options.bgChecker" },
  { id: "black", labelKey: "rembg.options.bgBlack" },
  { id: "white", labelKey: "rembg.options.bgWhite" },
  { id: "green", labelKey: "rembg.options.bgGreen" },
];

const useStyles = makeStyles({
  checker: checkerboard(4),
  black: { backgroundColor: PREVIEW_COLORS.black },
  white: { backgroundColor: PREVIEW_COLORS.white },
  green: { backgroundColor: PREVIEW_COLORS.green },
});

export default function RemBgPage() {
  const styles = useStyles();
  const { t } = useTranslation();
  const notify = useNotify();
  const form = useRemBgForm();
  const [modelAvailable, setModelAvailable] = useState<boolean | null>(null);
  const output = useSaveOutput("rembg", api.rembg.save);

  const checkAvailability = async () => {
    try {
      const ok = await api.rembg.isAvailable();
      setModelAvailable(ok);
    } catch {
      setModelAvailable(false);
    }
  };

  useEffect(() => {
    checkAvailability();
  }, []);

  const runner = useJobRunner<RemBgResult>("rembg", {
    onResult: (result) => form.set({ result }),
    onError: (err) => {
      notify.error(t("common.jobStatus.error"), { body: err });
    },
  });

  const load = async (path: string) => {
    try {
      const preview = await api.rembg.load(path);
      form.set({ image: preview, sourcePath: path, result: null });
      output.reset(`${fileName(path).replace(/\.[^.]+$/, "")}_nobg.png`);
    } catch (err) {
      notify.error(t("common.jobStatus.error"), { body: errorMessage(t, err) });
    }
  };

  // A file put in the store without its preview (opened from the task history).
  useEffect(() => {
    if (form.sourcePath && !form.image) load(form.sourcePath);
  }, [form.sourcePath, form.image]); // eslint-disable-line react-hooks/exhaustive-deps -- load once per file

  const canRun = !!form.image && modelAvailable === true && !runner.running;

  const run = () => {
    if (!canRun) return;
    const opts: RemBgOptions = {
      path: form.sourcePath,
      model: form.model,
      antiHalo: form.antiHalo,
      choke: form.choke,
      feather: form.feather,
      despeckle: form.despeckle,
    };
    runner.start(() => api.rembg.remove(opts)).catch((err) => notify.error(errorMessage(t, err)));
  };

  const modelOptions = [
    { value: "birefnet" as ModelType, label: t("rembg.options.modelBirefnet") },
    { value: "birefnet-lite" as ModelType, label: t("rembg.options.modelBirefnetLite") },
    { value: "isnet" as ModelType, label: t("rembg.options.modelIsnet") },
    { value: "u2net" as ModelType, label: t("rembg.options.modelU2net") },
  ];

  const chokeOptions = [0, 1, 2, 3].map((value) => ({
    value: String(value),
    label: value === 0 ? t("rembg.options.chokeNone") : `${value} px`,
  }));

  const settings = (
    <>
      <SettingsGroup title={t("rembg.options.cutout")}>
        <SettingsRow label={t("rembg.options.model")} stacked>
          <UiSelect
            options={modelOptions}
            value={form.model}
            ariaLabel={t("rembg.options.model")}
            onChange={(model) => form.set({ model })}
          />
        </SettingsRow>
        {modelAvailable === false && (
          <ModelInstall
            depId="rembg"
            installLabel={t("rembg.modelPromo.installBtn")}
            readyMessage={t("rembg.modelPromo.ready")}
            onInstalled={() => setModelAvailable(true)}
          />
        )}
      </SettingsGroup>
      <SettingsGroup title={t("rembg.options.edges")}>
        <SettingsRow label={t("rembg.options.choke")} hint={t("rembg.options.chokeHint")}>
          <UiSelect
            options={chokeOptions}
            value={String(form.choke)}
            ariaLabel={t("rembg.options.choke")}
            onChange={(v) => form.set({ choke: Number(v) })}
          />
        </SettingsRow>
        <SettingsSwitch
          label={t("rembg.options.antiHalo")}
          hint={t("rembg.options.antiHaloHint")}
          checked={form.antiHalo}
          onChange={(antiHalo) => form.set({ antiHalo })}
        />
        <SettingsSwitch
          label={t("rembg.options.despeckle")}
          hint={t("rembg.options.despeckleHint")}
          checked={form.despeckle}
          onChange={(despeckle) => form.set({ despeckle })}
        />
      </SettingsGroup>
      <SettingsGroup>
        <SettingsRow label={t("rembg.options.previewBg")}>
          {BG_MODES.map(({ id, labelKey }) => (
            <Tooltip key={id} content={t(labelKey)} relationship="label">
              <button
                type="button"
                aria-pressed={form.bgMode === id}
                className={mergeClasses("ui-swatch", styles[id])}
                onClick={() => form.set({ bgMode: id })}
              />
            </Tooltip>
          ))}
        </SettingsRow>
      </SettingsGroup>
    </>
  );

  return (
    <SingleImageTool
      toolId="rembg"
      image={form.image}
      sourcePath={form.sourcePath}
      result={form.result}
      onLoad={load}
      onClose={() => form.set({ image: null, sourcePath: "", result: null })}
      dropTitle={t("rembg.dropTitle")}
      dropHint={t("rembg.dropHint", { formats: formatList(IMAGE_EXTENSIONS) })}
      settings={settings}
      stageClassName={form.bgMode === "checker" ? undefined : styles[form.bgMode]}
      afterLabel={t("rembg.preview.after")}
      output={output}
      saveExtensions={[".png", ".webp"]}
      job={runner.job}
      onCancel={runner.cancel}
      runLabel={t("rembg.actions.remove")}
      onRun={canRun && run}
    />
  );
}
