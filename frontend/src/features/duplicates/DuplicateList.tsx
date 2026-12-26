// Every found file in one table; the chosen one is shown large next to the best of its group.

import { memo, useCallback, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type RefObject } from "react";
import { Checkbox, MenuItem } from "@fluentui/react-components";
import { Delete16Regular, FolderOpen16Regular, Open16Regular, Warning16Regular } from "@fluentui/react-icons";
import { useTranslation } from "react-i18next";
import { MoreMenu } from "../../components/jobRow/MoreMenu";
import { PictureFrame } from "../../components/PictureFrame";
import { UiStatus } from "../../design/controls";
import { formatBytes, formatDuration } from "../../lib/format";
import { useOpenPath } from "../../lib/useOpenPath";
import {
  bytesOf,
  filesOf,
  folderIn,
  groupsBetween,
  groupTops,
  HEAD_HEIGHT,
  LINE_HEIGHT,
  pixels,
  ROW_HEIGHT,
  type Group,
  type MediaItem,
  type Mode,
} from "./groups";
import { usePreview } from "./usePreview";

interface DuplicateListProps {
  groups: Group[];
  mode: Mode;
  /** The scanned folder. */
  folder: string;
  selected: ReadonlySet<string>;
  focused: string | null;
  onFocus: (path: string) => void;
  onSelect: (path: string, on: boolean) => void;
  onTrash: (paths: string[]) => void;
}

export function DuplicateList({ groups, mode, folder, selected, focused, onFocus, onSelect, onTrash }: DuplicateListProps) {
  const { t } = useTranslation();
  const files = useMemo(() => filesOf(groups), [groups]);
  const current = files.find((item) => item.path === focused) ?? groups[0].copies[0];
  const groupAt = groups.findIndex((item) => item.files.includes(current));
  const group = groups[groupAt];

  const listRef = useRef<HTMLDivElement>(null);
  const tops = useMemo(() => groupTops(groups), [groups]);
  const [first, end, onScroll] = useGroupsInView(listRef, tops);
  // The group's line stays in view above the row.
  const rowTop = tops[groupAt] + group.files.indexOf(current) * ROW_HEIGHT;
  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const lowest = rowTop + HEAD_HEIGHT + LINE_HEIGHT + ROW_HEIGHT - list.clientHeight;
    if (list.scrollTop > rowTop) list.scrollTop = rowTop;
    else if (list.scrollTop < lowest) list.scrollTop = lowest;
  }, [rowTop]);

  const trashRef = useRef(onTrash);
  trashRef.current = onTrash;
  const trashOne = useCallback((path: string) => trashRef.current([path]), []);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (step) {
      e.preventDefault();
      // A focused checkbox or button leaves the page once its row is far out of view.
      e.currentTarget.focus({ preventScroll: true });
      onFocus(files[Math.max(0, Math.min(files.length - 1, files.indexOf(current) + step))].path);
    } else if (e.key === " " && e.target === e.currentTarget) {
      e.preventDefault();
      onSelect(current.path, !selected.has(current.path));
    }
  };

  return (
    <div className="ui-dup">
      <div
        ref={listRef}
        className="ui-dup-list"
        tabIndex={0}
        role="group"
        aria-label={t("duplicates.results")}
        onKeyDown={onKeyDown}
        onScroll={onScroll}
      >
        <table aria-rowcount={1 + groups.length + files.length}>
          <colgroup>
            <col className="ui-dup-col-check" />
            <col className="ui-dup-col-thumb" />
            <col />
            <col className="ui-dup-col-dimensions" />
            {mode === "video" && <col className="ui-dup-col-length" />}
            <col className="ui-dup-col-size" />
            <col className="ui-dup-col-more" />
          </colgroup>
          <thead>
            <tr>
              <th colSpan={3} scope="col">
                {t("duplicates.column.file")}
              </th>
              <th scope="col">{t("duplicates.column.dimensions")}</th>
              {mode === "video" && <th scope="col">{t("duplicates.column.length")}</th>}
              <th scope="col">{t("duplicates.column.size")}</th>
              <td />
            </tr>
          </thead>
          <Gap height={tops[first]} />
          {groups.slice(first, end).map((item) => (
            <tbody key={item.best.path}>
              <tr>
                <th colSpan={mode === "video" ? 7 : 6} scope="rowgroup">
                  <span className="ui-dup-group">
                    {t("duplicates.statFiles", { count: item.files.length })} · {formatBytes(bytesOf(item.files))}
                    {item.files.every((file) => selected.has(file.path)) && (
                      <UiStatus tone="error" icon={<Warning16Regular />}>
                        {t("duplicates.allSelected")}
                      </UiStatus>
                    )}
                  </span>
                </th>
              </tr>
              {item.files.map((file) => (
                <FileRow
                  key={file.path}
                  item={file}
                  folder={folderIn(folder, file.path)}
                  active={file === current}
                  selected={selected.has(file.path)}
                  sharpest={beats(file, item, pixels)}
                  largest={beats(file, item, (other) => other.size)}
                  onFocus={onFocus}
                  onSelect={onSelect}
                  onTrash={trashOne}
                />
              ))}
            </tbody>
          ))}
          <Gap height={tops[groups.length] - tops[end]} />
        </table>
      </div>
      <div className="ui-dup-previews">
        <Preview item={group.best} mode={mode} best />
        <Preview item={current === group.best ? group.copies[0] : current} mode={mode} />
      </div>
    </div>
  );
}

