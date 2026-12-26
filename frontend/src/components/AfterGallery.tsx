// What a batch run saved, file by file; shown in the work area until it is closed.
// The totals and "Show in folder" are in the ActionBar.

import { FolderOpen16Regular } from "@fluentui/react-icons";
import { useTranslation } from "react-i18next";
import { UiButton } from "../design/controls";
import { fileName, formatBytes } from "../lib/format";
import { useOpenPath } from "../lib/useOpenPath";
import { previewFile } from "./FilePreview";
import { FileThumbnail } from "./FileThumbnail";
import { FileHead } from "./Workbench";

export interface AfterGalleryItem {
  file: string;
  originalSize?: number;
  size?: number;
  savedPercent?: number;
  /** Shown instead of the saving, e.g. when the original was kept. */
  note?: string;
  width?: number;
  height?: number;
  dataUrl?: string;
}

interface AfterGalleryProps {
  title: string;
  items: AfterGalleryItem[];
  onClose: () => void;
}

function ResultTile({ item }: { item: AfterGalleryItem }) {
  const { t } = useTranslation();
  const { reveal } = useOpenPath();
  const name = fileName(item.file);
  const size =
    item.width && item.height
      ? `${item.width}×${item.height}`
      : item.originalSize && item.size
        ? `${formatBytes(item.originalSize)} → ${formatBytes(item.size)}`
        : item.size
          ? formatBytes(item.size)
          : null;
  const saving = item.note ?? (item.savedPercent && item.savedPercent > 0 ? `−${item.savedPercent}%` : null);

  return (
    <div className="ui-result">
      <button type="button" className="ui-result-thumb" title={t("common.preview")} aria-label={t("common.preview")} onClick={() => previewFile(item.file)}>
        {item.dataUrl ? <img src={item.dataUrl} alt="" loading="lazy" /> : <FileThumbnail path={item.file} />}
      </button>
      <div className="ui-result-line">
        <span className="ui-truncate" title={item.file}>
          {name}
        </span>
        <UiButton
          size="sm"
          variant="subtle"
          iconOnly
          title={t("common.showInFolder")}
          aria-label={t("common.showInFolder")}
          onClick={() => reveal(item.file)}
        >
          <FolderOpen16Regular />
        </UiButton>
      </div>
      {(size || saving) && (
        <div className="ui-result-line ui-muted">
          <span>{size}</span>
          {saving && <span className={item.note ? undefined : "ui-sage"}>{saving}</span>}
        </div>
      )}
    </div>
  );
}

export function AfterGallery({ title, items, onClose }: AfterGalleryProps) {
  const { t } = useTranslation();
  return (
    <>
      <FileHead name={title}>
        <UiButton size="sm" variant="subtle" onClick={onClose}>
          {t("common.backToFiles")}
        </UiButton>
      </FileHead>
      <div className="ui-wb-scroll">
        <div className="ui-results">
          {items.map((item, i) => (
            <ResultTile key={`${item.file}-${i}`} item={item} />
          ))}
        </div>
      </div>
    </>
  );
}
