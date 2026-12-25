import { Dialog, DialogSurface, useArrowNavigationGroup } from "@fluentui/react-components";
import {
  Document24Regular,
  DocumentPdf24Regular,
  Image24Regular,
  MusicNote224Regular,
  Video24Regular,
  type FluentIcon,
} from "@fluentui/react-icons";
import { useTranslation } from "react-i18next";
import { TOOLS } from "../app/tools";
import { UiButton } from "../design/controls";
import { XIcon } from "../design/icons";
import { mediaKind, type MediaKind } from "../lib/fileTypes";
import { fileName, formatBytes } from "../lib/format";
import { navigate } from "../lib/router";
import { useThumbnail } from "../lib/useThumbnail";
import { useTransferStore } from "../stores/transfer";
import { FileThumbnail } from "./FileThumbnail";

const KIND_ICONS: Record<MediaKind, FluentIcon> = {
  audio: MusicNote224Regular,
  gif: Image24Regular,
  image: Image24Regular,
  pdf: DocumentPdf24Regular,
  video: Video24Regular,
};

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
  const hasPicture = kind === "image" || kind === "gif";
  const thumb = useThumbnail(hasPicture ? firstFile : null);
  const KindIcon = kind ? KIND_ICONS[kind] : Document24Regular;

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
            {hasPicture ? <FileThumbnail path={firstFile} fallback={<KindIcon />} /> : <KindIcon />}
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
