import { useEffect, useRef, useState } from "react";
import { ArrowRedo20Regular, ArrowUndo20Regular, Delete20Regular } from "@fluentui/react-icons";
import { useTranslation } from "react-i18next";
import { create } from "zustand";
import { ModelInstall } from "../../components/ModelBanner";
import { useNotify } from "../../components/notify";
import { useSaveOutput } from "../../components/SaveOutput";
import { SettingsGroup, SettingsRow } from "../../components/SettingsPanel";
import { SingleImageTool } from "../../components/SingleImageTool";
import { UiButton, UiSegmented, UiSelect, UiSlider } from "../../design/controls";
import { api } from "../../lib/bridge";
import { formatList, IMAGE_EXTENSIONS } from "../../lib/fileTypes";
import { fileName } from "../../lib/format";
import { hasCommandModifier, isTypingTarget } from "../../lib/keyboard";
import { useJobRunner } from "../../lib/useJobRunner";
import { MaskCanvas, type MaskCanvasHandle } from "./MaskCanvas";
import { errorMessage } from "../../lib/errors";

type Method = "telea" | "ns" | "lama";

interface LoadedImage {
  path: string;
  width: number;
  height: number;
  dataUrl: string;
}

interface InpaintResult {
  resultPath: string;
  dataUrl: string;
  notice: string | null;
  width?: number;
  height?: number;
}

interface WatermarkState {
  image: LoadedImage | null;
  /** Original file the editing session started from (for default save names). */
  sourcePath: string;
  result: InpaintResult | null;
  /** Painted mask as a PNG data URL, kept while the page is closed or the result is shown. */
  mask: string | null;
  method: Method;
  brush: number;
  tool: "brush" | "eraser";
  set: (patch: Partial<Omit<WatermarkState, "set">>) => void;
}

const useForm = create<WatermarkState>((set) => ({
  image: null,
  sourcePath: "",
  result: null,
  mask: null,
  method: "telea",
  brush: 28,
  tool: "brush",
  set: (patch) => set(patch),
}));

