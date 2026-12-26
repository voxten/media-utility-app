import { useEffect, useMemo } from "react";
import { makeStyles, Spinner, tokens } from "@fluentui/react-components";
import {
  ArrowRotateClockwise16Regular,
  ArrowRotateCounterclockwise16Regular,
  ArrowSortDown16Regular,
  Delete16Regular,
  DocumentPdf24Regular,
  Eye16Regular,
} from "@fluentui/react-icons";
import { useTranslation } from "react-i18next";
import { ActionBar } from "../../components/ActionBar";
import { DropZone } from "../../components/DropZone";
import { useNotify } from "../../components/notify";
import { OutputFields } from "../../components/OutputFields";
import { RunButton } from "../../components/RunButton";
import { PictureTile, SortableTiles } from "../../components/SortableTiles";
import { FileHead, Workbench } from "../../components/Workbench";
import { UiButton } from "../../design/controls";
import { api } from "../../lib/bridge";
import { dialogFilter, PDF_EXTENSIONS } from "../../lib/fileTypes";
import { fileName, joinPath } from "../../lib/format";
import { useJobRunner } from "../../lib/useJobRunner";
import { useAcceptFiles } from "../../lib/useAcceptFiles";
import { useIncomingTransfer } from "../../lib/useIncomingTransfer";
import { groupColor } from "./groupColors";
import { usePdfPagePreview } from "./PdfPagePreview";
import type { PdfPageInfo } from "./usePdfPages";
import { usePdfMergeForm, type MergePage, type PdfPageItem } from "./store";
import { errorMessage } from "../../lib/errors";
import { useOutputDir } from "../../components/outputDir";
import { pdfName } from "./pdfName";
import { useToolShortcuts } from "../../lib/useToolShortcuts";

interface InspectResult {
  pageCount: number;
  errors: { file: string; error: string }[];
}

interface MergeResult {
  outPath: string;
  pageCount: number;
  bytes: number;
}

let keySeq = 0;
const withKey = (p: PdfPageInfo): PdfPageItem => ({ ...p, key: `p${++keySeq}` });

/** The pages of a merge opened from the task history, in its order and rotation; pages no longer in the files are left out. */
function restoredPages(selection: MergePage[], found: PdfPageInfo[]): PdfPageItem[] {
  const byPage = new Map(found.map((p) => [`${p.file}|${p.page}`, p]));
  return selection.flatMap(({ file, page, rotation }) => {
    const info = byPage.get(`${file}|${page}`);
    return info ? [{ ...withKey(info), rotation }] : [];
  });
}

const useStyles = makeStyles({
  streaming: { opacity: 0.6 },
});

interface PageTileProps {
  item: PdfPageInfo & { rotation?: number };
  index: number;
  color: string;
  overlay?: boolean;
  onRemove?: () => void;
  onPreview?: () => void;
  onRotate?: (degrees: number) => void;
}

function PageTile({ item, index, color, overlay, onRemove, onPreview, onRotate }: PageTileProps) {
  const { t } = useTranslation();
  const page = t("pdf.pageShort", { page: item.page + 1 });
  return (
    <PictureTile
      index={index}
      name={item.fileName}
      detail={page}
      title={`${item.fileName} · ${page}`}
      color={color}
      overlay={overlay}
      onOpen={onPreview}
      picture={
        <img
          style={{ transform: item.rotation ? `rotate(${item.rotation}deg)` : undefined }}
          src={item.thumb}
          alt=""
          draggable={false}
        />
      }
      actions={
        <>
          <UiButton size="sm" iconOnly title={t("pdf.rotateLeft")} aria-label={t("pdf.rotateLeft")} onClick={() => onRotate?.(270)}>
            <ArrowRotateCounterclockwise16Regular />
          </UiButton>
          <UiButton size="sm" iconOnly title={t("pdf.rotateRight")} aria-label={t("pdf.rotateRight")} onClick={() => onRotate?.(90)}>
            <ArrowRotateClockwise16Regular />
          </UiButton>
          <UiButton size="sm" iconOnly title={t("common.preview")} aria-label={t("common.preview")} onClick={onPreview}>
            <Eye16Regular />
          </UiButton>
          <UiButton size="sm" iconOnly title={t("pdf.removePage")} aria-label={t("pdf.removePage")} onClick={onRemove}>
            <Delete16Regular />
          </UiButton>
        </>
      }
    />
  );
}

