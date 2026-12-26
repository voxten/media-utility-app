// Row of image thumbnails for tools that work on several files with one shared preview.

import { useId, type KeyboardEvent, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { XIcon } from "../design/icons";
import { fileName } from "../lib/format";
import { FileThumbnail } from "./FileThumbnail";

interface FileStripProps {
  files: string[];
  selected: number;
  onSelect: (index: number) => void;
  onRemove: (index: number) => void;
  /** Files with unsaved edits; marked with a dot. */
  edited?: Set<string>;
  /** Actions on the whole list, shown next to the thumbnails. */
  actions?: ReactNode;
}

export function FileStrip({ files, selected, onSelect, onRemove, edited, actions }: FileStripProps) {
  const { t } = useTranslation();
  const idPrefix = useId();

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const last = files.length - 1;
    const next =
      e.key === "ArrowRight" || e.key === "ArrowDown"
        ? Math.min(last, selected + 1)
        : e.key === "ArrowLeft" || e.key === "ArrowUp"
          ? Math.max(0, selected - 1)
          : e.key === "Home"
            ? 0
            : e.key === "End"
              ? last
              : null;
    if (next !== null) {
      e.preventDefault();
      if (next !== selected) onSelect(next);
    } else if (e.key === "Delete" && files[selected]) {
      e.preventDefault();
      onRemove(selected);
    }
  };

  return (
    <div className="ui-wb-strip">
      <div className="ui-strip">
        <div
          className="ui-strip-items"
          role="listbox"
          aria-label={t("common.files")}
          tabIndex={files.length ? 0 : -1}
          aria-activedescendant={files[selected] ? `${idPrefix}-${selected}` : undefined}
          onKeyDown={onKeyDown}
        >
          {files.map((file, i) => (
            <div
              key={file}
              id={`${idPrefix}-${i}`}
              role="option"
              aria-selected={i === selected}
              aria-label={fileName(file)}
              title={file}
              className={`ui-strip-item${i === selected ? " is-active" : ""}${edited?.has(file) ? " is-edited" : ""}`}
              onClick={() => onSelect(i)}
            >
              <FileThumbnail path={file} />
              <button
                type="button"
                className="ui-strip-remove"
                aria-label={t("common.remove")}
                title={t("common.remove")}
                tabIndex={-1}
                onClick={(e) => {
                  e.stopPropagation();
                  onRemove(i);
                }}
              >
                <XIcon size={11} />
              </button>
            </div>
          ))}
        </div>
        {actions}
      </div>
    </div>
  );
}
