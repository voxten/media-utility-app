import { useEffect } from "react";
import { Folder24Regular, ImageMultiple24Regular } from "@fluentui/react-icons";
import { useTranslation } from "react-i18next";
import { ActionBar } from "../../components/ActionBar";
import { AfterGallery } from "../../components/AfterGallery";
import { DropZone } from "../../components/DropZone";
import { EmptyState } from "../../components/EmptyState";
import { FileList } from "../../components/FileList";
import { useNotify } from "../../components/notify";
import { useOutputDir } from "../../components/outputDir";
import { OutputFields } from "../../components/OutputFields";
import { RunButton } from "../../components/RunButton";
import { SettingsGroup, SettingsRow } from "../../components/SettingsPanel";
import { FileHead, Workbench } from "../../components/Workbench";
import { UiButton, UiSelect, UiSlider } from "../../design/controls";
import { FolderIcon } from "../../design/icons";
import { api } from "../../lib/bridge";
import { errorMessage } from "../../lib/errors";
import { addUnique } from "../../lib/fileList";
import { ALL_IMAGE_EXTENSIONS, dialogFilter, formatList, formatName, formatOptions } from "../../lib/fileTypes";
import { formatBytes } from "../../lib/format";
import { useAcceptFiles } from "../../lib/useAcceptFiles";
import { useIncomingTransfer } from "../../lib/useIncomingTransfer";
import { useJobRunner } from "../../lib/useJobRunner";
import { useResultView } from "../../lib/useResultView";
import { useToolShortcuts } from "../../lib/useToolShortcuts";
import { FORMATS, INPUT_FORMATS, useConverterForm } from "./store";

const LOSSY = new Set(["WEBP", "JPEG"]);

interface ConvertResult {
  total: number;
  converted: number;
  failed: number;
  inputBytes: number;
  outputBytes: number;
  outputDir: string;
  files?: string[];
  items?: Array<{
    source: string;
    dest: string;
    name: string;
    size: number;
    originalSize: number;
  }>;
}