export default function PdfPage() {
  const { t } = useTranslation();
  const styles = useStyles();
  const notify = useNotify();

  const { pages, setPages, setOutputDir, outputDir: pickedDir, outputName, setOutputName, restore } = usePdfMergeForm();
  const outputDir = useOutputDir(pickedDir);
  const preview = usePdfPagePreview();

  const inspect = useJobRunner<InspectResult>("pdf.inspect", {
    onResult: (result, job) => {
      const found = job.partials as PdfPageInfo[];
      const state = usePdfMergeForm.getState();
      if (state.restore) {
        setPages(restoredPages(state.restore, found));
        state.setRestore(null);
      } else {
        setPages([...state.pages, ...found.map(withKey)]);
      }
      result.errors.forEach((e) => notify.error(t("pdf.toast.readError", { file: fileName(e.file) }), { body: e.error }));
      inspect.reset();
    },
    onError: (error) => {
      usePdfMergeForm.getState().setRestore(null);
      notify.error(t("pdf.toast.readError", { file: "" }), { body: error });
    },
  });

  const merge = useJobRunner<MergeResult>("pdf.merge", {
    onError: (error) => notify.error(t("pdf.toast.mergeError"), { body: error }),
  });

  const files = useMemo(() => Array.from(new Set(pages.map((p) => p.file))), [pages]);
  const colorOf = (file: string) => groupColor(Math.max(0, files.indexOf(file)));
  const streaming = (inspect.job?.status === "running" ? inspect.job.partials : []) as PdfPageInfo[];

  const acceptFiles = useAcceptFiles(PDF_EXTENSIONS);
  const addMergeFiles = (paths: string[]) => {
    const pdfs = acceptFiles(paths);
    if (pdfs.length) inspect.start(() => api.pdf.inspect(pdfs)).catch((err) => notify.error(errorMessage(t, err)));
  };

  useIncomingTransfer("pdf", (files) => {
    addMergeFiles(files);
  });

  useEffect(() => {
    if (restore) addMergeFiles([...new Set(restore.map((p) => p.file))]);
  }, [restore]); // eslint-disable-line react-hooks/exhaustive-deps -- read the files once per restored selection

  const browseMerge = async () => addMergeFiles(await api.dialogs.openFiles([dialogFilter(t, "pdf")]));

  const rotate = (degrees: number, key?: string) => {
    setPages(pages.map((p) => (key === undefined || p.key === key ? { ...p, rotation: ((p.rotation ?? 0) + degrees) % 360 } : p)));
  };

  const startMerge = () => {
    const target = joinPath(outputDir, pdfName(outputName, t("pdf.defaultName")));
    merge
      .start(() =>
        api.pdf.merge(
          pages.map(({ file, page, rotation }) => ({ file, page, rotation: rotation ?? 0 })),
          target,
        ),
      )
      .catch((err) => notify.error(errorMessage(t, err)));
  };

  const sortByFile = () =>
    setPages([...pages].sort((a, b) => files.indexOf(a.file) - files.indexOf(b.file) || a.page - b.page));

  const busy = inspect.running || merge.running;
  const canMerge = pages.length > 0 && !busy && !!outputDir;
  useToolShortcuts({ run: canMerge && startMerge, open: browseMerge });

  const hasPages = pages.length > 0 || streaming.length > 0;

  return (
    <Workbench
      toolId="pdf"
      empty={
        !hasPages && (
          <DropZone
            fill
            icon={DocumentPdf24Regular}
            title={t("pdf.dropTitle")}
            accept={PDF_EXTENSIONS}
            onFiles={addMergeFiles}
            onBrowse={browseMerge}
          />
        )
      }
      onBrowse={browseMerge}
      onFiles={addMergeFiles}
      logs={merge.job?.logs}
    >
      <FileHead
        name={t("pdf.pagesTitle")}
        info={inspect.running ? <Spinner size="extra-tiny" label={t("pdf.loading")} /> : pages.length}
        send={busy ? undefined : { files, toolId: "pdf" }}
        onRemove={busy ? undefined : () => setPages([])}
        removeLabel={t("common.clearAll")}
      >
        <UiButton
          size="sm"
          variant="subtle"
          iconOnly
          title={t("pdf.sortByFile")}
          aria-label={t("pdf.sortByFile")}
          disabled={busy || files.length < 2}
          onClick={sortByFile}
        >
          <ArrowSortDown16Regular />
        </UiButton>
        <UiButton
          size="sm"
          variant="subtle"
          iconOnly
          title={t("pdf.rotateAll")}
          aria-label={t("pdf.rotateAll")}
          disabled={busy || !pages.length}
          onClick={() => rotate(90)}
        >
          <ArrowRotateClockwise16Regular />
        </UiButton>
      </FileHead>
      <div className="ui-wb-scroll">
        <SortableTiles
          items={pages}
          idOf={(item) => item.key}
          labelOf={(item) => `${item.fileName} · ${t("pdf.pageShort", { page: item.page + 1 })}`}
          onChange={setPages}
          renderTile={(item, index, overlay) => (
            <PageTile
              item={item}
              index={index}
              color={colorOf(item.file)}
              overlay={overlay}
              onRemove={() => setPages(pages.filter((p) => p.key !== item.key))}
              onPreview={() => preview.show(item)}
              onRotate={(degrees) => rotate(degrees, item.key)}
            />
          )}
        >
          {streaming.map((item, i) => (
            <div key={`s${i}`} className={styles.streaming}>
              <PageTile item={item} index={pages.length + i} color={tokens.colorNeutralStroke1} overlay />
            </div>
          ))}
        </SortableTiles>
      </div>

      <ActionBar
        job={merge.job ?? inspect.job}
        fields={
          <OutputFields
            dir={pickedDir}
            onDirChange={setOutputDir}
            name={outputName}
            defaultName={t("pdf.defaultName")}
            onNameChange={setOutputName}
          />
        }
        result={
          merge.result && {
            title: t("pdf.toast.merged", { count: merge.result.pageCount }),
            path: merge.result.outPath,
            sourceToolId: "pdf",
          }
        }
        onCancel={merge.running ? merge.cancel : inspect.cancel}
      >
        <RunButton disabled={!canMerge} onClick={startMerge}>
          {t("pdf.merge")}
        </RunButton>
      </ActionBar>

      {preview.dialog}
    </Workbench>
  );
}
