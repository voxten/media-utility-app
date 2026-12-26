import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Spinner } from "@fluentui/react-components";
import { ClipboardPaste16Regular, Copy16Regular, Save16Regular, ScanText24Regular } from "@fluentui/react-icons";
import { useTranslation } from "react-i18next";
import { ActionBar } from "../../components/ActionBar";
import { DropZone } from "../../components/DropZone";
import { EmptyState } from "../../components/EmptyState";
import { FileStrip } from "../../components/FileStrip";
import { FileThumbnail } from "../../components/FileThumbnail";
import { Notice } from "../../components/Notice";
import { useNotify } from "../../components/notify";
import { useOutputDir } from "../../components/outputDir";
import { OutputFields } from "../../components/OutputFields";
import { RunButton } from "../../components/RunButton";
import { SettingsGroup, SettingsRow, SettingsSwitch } from "../../components/SettingsPanel";
import { FileHead, Workbench } from "../../components/Workbench";
import { UiButton, UiSelect } from "../../design/controls";
import { api } from "../../lib/bridge";
import { errorMessage } from "../../lib/errors";
import { allFilesFilter, dialogFilter, formatList } from "../../lib/fileTypes";
import { fileName, joinPath } from "../../lib/format";
import { isTypingTarget } from "../../lib/keyboard";
import type { OcrImagesResult, OcrLanguage, OcrPdfResult } from "../../lib/types";
import { useIncomingTransfer } from "../../lib/useIncomingTransfer";
import { useJobRunner } from "../../lib/useJobRunner";
import { useToolShortcuts } from "../../lib/useToolShortcuts";
import { useSettings } from "../../stores/settings";
import { PdfPagesView } from "../pdf/PdfPagesView";
import { usePdfPages } from "../pdf/usePdfPages";
import { defaultLanguage, isPdf, languageOptions, OCR_EXTENSIONS, pickSources } from "./sources";
import { useOcrForm } from "./store";

type OcrResult = OcrImagesResult | OcrPdfResult;

const isPdfResult = (result: OcrResult): result is OcrPdfResult => "pageCount" in result;
const stem = (path: string) => fileName(path).replace(/\.[^.]+$/, "");

