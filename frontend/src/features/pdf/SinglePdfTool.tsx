// Layout shared by PDF tools that work on one document: its pages, options and the action bar with the result.

import { useMemo, type ReactNode } from "react";
import { DocumentPdf24Regular, ErrorCircle24Regular } from "@fluentui/react-icons";
import { useTranslation } from "react-i18next";
import { ActionBar, type ActionBarResult } from "../../components/ActionBar";
import { DropZone } from "../../components/DropZone";
import { EmptyState } from "../../components/EmptyState";
import { OutputFields } from "../../components/OutputFields";
import { RunButton } from "../../components/RunButton";
import { SingleFileHead, Workbench } from "../../components/Workbench";
import { api } from "../../lib/bridge";
import { dialogFilter, PDF_EXTENSIONS } from "../../lib/fileTypes";
import { useToolShortcuts } from "../../lib/useToolShortcuts";
import type { JobState } from "../../stores/jobs";
import { formatPageRange, parsePageRange } from "./pageRange";
import { PdfPageGrid, type PageMark } from "./PdfPageGrid";
import { usePdfPagePreview } from "./PdfPagePreview";
import { usePdfPages } from "./usePdfPages";

interface SinglePdfToolProps {
  toolId: string;
  /** Extra header buttons. */
  headerActions?: ReactNode;
  file: string | null;
  onFileChange: (file: string | null) => void;
  job?: JobState;
  onCancel: () => void;
  runLabel: string;
  /** Falsy while the tool cannot start. */
  onRun: (() => void) | false;
  /** Folder picked in the tool ("" = the default output folder). */
  outputDir: string;
  onOutputDirChange: (dir: string) => void;
  /** Result of the last run, shown in the action bar. */
  result?: ActionBarResult | null | false;
  settings?: ReactNode;
  /** Page range text ("1-3, 5") that the page grid shows and edits by clicking pages. */
  pageRange?: { value: string; onChange: (range: string) => void };
  /** Coloured page groups the tool manages itself. */
  pageMarks?: {
    marks: Map<number, PageMark>;
    onToggle: (page: number, extend: boolean) => void;
  };
}

export function SinglePdfTool({
  toolId,
  headerActions,
  file,
  onFileChange,
  job,
  onCancel,
  runLabel,
  onRun,
  outputDir,
  onOutputDirChange,
  result,
  settings,
  pageRange,
  pageMarks,
}: SinglePdfToolProps) {
  const { t } = useTranslation();
  const { pages, loading, error } = usePdfPages(file);
  const preview = usePdfPagePreview();

  const range = pageRange?.value ?? "";
  const selected = useMemo(() => new Set(parsePageRange(range, pages.length)), [range, pages.length]);
  const togglePage = (page: number) => {
    if (!pageRange) return;
    const next = new Set(selected);
    if (next.has(page)) next.delete(page);
    else next.add(page);
    pageRange.onChange(formatPageRange(next));
  };

  const browse = async () => {
    const [picked] = await api.dialogs.openFiles([dialogFilter(t, "pdf")], false);
    if (picked) onFileChange(picked);
  };

  useToolShortcuts({ run: onRun, open: browse });

  const open = (files: string[]) => files[0] && onFileChange(files[0]);

  return (
    <Workbench
      toolId={toolId}
      actions={headerActions}
      empty={
        !file && (
          <DropZone
            fill
            icon={DocumentPdf24Regular}
            title={t("pdf.dropSingleTitle")}
            accept={PDF_EXTENSIONS}
            onFiles={open}
            onBrowse={browse}
          />
        )
      }
      onBrowse={browse}
      browseLabel={t("pdf.dropChange")}
      onFiles={open}
      settings={settings}
    >
      {file && (
        <SingleFileHead
          path={file}
          toolId={toolId}
          info={pages.length && !loading ? t("pdf.pageCount", { count: pages.length }) : undefined}
          onRemove={() => onFileChange(null)}
        />
      )}
      {error ? (
        <div className="ui-wb-preview">
          <EmptyState icon={ErrorCircle24Regular} title={error} />
        </div>
      ) : (
        <div className="ui-wb-scroll">
          <PdfPageGrid
            pages={pages}
            loading={loading}
            selected={pageRange ? selected : undefined}
            marks={pageMarks?.marks}
            onToggle={pageMarks?.onToggle ?? (pageRange ? togglePage : undefined)}
            onPreview={preview.show}
          />
        </div>
      )}
      {preview.dialog}

      <ActionBar
        job={job}
        fields={<OutputFields dir={outputDir} onDirChange={onOutputDirChange} />}
        result={result}
        onCancel={onCancel}
      >
        <RunButton disabled={!onRun} onClick={() => onRun && onRun()}>
          {runLabel}
        </RunButton>
      </ActionBar>
    </Workbench>
  );
}
