// The chosen files as rows that fill the work area; optionally reordered by dragging.

import type { ReactNode } from "react";
import { closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors, type DragEndEvent, type UniqueIdentifier } from "@dnd-kit/core";
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useTranslation } from "react-i18next";
import { UiButton } from "../design/controls";
import { GripIcon, XIcon } from "../design/icons";
import { fileName } from "../lib/format";
import { useSortableAccessibility } from "../lib/sortableAccessibility";
import { FileThumbnail } from "./FileThumbnail";
import { FileHead } from "./Workbench";

const fileLabel = (id: UniqueIdentifier) => fileName(String(id));

interface FileListProps {
  files: string[];
  toolId: string;
  onChange: (files: string[]) => void;
  /** Picture of a row; an image thumbnail by default. */
  icon?: (file: string) => ReactNode;
  /** Files can be dragged into a new order (the order is used by the tool). */
  sortable?: boolean;
}

function FileRow({ file, icon, sortable, onRemove }: { file: string; icon?: ReactNode; sortable: boolean; onRemove: () => void }) {
  const { t } = useTranslation();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: file, disabled: !sortable });

  return (
    <div
      ref={setNodeRef}
      style={sortable ? { transform: CSS.Translate.toString(transform), transition } : undefined}
      className={`ui-file-row${isDragging ? " is-dragging" : ""}`}
      title={file}
    >
      {sortable && (
        <span className="ui-file-grip" {...attributes} {...listeners} aria-label={t("common.dragToReorder")}>
          <GripIcon size={15} />
        </span>
      )}
      <span className="ui-file-thumb">{icon ?? <FileThumbnail path={file} />}</span>
      <span className="ui-file-row-name ui-truncate">{fileName(file)}</span>
      <UiButton size="sm" variant="subtle" iconOnly title={t("common.remove")} aria-label={t("common.remove")} onClick={onRemove}>
        <XIcon size={14} />
      </UiButton>
    </div>
  );
}

export function FileList({ files, toolId, onChange, icon, sortable = false }: FileListProps) {
  const { t } = useTranslation();
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const accessibility = useSortableAccessibility(files, fileLabel);

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    onChange(arrayMove(files, files.indexOf(String(active.id)), files.indexOf(String(over.id))));
  };

  return (
    <>
      <FileHead
        name={t("common.filesTitle", { count: files.length })}
        send={{ files, toolId }}
        onRemove={() => onChange([])}
        removeLabel={t("common.clearAll")}
      />
      <div className="ui-wb-scroll is-list">
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd} accessibility={accessibility}>
          <SortableContext items={files} strategy={verticalListSortingStrategy}>
            {files.map((file) => (
              <FileRow
                key={file}
                file={file}
                icon={icon?.(file)}
                sortable={sortable}
                onRemove={() => onChange(files.filter((f) => f !== file))}
              />
            ))}
          </SortableContext>
        </DndContext>
      </div>
    </>
  );
}
