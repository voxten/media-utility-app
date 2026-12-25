import { useEffect, useMemo, useState } from "react";
import {
  closestCenter,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  rectSortingStrategy,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  Caption1,
  makeStyles,
  mergeClasses,
  Spinner,
  tokens,
} from "@fluentui/react-components";
import {
  ArrowRotateClockwise16Regular,
  ArrowRotateCounterclockwise16Regular,
  ArrowSortDown16Regular,
  Delete16Regular,
  DocumentPdf24Regular,
  Eye16Regular,
  ReOrderDotsVertical16Regular,
} from "@fluentui/react-icons";
import { useTranslation } from "react-i18next";
import { useSortableAccessibility } from "../../lib/sortableAccessibility";
import { ActionBar } from "../../components/ActionBar";
import { DropZone } from "../../components/DropZone";
import { useNotify } from "../../components/notify";
import { OutputFields } from "../../components/OutputFields";
import { RunButton } from "../../components/RunButton";
import { FileHead, Workbench } from "../../components/Workbench";
import { UiButton } from "../../design/controls";
import { api } from "../../lib/bridge";
import { dialogFilter, PDF_EXTENSIONS } from "../../lib/fileTypes";
import { fileName, joinPath } from "../../lib/format";
import { useJobRunner } from "../../lib/useJobRunner";
import { useAcceptFiles } from "../../lib/useAcceptFiles";
import { useIncomingTransfer } from "../../lib/useIncomingTransfer";
import { ON_IMAGE } from "../../lib/onImage";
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
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))",
    gap: "14px",
  },
  card: {
    position: "relative",
    display: "flex",
    flexDirection: "column",
    gap: "8px",
    padding: "10px",
    borderRadius: "10px",
    backgroundColor: "var(--ui-surface-2)",
    border: "1px solid var(--ui-border)",
    cursor: "grab",
    touchAction: "none",
    transitionProperty: "border-color",
    transitionDuration: tokens.durationFast,
    ":hover": { borderTopColor: "var(--ui-border-strong)", borderRightColor: "var(--ui-border-strong)", borderBottomColor: "var(--ui-border-strong)", borderLeftColor: "var(--ui-border-strong)" },
    ":hover .page-actions": { opacity: 1 },
    ":focus-within .page-actions": { opacity: 1 },
  },
  dragging: { opacity: 0.35 },
  overlay: { cursor: "grabbing", boxShadow: tokens.shadow28, transform: "rotate(2deg)" },
  thumbBox: {
    position: "relative",
    aspectRatio: "1 / 1.35",
    display: "grid",
    placeItems: "center",
    overflow: "hidden",
  },
  thumb: {
    maxWidth: "100%",
    maxHeight: "100%",
    borderRadius: "3px",
    backgroundColor: ON_IMAGE.paper,
    transition: "transform 0.2s ease-in-out",
  },
  meta: { display: "flex", alignItems: "center", gap: "6px", minWidth: 0 },
  name: {
    flexGrow: 1,
    minWidth: 0,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
    color: "var(--ui-ink)",
  },
  pageNumber: { flexShrink: 0, whiteSpace: "nowrap", color: "var(--ui-ink-2)" },
  colorBar: { position: "absolute", left: "10px", right: "10px", top: "0", height: "3px", borderRadius: "0 0 3px 3px" },
  actions: {
    position: "absolute",
    bottom: "8px",
    left: 0,
    right: 0,
    display: "flex",
    justifyContent: "center",
    gap: "3px",
    opacity: 0,
    transitionProperty: "opacity",
    transitionDuration: tokens.durationFast,
  },
  index: {
    position: "absolute",
    top: "10px",
    left: "8px",
    minWidth: "22px",
    height: "22px",
    padding: "0 6px",
    borderRadius: "11px",
    display: "grid",
    placeItems: "center",
    fontSize: tokens.fontSizeBase100,
    fontWeight: tokens.fontWeightSemibold,
    color: "var(--ui-ink)",
    backgroundColor: "var(--ui-surface)",
    border: "1px solid var(--ui-border-strong)",
    boxSizing: "border-box",
  },
  muted: { color: tokens.colorNeutralForeground3 },
  streaming: { opacity: 0.6 },
});

interface CardProps {
  item: PdfPageItem;
  index: number;
  color: string;
  onRemove?: () => void;
  onPreview?: () => void;
  onRotate?: (degrees: number) => void;
  overlay?: boolean;
}

