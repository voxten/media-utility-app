// Pictures in a grid, put in order by dragging; the whole tile is the handle.

import { useState, type ReactNode } from "react";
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
import { arrayMove, rectSortingStrategy, SortableContext, sortableKeyboardCoordinates, useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Caption1, makeStyles, mergeClasses, tokens } from "@fluentui/react-components";
import { ReOrderDotsVertical16Regular } from "@fluentui/react-icons";
import { useSortableAccessibility } from "../lib/sortableAccessibility";
import { ON_IMAGE } from "../lib/onImage";

const useStyles = makeStyles({
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))",
    gap: "14px",
  },
  dragging: { opacity: 0.35 },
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
    ":hover .tile-actions": { opacity: 1 },
    ":focus-within .tile-actions": { opacity: 1 },
  },
  overlay: { cursor: "grabbing", boxShadow: tokens.shadow28, transform: "rotate(2deg)" },
  picture: {
    position: "relative",
    aspectRatio: "1 / 1.35",
    display: "grid",
    gridTemplate: "minmax(0, 1fr) / minmax(0, 1fr)",
    placeItems: "center",
    overflow: "hidden",
    color: "var(--ui-ink-2)",
    "& img": {
      maxWidth: "100%",
      maxHeight: "100%",
      borderRadius: "3px",
      backgroundColor: ON_IMAGE.paper,
      transition: "transform 0.2s ease-in-out",
    },
  },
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
  colorBar: { position: "absolute", left: "10px", right: "10px", top: "0", height: "3px", borderRadius: "0 0 3px 3px" },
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
  meta: { display: "flex", alignItems: "center", gap: "6px", minWidth: 0 },
  grip: { flexShrink: 0, color: tokens.colorNeutralForeground3 },
  name: {
    flexGrow: 1,
    minWidth: 0,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
    color: "var(--ui-ink)",
  },
  detail: { flexShrink: 0, whiteSpace: "nowrap", color: "var(--ui-ink-2)" },
});

interface PictureTileProps {
  picture: ReactNode;
  /** 0-based place in the order. */
  index: number;
  name: string;
  detail?: string;
  /** Full name, shown on hover. */
  title: string;
  /** Marks the tiles that belong together. */
  color?: string;
  /** Buttons over the picture, shown on hover. */
  actions?: ReactNode;
  onOpen?: () => void;
  /** The copy that follows the pointer. */
  overlay?: boolean;
}

export function PictureTile({ picture, index, name, detail, title, color, actions, onOpen, overlay }: PictureTileProps) {
  const styles = useStyles();
  return (
    <div className={mergeClasses(styles.card, overlay && styles.overlay)} onClick={onOpen}>
      {color && <span className={styles.colorBar} style={{ backgroundColor: color }} />}
      <div className={styles.picture}>
        {picture}
        {actions && !overlay && (
          <div className={`${styles.actions} tile-actions`} onPointerDown={(e) => e.stopPropagation()} onClick={(e) => e.stopPropagation()}>
            {actions}
          </div>
        )}
      </div>
      <span className={styles.index}>{index + 1}</span>
      <div className={styles.meta}>
        <ReOrderDotsVertical16Regular className={styles.grip} />
        <Caption1 className={styles.name} title={title}>
          {name}
        </Caption1>
        {detail && <Caption1 className={styles.detail}>{detail}</Caption1>}
      </div>
    </div>
  );
}

function SortableTile({ id, children }: { id: string; children: ReactNode }) {
  const styles = useStyles();
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id });
  return (
    <div
      ref={(node) => {
        setNodeRef(node);
        // Without it, Enter on a button inside the tile picks the tile up instead of pressing the button.
        setActivatorNodeRef(node);
      }}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={isDragging ? styles.dragging : undefined}
      {...attributes}
      {...listeners}
    >
      {children}
    </div>
  );
}

interface SortableTilesProps<T> {
  items: T[];
  idOf: (item: T) => string;
  /** Name of an item for screen readers. */
  labelOf: (item: T) => string;
  onChange: (items: T[]) => void;
  /** Usually a `PictureTile`; `overlay` is true for the copy that follows the pointer. */
  renderTile: (item: T, index: number, overlay: boolean) => ReactNode;
  /** Tiles after the ones that can be moved. */
  children?: ReactNode;
}

export function SortableTiles<T>({ items, idOf, labelOf, onChange, renderTile, children }: SortableTilesProps<T>) {
  const styles = useStyles();
  const [activeId, setActiveId] = useState<string | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const ids = items.map(idOf);
  const accessibility = useSortableAccessibility(ids, (id) => {
    const item = items[ids.indexOf(String(id))];
    return item ? labelOf(item) : String(id);
  });
  const active = activeId === null ? -1 : ids.indexOf(activeId);

  const onDragEnd = ({ active: moved, over }: DragEndEvent) => {
    setActiveId(null);
    if (!over || moved.id === over.id) return;
    onChange(arrayMove(items, ids.indexOf(String(moved.id)), ids.indexOf(String(over.id))));
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragStart={(e) => setActiveId(String(e.active.id))}
      onDragEnd={onDragEnd}
      onDragCancel={() => setActiveId(null)}
      accessibility={accessibility}
    >
      <SortableContext items={ids} strategy={rectSortingStrategy}>
        <div className={styles.grid}>
          {items.map((item, index) => (
            <SortableTile key={ids[index]} id={ids[index]}>
              {renderTile(item, index, false)}
            </SortableTile>
          ))}
          {children}
        </div>
      </SortableContext>
      <DragOverlay>{active >= 0 && renderTile(items[active], active, true)}</DragOverlay>
    </DndContext>
  );
}
