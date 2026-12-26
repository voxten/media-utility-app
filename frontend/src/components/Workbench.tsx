// Frame shared by the file tools: the files being worked on fill the left side, settings sit on the right,
// saving and starting are in the bottom ActionBar. The page itself does not scroll unless the window is small.

import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { toolById } from "../app/tools";
import { UiButton } from "../design/controls";
import { ArrowRightIcon, PlusIcon, XIcon } from "../design/icons";
import { claimDrop, DROP_ZONE_ATTR } from "../lib/drop";
import { fileName } from "../lib/format";
import type { LogEntry } from "../lib/types";
import { useTransferStore } from "../stores/transfer";
import { FfmpegBanner } from "./FfmpegBanner";
import { LogPanel } from "./LogPanel";
import { PageFooterContext } from "./pageFooter";

interface WorkbenchProps {
  toolId: string;
  /** Shown instead of everything below while the tool has nothing to work on; usually a `DropZone fill`. */
  empty?: ReactNode;
  /** Opens the file picker from the header. */
  onBrowse?: () => void;
  /** For tools that open one file at a time and replace it; "Add files" by default. */
  browseLabel?: string;
  /** Extra header buttons, also shown while the tool is empty. */
  actions?: ReactNode;
  /** Takes files dropped anywhere on the page. */
  onFiles?: (paths: string[]) => void;
  /** Messages between the header and the work area. */
  notice?: ReactNode;
  settings?: ReactNode;
  logs?: LogEntry[];
  children?: ReactNode;
}

export function Workbench({
  toolId,
  empty,
  onBrowse,
  browseLabel,
  actions,
  onFiles,
  notice,
  settings,
  logs,
  children,
}: WorkbenchProps) {
  const { t } = useTranslation();
  const [footer, setFooter] = useState<HTMLElement | null>(null);
  const [over, setOver] = useState(false);

  const dropProps = !empty && onFiles && {
    [DROP_ZONE_ATTR]: "",
    onDragOver: (e: React.DragEvent) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = "copy";
      setOver(true);
    },
    onDragLeave: (e: React.DragEvent) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false);
    },
    onDrop: (e: React.DragEvent) => {
      e.preventDefault();
      setOver(false);
      claimDrop(e, onFiles);
    },
  };

  return (
    <PageFooterContext.Provider value={footer}>
      <div className="ui-wb">
        <header className="ui-wb-head">
          <h1>{t(`tools.${toolId}.name`)}</h1>
          <div className="ui-wb-actions">
            {actions}
            {!empty && onBrowse && (
              <UiButton size="sm" onClick={onBrowse}>
                {!browseLabel && <PlusIcon size={13} />}
                {browseLabel ?? t("common.addFiles")}
              </UiButton>
            )}
          </div>
        </header>
        <div className="ui-wb-notices">
          {toolById(toolId)?.needsFfmpeg && <FfmpegBanner />}
          {notice}
        </div>
        {empty ? (
          <div className="ui-wb-empty">{empty}</div>
        ) : (
          <div className={`ui-wb-body${settings ? "" : " is-single"}${over ? " is-over" : ""}`} {...dropProps}>
            <div className="ui-wb-main">
              <div className="ui-wb-work">{children}</div>
              {!!logs?.length && <LogPanel logs={logs} />}
            </div>
            {settings && <aside className="ui-wb-settings">{settings}</aside>}
          </div>
        )}
        <div ref={setFooter} className="ui-wb-footer" />
      </div>
    </PageFooterContext.Provider>
  );
}

interface FileHeadProps {
  name: ReactNode;
  info?: ReactNode;
  /** Full path or list, shown on hover. */
  title?: string;
  /** Files offered to "Send to", with the tool they come from. */
  send?: { files: string[]; toolId: string };
  onRemove?: () => void;
  removeLabel?: string;
  children?: ReactNode;
}

/** Top line of the work area: what is open and what can be done with it. */
export function FileHead({ name, info, title, send, onRemove, removeLabel, children }: FileHeadProps) {
  const { t } = useTranslation();
  const remove = removeLabel ?? t("common.remove");
  return (
    <div className="ui-wb-file">
      <span className="ui-wb-file-name ui-truncate" title={title}>
        {name}
      </span>
      {info && <span className="ui-wb-file-info ui-truncate">{info}</span>}
      <div className="ui-wb-file-actions">
        {children}
        {!!send?.files.length && (
          <UiButton
            size="sm"
            variant="subtle"
            onClick={() => useTransferStore.getState().openModal(send.files, send.toolId)}
          >
            <ArrowRightIcon size={13} />
            {t("transfer.sendTo")}
          </UiButton>
        )}
        {onRemove && (
          <UiButton size="sm" variant="subtle" iconOnly title={remove} aria-label={remove} onClick={onRemove}>
            <XIcon size={14} />
          </UiButton>
        )}
      </div>
    </div>
  );
}

interface SingleFileHeadProps extends Omit<FileHeadProps, "name" | "title" | "send"> {
  path: string;
  toolId: string;
  /** File offered to "Send to" when it is not `path` itself. */
  sendPath?: string;
}

/** `FileHead` for one file. */
export function SingleFileHead({ path, toolId, sendPath = path, ...rest }: SingleFileHeadProps) {
  return <FileHead name={fileName(path)} title={path} send={{ files: [sendPath], toolId }} {...rest} />;
}
