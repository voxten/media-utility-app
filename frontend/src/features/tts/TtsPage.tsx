import { useEffect, useMemo, useState } from "react";
import { Spinner } from "@fluentui/react-components";
import { useTranslation } from "react-i18next";
import { ActionBar } from "../../components/ActionBar";
import { AudioPlayer } from "../../components/AudioPlayer";
import { useNotify } from "../../components/notify";
import { useOutputDir } from "../../components/outputDir";
import { OutputFields } from "../../components/OutputFields";
import { RunButton } from "../../components/RunButton";
import { SettingsGroup, SettingsRow } from "../../components/SettingsPanel";
import { FileHead, Workbench } from "../../components/Workbench";
import { UiButton, UiSegmented, UiSelect, UiSlider } from "../../design/controls";
import { FolderIcon } from "../../design/icons";
import { api } from "../../lib/bridge";
import { matchesExtensions } from "../../lib/drop";
import { errorMessage } from "../../lib/errors";
import { dialogFilter } from "../../lib/fileTypes";
import { joinPath } from "../../lib/format";
import { useJobRunner } from "../../lib/useJobRunner";
import { useToolShortcuts } from "../../lib/useToolShortcuts";
import { FORMATS, useTtsForm, type Engine } from "./store";

const TEXT_EXTENSIONS = [".txt"];

interface Voice {
  id: string;
  name: string;
  locale: string;
  gender: string;
}

const RATE = {
  edge: { min: -50, max: 100, step: 5, default: 0, format: (v: number) => `${v > 0 ? "+" : ""}${v}%` },
  pyttsx3: { min: 80, max: 320, step: 10, default: 200, format: null },
};

const voiceCache: Partial<Record<Engine, Voice[]>> = {};

