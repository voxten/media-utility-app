import { Dialog, DialogSurface, useArrowNavigationGroup } from "@fluentui/react-components";
import { useTranslation } from "react-i18next";
import { TOOLS } from "../app/tools";
import { UiButton } from "../design/controls";
import { XIcon } from "../design/icons";
import { hasPicture, mediaKind } from "../lib/fileTypes";
import { fileName, formatBytes } from "../lib/format";
import { navigate } from "../lib/router";
import { useThumbnail } from "../lib/useThumbnail";
import { useTransferStore } from "../stores/transfer";
import { FileThumbnail } from "./FileThumbnail";

export function TransferModal() {
  const { t } = useTranslation();
  const arrowKeys = useArrowNavigationGroup({ axis: "vertical", circular: true });

  const isModalOpen = useTransferStore((s) => s.isModalOpen);
  const modalFiles = useTransferStore((s) => s.modalFiles);
  const sourceToolId = useTransferStore((s) => s.sourceToolId);
  const origin = useTransferStore((s) => s.origin);
  const closeModal = useTransferStore((s) => s.closeModal);
  const sendToTool = useTransferStore((s) => s.sendToTool);

  // Dropped files can be mixed: offer tools for the first one a tool understands and pass on only that kind.
  const firstFile = modalFiles.find((f) => mediaKind(f)) ?? modalFiles[0] ?? "";
  const kind = firstFile ? mediaKind(firstFile) : null;
  const files = kind ? modalFiles.filter((f) => mediaKind(f) === kind) : modalFiles;
  const thumb = useThumbnail(hasPicture(firstFile) ? firstFile : null);

  const targets = TOOLS.flatMap((tool) => {
    const accept = kind && tool.id !== sourceToolId ? tool.accepts?.[kind] : undefined;
    if (!accept) return [];
    return [{ tool, ...(accept === true ? {} : accept) }];
  });

  const title = t(origin === "drop" ? "transfer.dropTitle" : "transfer.modalTitle");
  const source =
    files.length > 1
      ? t("common.filesTitle", { count: files.length })
      : [fileName(firstFile), thumb?.size ? formatBytes(thumb.size) : ""].filter(Boolean).join(" · ");

  return (
    <Dialog open={isModalOpen} onOpenChange={(_, d) => !d.open && closeModal()}>
      <DialogSurface className="ui-pick-dialog is-small" aria-label={title}>
        <header className="ui-pick-head">
          <span className="ui-file-thumb">
            <FileThumbnail path={firstFile} />
          </span>
          <div className="ui-pick-title">
            <h2>{title}</h2>
            <span className="ui-truncate" title={files.join("\n")}>
              {source}
            </span>
          </div>
        </header>
        {targets.length > 0 ? (
          <div className="ui-pick-list" {...arrowKeys}>
            {targets.map(({ tool, subTab, noteKey }) => (
              <button
                key={tool.id}
                type="button"
                className="ui-pick"
                onClick={() => {
                  sendToTool(tool.id, files, subTab);
                  navigate(tool.id);
                }}
              >
                <tool.icon />
                <span className="ui-truncate">{t(`tools.${tool.id}.name`)}</span>
                {noteKey && <span className="ui-pick-note">{t(noteKey)}</span>}
              </button>
            ))}
          </div>
        ) : (
          <p className="ui-pick-empty">{t("transfer.noCompatibleTools")}</p>
        )}
        {/* Last, so that the dialog opens with the first tool focused. */}
        <UiButton
          size="sm"
          variant="subtle"
          iconOnly
          className="ui-pick-close"
          title={t("common.close")}
          aria-label={t("common.close")}
          onClick={closeModal}
        >
          <XIcon size={14} />
        </UiButton>
      </DialogSurface>
    </Dialog>
  );
}