export default function ConverterPage() {
  const { t } = useTranslation();
  const notify = useNotify();
  const form = useConverterForm();
  const outputDir = useOutputDir(form.outputDir);

  const runner = useJobRunner<ConvertResult>("converter", {
    onError: (error) => notify.error(t("converter.toast.error"), { body: error }),
  });

  // Live count of matching files in folder mode.
  const { source, inputDir, inFormat, set: setForm } = form;
  useEffect(() => {
    if (source !== "folder" || !inputDir) {
      setForm({ matching: null });
      return;
    }
    const timer = window.setTimeout(() => {
      api.converter
        .countFiles(inputDir, inFormat)
        .then((matching) => setForm({ matching }))
        .catch(() => setForm({ matching: null }));
    }, 250);
    return () => window.clearTimeout(timer);
  }, [source, inputDir, inFormat, setForm]);

  const fileCount = form.source === "folder" ? form.matching ?? 0 : form.files.length;
  const canStart = fileCount > 0 && !!outputDir && !runner.running;

  const acceptFiles = useAcceptFiles(ALL_IMAGE_EXTENSIONS);
  const addFiles = (paths: string[]) => {
    const accepted = acceptFiles(paths);
    if (accepted.length) form.set({ source: "files", files: addUnique(useConverterForm.getState().files, accepted) });
  };
  const browseFiles = async () => addFiles(await api.dialogs.openFiles([dialogFilter(t, "images", ALL_IMAGE_EXTENSIONS)]));
  const browseFolder = async () => {
    const picked = await api.dialogs.openFolder(form.inputDir);
    if (picked) form.set({ source: "folder", inputDir: picked });
  };

  useIncomingTransfer("converter", (files) => {
    if (files.length) form.set({ source: "files", files: addUnique(useConverterForm.getState().files, files) });
  });

  const start = () =>
    runner
      .start(() =>
        api.converter.start({
          outputDir,
          outFormat: form.outFormat,
          quality: form.quality,
          method: form.method,
          ...(form.source === "folder"
            ? { inputDir: form.inputDir, inFormat: form.inFormat }
            : { files: form.files }),
        }),
      )
      .catch((err) => notify.error(t("converter.toast.error"), { body: errorMessage(t, err) }));

  useToolShortcuts({ run: canStart && start, open: browseFiles });

  const result = runner.result;
  const results = useResultView(runner, !!result?.items?.length);
  const inFolder = form.source === "folder" && !!form.inputDir;

  const settings = (
    <SettingsGroup title={t("converter.output")}>
      {inFolder && (
        <SettingsRow label={t("converter.fromFormat")}>
          <UiSelect
            searchable
            options={formatOptions(INPUT_FORMATS)}
            value={form.inFormat}
            ariaLabel={t("converter.fromFormat")}
            onChange={(inFormat) => form.set({ inFormat })}
          />
        </SettingsRow>
      )}
      <SettingsRow label={t("converter.toFormat")}>
        <UiSelect
          searchable
          options={formatOptions(FORMATS)}
          value={form.outFormat}
          ariaLabel={t("converter.toFormat")}
          onChange={(outFormat) => form.set({ outFormat })}
        />
      </SettingsRow>
      {LOSSY.has(form.outFormat) && (
        <UiSlider
          label={t("converter.quality")}
          value={form.quality}
          min={1}
          max={100}
          format={(v) => `${v}%`}
          onChange={(quality) => form.set({ quality })}
        />
      )}
      {form.outFormat === "WEBP" && (
        <SettingsRow label={t("converter.method")} hint={t("converter.methodHint")}>
          <UiSelect
            options={[0, 1, 2, 3, 4, 5, 6].map((m) => ({ value: String(m), label: String(m) }))}
            value={String(form.method)}
            ariaLabel={t("converter.method")}
            onChange={(method) => form.set({ method: Number(method) })}
          />
        </SettingsRow>
      )}
    </SettingsGroup>
  );

  const saved = result && result.inputBytes > 0 ? Math.round((1 - result.outputBytes / result.inputBytes) * 100) : 0;

  return (
    <Workbench
      toolId="converter"
      actions={
        <UiButton size="sm" variant="subtle" onClick={browseFolder}>
          <FolderIcon size={14} />
          {t("converter.pickFolder")}
        </UiButton>
      }
      empty={
        !inFolder &&
        !form.files.length && (
          <DropZone
            fill
            icon={ImageMultiple24Regular}
            title={t("converter.dropTitle")}
            hint={t("converter.dropHint", { formats: formatList(ALL_IMAGE_EXTENSIONS) })}
            accept={ALL_IMAGE_EXTENSIONS}
            onFiles={addFiles}
            onBrowse={browseFiles}
          />
        )
      }
      onBrowse={browseFiles}
      onFiles={addFiles}
      settings={settings}
      logs={runner.job?.logs}
    >
      {result?.items && results.open ? (
        <AfterGallery
          title={t("transfer.convertedTitle")}
          items={result.items.map((it) => ({
            file: it.dest,
            originalSize: it.originalSize,
            size: it.size,
            savedPercent: it.originalSize > 0 ? Math.round((1 - it.size / it.originalSize) * 100) : 0,
          }))}
          onClose={results.close}
        />
      ) : inFolder ? (
        <>
          <FileHead name={form.inputDir} onRemove={() => form.set({ source: "files", inputDir: "" })} />
          <div className="ui-wb-preview">
            {form.matching != null && (
              <EmptyState
                icon={Folder24Regular}
                title={t("converter.matching", { count: form.matching, format: formatName(form.inFormat) })}
              />
            )}
          </div>
        </>
      ) : (
        <FileList files={form.files} toolId="converter" onChange={(files) => form.set({ files })} />
      )}

      <ActionBar
        job={runner.job}
        fields={<OutputFields dir={form.outputDir} onDirChange={(dir) => form.set({ outputDir: dir })} />}
        result={
          !!result?.converted && {
            title: t("converter.done", { converted: result.converted, total: result.total }),
            detail: [
              `${formatBytes(result.inputBytes)} → ${formatBytes(result.outputBytes)}`,
              saved > 0 && `−${saved}%`,
              result.failed > 0 && t("common.errorsCount", { count: result.failed }),
            ]
              .filter(Boolean)
              .join(" · "),
            path: result.outputDir,
            folder: true,
            files: result.files,
            sourceToolId: "converter",
          }
        }
        onCancel={runner.cancel}
      >
        <RunButton disabled={!canStart} onClick={start}>
          {t("converter.start")}
        </RunButton>
      </ActionBar>
    </Workbench>
  );
}