export default function WatermarkPage() {
  const { t } = useTranslation();
  const notify = useNotify();
  const form = useForm();
  const canvasRef = useRef<MaskCanvasHandle>(null);
  const [history, setHistory] = useState({ canUndo: false, canRedo: false, hasMask: false });
  const [lama, setLama] = useState(false);
  const output = useSaveOutput("watermark", api.watermark.save);

  useEffect(() => {
    api.watermark.lamaAvailable().then(setLama).catch(() => setLama(false));
  }, []);

  const runner = useJobRunner<InpaintResult>("watermark", {
    onResult: (result) => form.set({ result }),
    onDone: (result) => {
      if (result.notice) notify.warning(t("watermark.toast.fallback"), { body: t(result.notice), timeout: 10000 });
    },
    onError: (error) => notify.error(t("watermark.toast.error"), { body: error }),
  });

  const getDefaultOutFileName = (sourcePath: string) => {
    const base = fileName(sourcePath).replace(/\.[^.]+$/, "");
    const ext = (sourcePath.match(/\.[^.]+$/)?.[0] ?? ".png").toLowerCase();
    return `${base}${t("watermark.suffix")}${ext}`;
  };

  const load = async (path: string, keepSource = false) => {
    try {
      const image = await api.watermark.load(path);
      form.set({ image, result: null, mask: null, ...(keepSource ? {} : { sourcePath: path }) });
      const currentSrc = keepSource ? form.sourcePath || path : path;
      output.reset(getDefaultOutFileName(currentSrc));
    } catch (err) {
      notify.error(t("watermark.toast.loadError"), { body: errorMessage(t, err) });
    }
  };

  const run = () => {
    if (!form.image || !canvasRef.current || canvasRef.current.isEmpty()) {
      notify.warning(t("watermark.toast.emptyMask"));
      return;
    }
    const mask = canvasRef.current.toDataUrl();
    runner.start(() => api.watermark.remove(form.image!.path, mask, form.method)).catch((err) => notify.error(errorMessage(t, err)));
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!form.image || form.result || isTypingTarget(e.target)) return;
      if (e.ctrlKey && e.key.toLowerCase() === "z") {
        if (e.shiftKey) canvasRef.current?.redo();
        else canvasRef.current?.undo();
      } else if (e.ctrlKey && e.key.toLowerCase() === "y") canvasRef.current?.redo();
      else if (hasCommandModifier(e)) return;
      else if (e.key === "b") form.set({ tool: "brush" });
      else if (e.key === "e") form.set({ tool: "eraser" });
      else if (e.key === "[") form.set({ brush: Math.max(4, form.brush - 4) });
      else if (e.key === "]") form.set({ brush: Math.min(160, form.brush + 4) });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [form]);

  const methods: { value: Method; label: string }[] = [
    { value: "telea", label: t("watermark.methods.telea") },
    { value: "ns", label: t("watermark.methods.ns") },
    { value: "lama", label: t("watermark.methods.lama") },
  ];
  const needsModel = form.method === "lama" && !lama;
  const canRun = history.hasMask && !needsModel && !runner.running;

  const maskActions = [
    { label: `${t("watermark.undo")} (Ctrl+Z)`, icon: <ArrowUndo20Regular />, enabled: history.canUndo, run: () => canvasRef.current?.undo() },
    { label: `${t("watermark.redo")} (Ctrl+Y)`, icon: <ArrowRedo20Regular />, enabled: history.canRedo, run: () => canvasRef.current?.redo() },
    { label: t("watermark.clearMask"), icon: <Delete20Regular />, enabled: history.hasMask, run: () => canvasRef.current?.clear() },
  ];

  const settings = (
    <>
      {!form.result && (
        <SettingsGroup
          title={t("watermark.mask")}
          actions={
            <div className="ui-set-tools">
              {maskActions.map(({ label, icon, enabled, run: act }) => (
                <UiButton
                  key={label}
                  size="sm"
                  variant="subtle"
                  iconOnly
                  title={label}
                  aria-label={label}
                  disabled={!enabled}
                  onClick={act}
                >
                  {icon}
                </UiButton>
              ))}
            </div>
          }
        >
          <UiSegmented<WatermarkState["tool"]>
            options={[
              { value: "brush", label: t("watermark.brush") },
              { value: "eraser", label: t("watermark.eraser") },
            ]}
            value={form.tool}
            ariaLabel={t("watermark.tools")}
            onChange={(tool) => form.set({ tool })}
          />
          <UiSlider
            label={t("watermark.size")}
            value={form.brush}
            min={4}
            max={160}
            format={(v) => `${v} px`}
            onChange={(brush) => form.set({ brush })}
          />
        </SettingsGroup>
      )}
      <SettingsGroup>
        <SettingsRow label={t("watermark.method")} stacked>
          <UiSelect
            options={methods}
            value={form.method}
            ariaLabel={t("watermark.method")}
            onChange={(method) => form.set({ method })}
          />
        </SettingsRow>
        {needsModel && (
          <ModelInstall
            depId="lama"
            installLabel={t("watermark.lamaPromo.installBtn")}
            readyMessage={t("watermark.lamaPromo.ready")}
            onInstalled={() => setLama(true)}
          />
        )}
      </SettingsGroup>
    </>
  );

  return (
    <SingleImageTool
      toolId="watermark"
      image={form.image}
      sourcePath={form.sourcePath}
      result={form.result}
      onLoad={load}
      onClose={() => form.set({ image: null, sourcePath: "", result: null, mask: null })}
      dropTitle={t("watermark.dropTitle")}
      dropHint={t("watermark.dropHint", { formats: formatList(IMAGE_EXTENSIONS) })}
      caption={form.image && !form.result && !history.hasMask ? t("watermark.idle.paint") : undefined}
      settings={settings}
      editor={
        form.image && (
          <MaskCanvas
            ref={canvasRef}
            src={form.image.dataUrl}
            width={form.image.width}
            height={form.image.height}
            brush={form.brush}
            tool={form.tool}
            savedMask={form.mask}
            onSaveMask={(mask) => useForm.getState().set({ mask })}
            onHistoryChange={setHistory}
          />
        )
      }
      output={output}
      saveExtensions={[".png", ".jpg", ".webp"]}
      job={runner.job}
      onCancel={runner.cancel}
      runLabel={t("watermark.remove")}
      onRun={canRun && run}
      back={{ label: t("watermark.backToMask"), onClick: () => form.set({ result: null }) }}
      onContinue={() => form.result && load(form.result.resultPath, true)}
    />
  );
}
