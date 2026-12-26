// The chosen files as rows that fill the work area.

import { useTranslation } from "react-i18next";
import { UiButton } from "../design/controls";
import { XIcon } from "../design/icons";
import { fileName } from "../lib/format";
import { previewFile } from "./FilePreview";
import { FileThumbnail } from "./FileThumbnail";
import { FileHead } from "./Workbench";

interface FileListProps {
  files: string[];
  toolId: string;
  onChange: (files: string[]) => void;
}

export function FileList({ files, toolId, onChange }: FileListProps) {
  const { t } = useTranslation();
  return (
    <>
      <FileHead
        name={t("common.filesTitle", { count: files.length })}
        send={{ files, toolId }}
        onRemove={() => onChange([])}
        removeLabel={t("common.clearAll")}
      />
      <div className="ui-wb-scroll is-list">
        {files.map((file) => (
          <div key={file} className="ui-file-row" title={file}>
            <button
              type="button"
              className="ui-file-thumb"
              title={t("common.preview")}
              aria-label={t("common.preview")}
              onClick={() => previewFile(file)}
            >
              <FileThumbnail path={file} />
            </button>
            <span className="ui-file-row-name ui-truncate">{fileName(file)}</span>
            <UiButton
              size="sm"
              variant="subtle"
              iconOnly
              title={t("common.remove")}
              aria-label={t("common.remove")}
              onClick={() => onChange(files.filter((f) => f !== file))}
            >
              <XIcon size={14} />
            </UiButton>
          </div>
        ))}
      </div>
    </>
  );
}