export default function OcrPage() {
  const { t, i18n } = useTranslation();
  const notify = useNotify();
  const savedLanguage = useSettings((s) => s.settings?.ocrLanguage);
  const updateSettings = useSettings((s) => s.update);
  const form = useOcrForm();
  const { sources } = form;
  const outputDir = useOutputDir(form.outputDir);
  const [languages, setLanguages] = useState<OcrLanguage[] | null>(null);
  const [languagesError, setLanguagesError] = useState("");
  const [selected, setSelected] = useState(0);
  const [autoRun, setAutoRun] = useState(false);

  const job = useJobRunner<OcrResult>("ocr", {
    onResult: (result) => useOcrForm.getState().set({ text: result.text }),
    onError: (err) => notify.error(t("ocr.errors.run"), { body: err }),
  });

  useEffect(() => {
    api.ocr
      .languages()
      .then((list) => {
        setLanguages(list);
        setLanguagesError(list.length ? "" : t("errors.ocrNoLanguage"));
      })
      .catch((err) => {
        setLanguages([]);
        setLanguagesError(errorMessage(t, err));
      });
  }, [t]);

  const language = defaultLanguage(languages ?? [], savedLanguage, i18n.language);
  const options = useMemo(() => languageOptions(languages ?? [], i18n.language), [languages, i18n.language]);
  const pdf = sources.length === 1 && isPdf(sources[0]);
  const pdfPages = usePdfPages(pdf ? sources[0] : null);
  const ready = languages !== null && !languagesError;

  const run = (paths: string[]) => {
    if (!paths.length) return;
    const launch = isPdf(paths[0])
      ? () =>
          api.ocr.pdf({
            path: paths[0],
            language,
            ...(form.searchablePdf && outputDir ? { outPath: joinPath(outputDir, `${stem(paths[0])}_ocr.pdf`) } : {}),
          })
      : () => api.ocr.images({ paths, language });
    job.start(launch).catch((err) => notify.error(t("ocr.errors.run"), { body: errorMessage(t, err) }));
  };

  const accept = (paths: string[]) => {
    const picked = pickSources(paths);
    if (picked.skipped > 0) notify.warning(t("common.skippedFiles", { count: picked.skipped }));
    if (!picked.sources.length) return;
    job.reset();
    setSelected(0);
    form.set({ sources: picked.sources, text: "" });
    setAutoRun(!isPdf(picked.sources[0]));
  };
  const acceptRef = useRef(accept);
  acceptRef.current = accept;

  const paste = useCallback(async () => {
    try {
      const paths = await api.ocr.clipboardImage();
      if (paths.length) acceptRef.current(paths);
      else notify.warning(t("ocr.noClipboardImage"));
    } catch (err) {
      notify.error(t("ocr.errors.run"), { body: errorMessage(t, err) });
    }
  }, [notify, t]);

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const types = Array.from(e.clipboardData?.types ?? []);
      const hasFiles = types.includes("Files");
      if (!hasFiles && (isTypingTarget(e.target) || types.includes("text/plain"))) return;
      e.preventDefault();
      paste();
    };
    document.addEventListener("paste", onPaste);
    return () => document.removeEventListener("paste", onPaste);
  }, [paste]);

  useEffect(() => {
    if (!autoRun || languages === null) return;
    setAutoRun(false);
    if (!languagesError) run(sources);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once per accepted set of files, when the languages are known
  }, [autoRun, languages]);

  useIncomingTransfer("ocr", (files) => accept(files));

  const browse = async () => {
    const paths = await api.dialogs.openFiles(
      [dialogFilter(t, "imagesAndPdf"), allFilesFilter(t)],
      true,
    );
    if (paths.length) accept(paths);
  };

  const removeSource = (index: number) => {
    const next = sources.filter((_, i) => i !== index);
    form.set({ sources: next });
    setSelected((s) => Math.min(s, Math.max(0, next.length - 1)));
  };

  const pickLanguage = (tag: string) => {
    updateSettings({ ocrLanguage: tag }).catch(() => undefined);
  };

  const copy = () => {
    navigator.clipboard
      ?.writeText(form.text)
      .then(() => notify.success(t("ocr.copied")))
      .catch(() => undefined);
  };

  const saveText = async () => {
    try {
      const out = await api.dialogs.saveFile(`${sources[0] ? stem(sources[0]) : "text"}.txt`, [dialogFilter(t, "text")]);
      if (!out) return;
      await api.ocr.saveText(form.text, out);
      notify.success(t("ocr.saved"));
    } catch (err) {
      notify.error(t("ocr.errors.save"), { body: errorMessage(t, err) });
    }
  };

  const canStart = sources.length > 0 && ready && !job.running && (!pdf || !form.searchablePdf || !!outputDir);
  const start = () => canStart && run(sources);

  useToolShortcuts({ run: canStart && start, open: browse });

  const pasteButton = (
    <UiButton size="sm" onClick={paste}>
      <ClipboardPaste16Regular />
      {t("ocr.paste")}
    </UiButton>
  );

  const languageError = languagesError && (
    <Notice error title={t("ocr.errors.languages")}>
      {languagesError}
    </Notice>
  );

  if (!sources.length) {
    return (
      <Workbench
        toolId="ocr"
        actions={pasteButton}
        notice={languageError}
        empty={
          <DropZone
            fill
            icon={ScanText24Regular}
            title={t("ocr.dropTitle")}
            hint={t("ocr.dropHint", { formats: formatList(OCR_EXTENSIONS) })}
            accept={OCR_EXTENSIONS}
            onFiles={accept}
            onBrowse={browse}
          />
        }
      />
    );
  }

  const result = job.result;
  const pdfResult = result && isPdfResult(result) ? result : null;
  const savesPdf = pdf && form.searchablePdf;

  const settings = (
    <SettingsGroup title={t("ocr.recognition")}>
      <SettingsRow label={t("ocr.language")}>
        <UiSelect
          searchable={options.length > 8}
          options={options}
          value={language}
          disabled={!options.length}
          ariaLabel={t("ocr.language")}
          onChange={pickLanguage}
        />
      </SettingsRow>
      {pdf && (
        <SettingsSwitch
          label={t("ocr.searchablePdf")}
          checked={form.searchablePdf}
          onChange={(searchablePdf) => form.set({ searchablePdf })}
        />
      )}
    </SettingsGroup>
  );

  return (
    <Workbench
      toolId="ocr"
      actions={pasteButton}
      onBrowse={browse}
      browseLabel={t("ocr.change")}
      onFiles={accept}
      notice={
        <>
          {languageError}
          {pdfResult && form.searchablePdf && !pdfResult.outPath && pdfResult.recognized === 0 && (
            <Notice>{t("ocr.pdfHadText")}</Notice>
          )}
        </>
      }
      settings={settings}
    >
      <FileHead
        name={sources.length === 1 ? fileName(sources[0]) : t("common.filesTitle", { count: sources.length })}
        title={sources.join("\n")}
        onRemove={() => {
          job.reset();
          form.set({ sources: [], text: "" });
        }}
      >
        {form.text && (
          <>
            <UiButton size="sm" variant="subtle" onClick={copy}>
              <Copy16Regular />
              {t("common.copy")}
            </UiButton>
            <UiButton size="sm" variant="subtle" onClick={saveText}>
              <Save16Regular />
              {t("ocr.saveTxt")}
            </UiButton>
          </>
        )}
      </FileHead>
      {form.text || result?.text ? (
        <textarea
          className="ui-wb-text"
          spellCheck={false}
          value={form.text}
          aria-label={t("ocr.text")}
          onChange={(e) => form.set({ text: e.target.value })}
        />
      ) : pdf && !result ? (
        <PdfPagesView {...pdfPages} />
      ) : (
        <div className="ui-wb-preview">
          {result ? (
            <EmptyState icon={ScanText24Regular} title={t("ocr.noText")} />
          ) : job.running ? (
            <Spinner />
          ) : (
            <span className="ui-wb-thumb">
              <FileThumbnail path={sources[selected]} />
            </span>
          )}
        </div>
      )}
      {sources.length > 1 && (
        <FileStrip files={sources} selected={selected} onSelect={setSelected} onRemove={removeSource} />
      )}

      <ActionBar
        job={job.job}
        fields={
          savesPdf ? (
            <OutputFields dir={form.outputDir} onDirChange={(dir) => form.set({ outputDir: dir })} />
          ) : undefined
        }
        result={
          !!pdfResult?.outPath && {
            title: t("ocr.pdfDone"),
            detail: t("ocr.pdfDetail", { recognized: pdfResult.recognized, total: pdfResult.pageCount }),
            path: pdfResult.outPath,
            sourceToolId: "ocr",
          }
        }
        onCancel={job.cancel}
      >
        <RunButton disabled={!canStart} onClick={start}>
          {t("ocr.start")}
        </RunButton>
      </ActionBar>
    </Workbench>
  );
}