function PageCardView({ item, index, color, onRemove, onPreview, onRotate, overlay }: CardProps) {
  const styles = useStyles();
  const { t } = useTranslation();
  return (
    <div className={mergeClasses(styles.card, overlay && styles.overlay)}>
      <span className={styles.colorBar} style={{ backgroundColor: color }} />
      <div className={styles.thumbBox}>
        <img
          className={styles.thumb}
          style={{ transform: item.rotation ? `rotate(${item.rotation}deg)` : undefined }}
          src={item.thumb}
          alt=""
          draggable={false}
        />
        {!overlay && (
          <div className={`${styles.actions} page-actions`}>
            <UiButton size="sm" iconOnly title={t("pdf.rotateLeft")} aria-label={t("pdf.rotateLeft")} onPointerDown={(e) => e.stopPropagation()} onClick={() => onRotate?.(270)}>
              <ArrowRotateCounterclockwise16Regular />
            </UiButton>
            <UiButton size="sm" iconOnly title={t("pdf.rotateRight")} aria-label={t("pdf.rotateRight")} onPointerDown={(e) => e.stopPropagation()} onClick={() => onRotate?.(90)}>
              <ArrowRotateClockwise16Regular />
            </UiButton>
            <UiButton size="sm" iconOnly title={t("pdf.preview")} aria-label={t("pdf.preview")} onPointerDown={(e) => e.stopPropagation()} onClick={onPreview}>
              <Eye16Regular />
            </UiButton>
            <UiButton size="sm" iconOnly title={t("pdf.removePage")} aria-label={t("pdf.removePage")} onPointerDown={(e) => e.stopPropagation()} onClick={onRemove}>
              <Delete16Regular />
            </UiButton>
          </div>
        )}
      </div>
      <span className={styles.index}>{index + 1}</span>
      <div className={styles.meta}>
        <ReOrderDotsVertical16Regular className={styles.muted} />
        <Caption1 className={styles.name} title={`${item.fileName} · ${t("pdf.pageShort", { page: item.page + 1 })}`}>
          {item.fileName}
        </Caption1>
        <Caption1 className={styles.pageNumber}>{t("pdf.pageShort", { page: item.page + 1 })}</Caption1>
      </div>
    </div>
  );
}

function SortablePageCard(props: CardProps) {
  const styles = useStyles();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: props.item.key });
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={isDragging ? styles.dragging : undefined}
      {...attributes}
      {...listeners}
    >
      <PageCardView {...props} />
    </div>
  );
}

export default function PdfPage() {
  const { t } = useTranslation();
  const styles = useStyles();
  const notify = useNotify();

  const { pages, setPages, setOutputDir, outputDir: pickedDir, outputName, setOutputName, restore } = usePdfMergeForm();
  const outputDir = useOutputDir(pickedDir);
  const [activeKey, setActiveKey] = useState<string | null>(null);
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

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const pageKeys = useMemo(() => pages.map((p) => p.key), [pages]);
  const accessibility = useSortableAccessibility(pageKeys, (id) => {
    const item = pages.find((p) => p.key === id);
    return item ? `${item.fileName} · ${t("pdf.pageShort", { page: item.page + 1 })}` : String(id);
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

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    setActiveKey(null);
    if (!over || active.id === over.id) return;
    const from = pages.findIndex((p) => p.key === active.id);
    const to = pages.findIndex((p) => p.key === over.id);
    setPages(arrayMove(pages, from, to));
  };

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

  const activeItem = pages.find((p) => p.key === activeKey);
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
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragStart={(e) => setActiveKey(String(e.active.id))}
          onDragEnd={onDragEnd}
          onDragCancel={() => setActiveKey(null)}
          accessibility={accessibility}
        >
          <SortableContext items={pageKeys} strategy={rectSortingStrategy}>
            <div className={styles.grid}>
              {pages.map((item, index) => (
                <SortablePageCard
                  key={item.key}
                  item={item}
                  index={index}
                  color={colorOf(item.file)}
                  onRemove={() => setPages(pages.filter((p) => p.key !== item.key))}
                  onPreview={() => preview.show(item)}
                  onRotate={(degrees) => rotate(degrees, item.key)}
                />
              ))}
              {streaming.map((item, i) => (
                <div key={`s${i}`} className={styles.streaming}>
                  <PageCardView
                    item={{ ...item, key: `s${i}` }}
                    index={pages.length + i}
                    color={tokens.colorNeutralStroke1}
                    overlay
                  />
                </div>
              ))}
            </div>
          </SortableContext>
          <DragOverlay>
            {activeItem && (
              <PageCardView
                item={activeItem}
                index={pages.indexOf(activeItem)}
                color={colorOf(activeItem.file)}
                overlay
              />
            )}
          </DragOverlay>
        </DndContext>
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
