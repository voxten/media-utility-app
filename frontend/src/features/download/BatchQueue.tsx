// Links of the download queue: how each one went, their order, and the links waiting to be started.

import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import { UiButton } from "../../design/controls";
import { CheckIcon, GripIcon, LinkIcon, VideoIcon, XIcon } from "../../design/icons";
import { ProgressRing } from "../../design/ProgressRing";
import { formatName } from "../../lib/fileTypes";
import { formatBytes, formatDuration } from "../../lib/format";
import { translateMessage } from "../../lib/jobMessage";
import { useSortableAccessibility } from "../../lib/sortableAccessibility";
import type { BatchItem } from "./types";

const joined = (parts: Array<string | null | undefined | false>) => parts.filter(Boolean).join(" · ");

function itemStat(item: BatchItem, t: TFunction): string {
  switch (item.status) {
    case "running":
      return `${Math.round(item.percent ?? 0)}%`;
    case "done":
      return item.size ? formatBytes(item.size) : "";
    case "error":
      return t("download.itemStatus.error");
    case "skipped":
      return t("download.itemStatus.skipped");
    case "cancelled":
      return t("common.jobStatus.cancelled");
    default:
      return t("download.itemStatus.pending");
  }
}

interface RowProps {
  item: BatchItem;
  controllable: boolean;
  onSkip?: (index: number) => void;
}

function QueueRow({ item, controllable, onSkip }: RowProps) {
  const { t } = useTranslation();
  const isRunning = item.status === "running";
  const isError = item.status === "error";
  const draggable = controllable && item.status === "pending";
  const skippable = controllable && !!onSkip && (item.status === "pending" || isRunning);
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({
    id: item.index,
    disabled: !draggable,
  });

  const about = joined([item.uploader, item.site, !!item.height && `${item.height}p`, item.ext && formatName(item.ext)]);
  const transfer = joined([
    item.downloaded != null && !!item.total && `${formatBytes(item.downloaded)} / ${formatBytes(item.total)}`,
    !!item.speed && `${formatBytes(item.speed)}/s`,
    !!item.eta && t("common.eta", { time: formatDuration(item.eta) }),
  ]);
  const sub = isError && item.error ? translateMessage(t, item.error) : (isRunning && transfer) || about;

  return (
    <div
      ref={setNodeRef}
      style={controllable ? { transform: CSS.Translate.toString(transform), transition } : undefined}
      className="ui-dl-queue-row"
      title={item.url}
    >
      {controllable && (
        <span className="ui-dl-queue-grip">
          {draggable && (
            <span {...attributes} {...listeners} aria-label={t("common.dragToReorder")}>
              <GripIcon size={14} />
            </span>
          )}
        </span>
      )}
      <div className="ui-dl-queue-thumb" aria-hidden="true">
        {item.thumbnail ? <img src={item.thumbnail} alt="" /> : <VideoIcon size={18} />}
        {!!item.length && <span className="ui-dl-time">{formatDuration(item.length)}</span>}
      </div>
      <div className="ui-dl-queue-meta">
        <span className="ui-truncate ui-dl-queue-title">{item.title || item.url}</span>
        {sub && <span className={isError ? "ui-coral" : "ui-truncate ui-muted"}>{sub}</span>}
      </div>
      <span className={`ui-dl-queue-stat${isError ? " ui-coral" : ""}`}>{itemStat(item, t)}</span>
      <span className="ui-dl-queue-mark">
        {isRunning && (
          <ProgressRing size={18} percent={item.percent ?? 0} indeterminate={item.percent == null} tone="sage" />
        )}
        {item.status === "done" && <CheckIcon size={16} className="ui-sage" />}
      </span>
      {controllable && (
        <span className="ui-dl-queue-action">
          {skippable && (
            <UiButton
              size="sm"
              variant="subtle"
              iconOnly
              onClick={() => onSkip?.(item.index)}
              title={t("download.skip")}
              aria-label={t("download.skip")}
            >
              <XIcon size={14} />
            </UiButton>
          )}
        </span>
      )}
    </div>
  );
}

interface BatchQueueProps {
  queue: BatchItem[];
  running: boolean;
  /** Links added but not started yet. */
  drafts: string[];
  onRemoveDraft: (url: string) => void;
  onReorder?: (order: number[]) => void;
  onSkip?: (index: number) => void;
}

export function BatchQueue({ queue, running, drafts, onRemoveDraft, onReorder, onSkip }: BatchQueueProps) {
  const { t } = useTranslation();
  const controllable = running && !!onReorder;
  const ids = queue.map((item) => item.index);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const accessibility = useSortableAccessibility(ids, (id) => {
    const item = queue.find((i) => i.index === id);
    return item?.title || item?.url || String(id);
  });

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id || !onReorder) return;
    const from = ids.indexOf(Number(active.id));
    const to = ids.indexOf(Number(over.id));
    if (from >= 0 && to >= 0) onReorder(arrayMove(ids, from, to));
  };

  return (
    <section className="ui-dl-queue" aria-label={t("download.batch")}>
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={onDragEnd}
        accessibility={accessibility}
      >
        <SortableContext items={ids} strategy={verticalListSortingStrategy}>
          {queue.map((item) => (
            <QueueRow key={item.index} item={item} controllable={controllable} onSkip={onSkip} />
          ))}
        </SortableContext>
      </DndContext>
      {drafts.map((url) => (
        <div key={url} className="ui-dl-queue-row is-draft">
          <LinkIcon size={16} className="ui-dim" />
          <span className="ui-truncate ui-dl-queue-meta">{url}</span>
          <UiButton
            size="sm"
            variant="subtle"
            iconOnly
            onClick={() => onRemoveDraft(url)}
            title={t("common.remove")}
            aria-label={t("common.remove")}
          >
            <XIcon size={14} />
          </UiButton>
        </div>
      ))}
    </section>
  );
}
