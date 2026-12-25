// The clips in the order of the film: click to edit one, drag to reorder.

import { useId, type KeyboardEvent } from "react";
import { closestCenter, DndContext, PointerSensor, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { horizontalListSortingStrategy, SortableContext, useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Spinner } from "@fluentui/react-components";
import { useTranslation } from "react-i18next";
import { PlusIcon, XIcon } from "../../design/icons";
import { formatDuration } from "../../lib/format";
import { clipLength, type MontageClip } from "./clips";

interface ClipStripProps {
  clips: MontageClip[];
  selectedId: number;
  /** Files are being read and will appear at the end. */
  adding: boolean;
  onSelect: (id: number) => void;
  onMove: (from: number, to: number) => void;
  onRemove: (id: number) => void;
  onAdd: () => void;
}

export function ClipStrip({ clips, selectedId, adding, onSelect, onMove, onRemove, onAdd }: ClipStripProps) {
  const { t } = useTranslation();
  const idPrefix = useId();
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));
  const selected = clips.findIndex((clip) => clip.id === selectedId);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (step) {
      e.preventDefault();
      if (e.ctrlKey) onMove(selected, selected + step);
      else if (clips[selected + step]) onSelect(clips[selected + step].id);
    } else if (e.key === "Delete") {
      e.preventDefault();
      onRemove(selectedId);
    }
  };

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (over) onMove(clips.findIndex((c) => c.id === active.id), clips.findIndex((c) => c.id === over.id));
  };

  return (
    <div className="ui-wb-strip">
      <div className="ui-strip">
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
          <SortableContext items={clips.map((clip) => clip.id)} strategy={horizontalListSortingStrategy}>
            <div
              className="ui-strip-items"
              role="listbox"
              aria-label={t("montage.clips")}
              tabIndex={0}
              aria-activedescendant={`${idPrefix}-${selectedId}`}
              onKeyDown={onKeyDown}
            >
              {clips.map((clip, index) => (
                <ClipTile
                  key={clip.id}
                  elementId={`${idPrefix}-${clip.id}`}
                  clip={clip}
                  number={index + 1}
                  active={clip.id === selectedId}
                  onSelect={() => onSelect(clip.id)}
                  onRemove={() => onRemove(clip.id)}
                />
              ))}
              <button type="button" className="ui-clip-add" title={t("montage.addClip")} aria-label={t("montage.addClip")} onClick={onAdd}>
                {adding ? <Spinner size="extra-tiny" /> : <PlusIcon size={16} />}
              </button>
            </div>
          </SortableContext>
        </DndContext>
      </div>
    </div>
  );
}

interface ClipTileProps {
  elementId: string;
  clip: MontageClip;
  number: number;
  active: boolean;
  onSelect: () => void;
  onRemove: () => void;
}

function ClipTile({ elementId, clip, number, active, onSelect, onRemove }: ClipTileProps) {
  const { t } = useTranslation();
  const { listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: clip.id });
  return (
    <div
      ref={setNodeRef}
      id={elementId}
      role="option"
      aria-selected={active}
      aria-label={`${number}. ${clip.media.fileName}`}
      title={clip.media.fileName}
      className={`ui-strip-item is-clip${active ? " is-active" : ""}${isDragging ? " is-dragging" : ""}`}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      onClick={onSelect}
      {...listeners}
    >
      {clip.media.thumbnail && <img src={clip.media.thumbnail} alt="" draggable={false} />}
      <span className="ui-image-tag">
        {number} · {formatDuration(clipLength(clip))}
      </span>
      <button
        type="button"
        className="ui-strip-remove"
        aria-label={t("montage.removeClip")}
        title={t("montage.removeClip")}
        tabIndex={-1}
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => {
          e.stopPropagation();
          onRemove();
        }}
      >
        <XIcon size={11} />
      </button>
    </div>
  );
}