export default function TtsPage() {
  const { t, i18n } = useTranslation();
  const notify = useNotify();
  const form = useTtsForm();
  const [voices, setVoices] = useState<Voice[] | null>(voiceCache[form.engine] ?? null);
  const [autoPlay, setAutoPlay] = useState(false);

  const runner = useJobRunner<{ outPath: string; bytes: number }>("tts", {
    onResult: async (result) => {
      try {
        form.set({ audioSrc: await api.tts.audioUrl(result.outPath), lastOutput: result.outPath });
      } catch {
        form.set({ audioSrc: null, lastOutput: result.outPath });
      }
    },
    onDone: () => setAutoPlay(true),
    onError: (error) => notify.error(t("tts.toast.error"), { body: error }),
  });

  const lastOutput = form.lastOutput;
  const setForm = form.set;
  useEffect(() => {
    if (!lastOutput) return;
    const verifyFile = () => {
      api.system.pathInfo(lastOutput).then((info) => {
        if (!info.exists) {
          setForm({ audioSrc: null, lastOutput: null });
        }
      }).catch(() => undefined);
    };
    verifyFile();
    window.addEventListener("focus", verifyFile);
    return () => window.removeEventListener("focus", verifyFile);
  }, [lastOutput, setForm]);

  useEffect(() => {
    let cancelled = false;
    const cached = voiceCache[form.engine];
    if (cached) {
      setVoices(cached);
      return;
    }
    setVoices(null);
    api.tts
      .voices(form.engine)
      .then((list) => {
        voiceCache[form.engine] = list;
        if (!cancelled) setVoices(list);
      })
      .catch(() => !cancelled && setVoices([]));
    return () => {
      cancelled = true;
    };
  }, [form.engine]);

  const locales = useMemo(
    () => Array.from(new Set((voices ?? []).map((v) => v.locale).filter(Boolean))).sort(),
    [voices],
  );

  useEffect(() => {
    if (!voices?.length) return;
    const preferred = i18n.language === "pl" ? "pl-PL" : "en-US";
    const voiceLocale = voices.find((v) => v.id === form.voice)?.locale ?? "";
    const locale = [form.locale, voiceLocale, preferred].find((l) => locales.includes(l)) ?? locales[0] ?? "";
    const voiceOk = voices.some((v) => v.id === form.voice && (!locale || v.locale === locale));
    form.set({ locale, voice: voiceOk ? form.voice : voices.find((v) => v.locale === locale)?.id ?? voices[0].id });
  }, [voices]); // eslint-disable-line react-hooks/exhaustive-deps -- defaults only when a voice list loads

  const localeOptions = useMemo(() => {
    const names = new Intl.DisplayNames([i18n.language], { type: "language" });
    return locales.map((l) => ({ value: l, label: `${names.of(l) ?? l} · ${l}` }));
  }, [locales, i18n.language]);

  const localeVoices = useMemo(
    () => (voices ?? []).filter((v) => !form.locale || v.locale === form.locale),
    [voices, form.locale],
  );

  const voiceOptions = useMemo(
    () =>
      localeVoices.map((v) => {
        const gender = v.gender ? t(`tts.gender.${v.gender.toLowerCase()}`, { defaultValue: v.gender }) : "";
        return { value: v.id, label: [v.name, gender].filter(Boolean).join(" · ") };
      }),
    [localeVoices, t],
  );

  const rateCfg = RATE[form.engine];
  const effectiveOutDir = useOutputDir(form.outDir);
  const rawName = form.fileName.trim() || t("tts.defaultName");
  const cleanName = rawName.replace(/\.[^.\\/]+$/, "");
  const effectiveFileName = `${cleanName}.${form.format}`;
  const outPath = joinPath(effectiveOutDir, effectiveFileName);
  const words = form.text.trim() ? form.text.trim().split(/\s+/).length : 0;

  const canStart = !!form.text.trim() && !!form.voice && !runner.running;
  const start = () =>
    runner
      .start(() =>
        api.tts.synthesize({
          text: form.text,
          engine: form.engine,
          voice: form.voice,
          rate: form.rate[form.engine],
          outPath,
        }),
      )
      .catch((err) => notify.error(t("tts.toast.error"), { body: errorMessage(t, err) }));

  const loadTextFile = async (path: string | undefined) => {
    if (!path) return;
    if (!matchesExtensions(path, TEXT_EXTENSIONS)) {
      notify.warning(t("tts.errors.notText"));
      return;
    }
    try {
      const text = (await api.tts.readText(path)).trim();
      const current = useTtsForm.getState().text.trimEnd();
      form.set({ text: current ? `${current}\n\n${text}` : text });
    } catch (err) {
      notify.error(t("tts.errors.readText"), { body: errorMessage(t, err) });
    }
  };

  const openTextFile = async () => {
    const [path] = await api.dialogs.openFiles([dialogFilter(t, "text", TEXT_EXTENSIONS)], false);
    await loadTextFile(path);
  };

  useToolShortcuts({ run: canStart && start, open: openTextFile });

  const settings = (
    <>
      <SettingsGroup title={t("tts.voice")}>
        <UiSegmented<Engine>
          options={[
            { value: "edge", label: t("tts.engineEdge") },
            { value: "pyttsx3", label: t("tts.engineLocal") },
          ]}
          value={form.engine}
          ariaLabel={t("tts.engine")}
          onChange={(engine) => form.set({ engine })}
        />
        <p className="ui-set-note">{form.engine === "edge" ? t("tts.engineEdgeHint") : t("tts.engineLocalHint")}</p>
        {voices === null ? (
          <Spinner size="tiny" label={t("tts.loadingVoices")} />
        ) : voices.length === 0 ? (
          <p className="ui-set-note">{t("tts.noVoices")}</p>
        ) : (
          <>
            {locales.length > 1 && (
              <SettingsRow label={t("tts.language")} stacked>
                <UiSelect
                  searchable
                  options={localeOptions}
                  value={form.locale}
                  ariaLabel={t("tts.language")}
                  onChange={(locale) =>
                    form.set({ locale, voice: voices.find((v) => v.locale === locale)?.id ?? form.voice })
                  }
                />
              </SettingsRow>
            )}
            <SettingsRow label={t("tts.voiceLabel")} stacked>
              <UiSelect
                searchable={voiceOptions.length > 8}
                options={voiceOptions}
                value={form.voice}
                ariaLabel={t("tts.voiceLabel")}
                onChange={(voice) => form.set({ voice })}
              />
            </SettingsRow>
          </>
        )}
        <UiSlider
          label={t("tts.rate")}
          value={form.rate[form.engine]}
          min={rateCfg.min}
          max={rateCfg.max}
          step={rateCfg.step}
          format={rateCfg.format ?? ((v: number) => t("tts.wordsPerMinute", { count: v }))}
          onChange={(v) => form.set({ rate: { ...form.rate, [form.engine]: v } })}
        />
      </SettingsGroup>
      <SettingsGroup>
        <SettingsRow label={t("tts.format")}>
          <UiSelect
            options={FORMATS.map((f) => ({ value: f, label: f.toUpperCase() }))}
            value={form.format}
            ariaLabel={t("tts.format")}
            onChange={(format) => form.set({ format })}
          />
        </SettingsRow>
      </SettingsGroup>
    </>
  );

  return (
    <Workbench
      toolId="tts"
      actions={
        <UiButton size="sm" onClick={openTextFile}>
          <FolderIcon size={14} />
          {t("tts.loadFile")}
        </UiButton>
      }
      onFiles={(paths) => loadTextFile(paths[0])}
      settings={settings}
    >
      <FileHead
        name={t("tts.text")}
        info={form.text ? `${t("tts.chars", { count: form.text.length })} · ${t("tts.words", { count: words })}` : undefined}
        onRemove={form.text ? () => form.set({ text: "" }) : undefined}
        removeLabel={t("common.clear")}
      />
      <textarea
        className="ui-wb-text"
        value={form.text}
        placeholder={t("tts.placeholder")}
        aria-label={t("tts.text")}
        onChange={(e) => form.set({ text: e.target.value })}
      />
      {form.audioSrc && (
        <div className="ui-wb-strip">
          <AudioPlayer src={form.audioSrc} autoPlay={autoPlay} />
        </div>
      )}

      <ActionBar
        job={runner.job}
        fields={
          <OutputFields
            dir={form.outDir}
            onDirChange={(dir) => form.set({ outDir: dir })}
            name={form.fileName && effectiveFileName}
            defaultName={effectiveFileName}
            onNameChange={(name) => form.set({ fileName: name })}
          />
        }
        result={!!form.lastOutput && { title: t("tts.done"), path: form.lastOutput, sourceToolId: "tts" }}
        onCancel={runner.cancel}
      >
        <RunButton disabled={!canStart} onClick={start}>
          {t("tts.generate")}
        </RunButton>
      </ActionBar>
    </Workbench>
  );
}