/** Range of groups to draw: those in view and a screen above and below. Drawing thousands of rows takes seconds. */
function useGroupsInView(list: RefObject<HTMLDivElement | null>, tops: number[]) {
  const [range, setRange] = useState<[number, number]>([0, 0]);

  const measure = useCallback(() => {
    if (!list.current) return;
    const { scrollTop, clientHeight } = list.current;
    const next = groupsBetween(tops, scrollTop - clientHeight, scrollTop + 2 * clientHeight);
    setRange((now) => (now[0] === next[0] && now[1] === next[1] ? now : next));
  }, [list, tops]);

  useLayoutEffect(() => {
    if (!list.current) return;
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(list.current);
    return () => observer.disconnect();
  }, [list, measure]);

  const last = tops.length - 1;
  return [Math.min(range[0], last), Math.min(range[1], last), measure] as const;
}

/** Room taken by the groups that are not drawn. */
function Gap({ height }: { height: number }) {
  return (
    <tbody aria-hidden>
      <tr>
        <td style={{ height }} />
      </tr>
    </tbody>
  );
}

/** True for the highest value in the group, unless every file has the same one. */
function beats(item: MediaItem, { files }: Group, value: (item: MediaItem) => number): boolean {
  const values = files.map(value);
  return value(item) === Math.max(...values) && value(item) > Math.min(...values);
}

interface FileRowProps {
  item: MediaItem;
  folder: string;
  active: boolean;
  selected: boolean;
  sharpest: boolean;
  largest: boolean;
  onFocus: (path: string) => void;
  onSelect: (path: string, on: boolean) => void;
  onTrash: (path: string) => void;
}

/** Memoised: moving through the list re-renders only the row left and the row entered. */
const FileRow = memo(function FileRow({ item, folder, active, selected, sharpest, largest, onFocus, onSelect, onTrash }: FileRowProps) {
  const { t } = useTranslation();
  const { openPath, reveal } = useOpenPath();

  return (
    <tr
      className={`ui-dup-row${active ? " is-active" : ""}${selected ? " is-selected" : ""}`}
      aria-current={active || undefined}
      onClick={() => onFocus(item.path)}
    >
      <td onClick={(e) => e.stopPropagation()}>
        <Checkbox
          className="is-danger"
          checked={selected}
          aria-label={`${t("duplicates.select")}: ${item.filename}`}
          onChange={(_, data) => onSelect(item.path, data.checked === true)}
        />
      </td>
      <td>{item.thumb && <img src={item.thumb} alt="" draggable={false} />}</td>
      <td title={item.path}>
        <span className="ui-dup-name ui-truncate">{item.filename}</span>
        <span className="ui-dup-folder ui-truncate">{folder}</span>
      </td>
      <td className={sharpest ? "is-better" : undefined}>{item.width && item.height ? `${item.width}×${item.height}` : "—"}</td>
      {item.duration != null && <td>{formatDuration(item.duration / 1000)}</td>}
      <td className={largest ? "is-better" : undefined}>{formatBytes(item.size)}</td>
      <td onClick={(e) => e.stopPropagation()}>
        <MoreMenu>
          <MenuItem icon={<Open16Regular />} onClick={() => openPath(item.path)}>
            {t("common.open")}
          </MenuItem>
          <MenuItem icon={<FolderOpen16Regular />} onClick={() => reveal(item.path)}>
            {t("common.showInFolder")}
          </MenuItem>
          <MenuItem icon={<Delete16Regular />} onClick={() => onTrash(item.path)}>
            {t("duplicates.moveToTrash")}
          </MenuItem>
        </MoreMenu>
      </td>
    </tr>
  );
});

function Preview({ item, mode, best }: { item: MediaItem; mode: Mode; best?: boolean }) {
  const { t } = useTranslation();
  const picture = usePreview(item, mode);
  return (
    <figure>
      <div>{picture && <PictureFrame src={picture} alt={item.filename} />}</div>
      <figcaption className="ui-truncate">{best ? t("duplicates.best") : item.filename}</figcaption>
    </figure>
  );
}
