// Bottom bar of a tool page: live job status + progress on the left, actions on the right.
// Inside a Page it docks to the page's bottom edge, below the scroll area.

import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { Button, Caption1, makeStyles, mergeClasses, ProgressBar, Text, tokens } from "@fluentui/react-components";
import { ArrowRight16Regular, CheckmarkCircle16Filled, Dismiss16Regular, FolderOpen16Regular } from "@fluentui/react-icons";
import { useTranslation } from "react-i18next";
import type { JobState } from "../stores/jobs";
import { useTransferStore } from "../stores/transfer";
import { jobMessage } from "../lib/jobMessage";
import { useOpenPath } from "../lib/useOpenPath";
import { useToolShortcuts } from "../lib/useToolShortcuts";
import { PAGE_GUTTER, PAGE_MAX_WIDTH, usePageFooter } from "./pageFooter";

const useStyles = makeStyles({
  bar: {
    display: "flex",
    alignItems: "center",
    gap: "16px",
    minHeight: "64px",
    flexWrap: "wrap",
    boxSizing: "border-box",
  },
  docked: {
    maxWidth: PAGE_MAX_WIDTH,
    margin: "0 auto",
    // The page's scroll area keeps a 10px scrollbar gutter on the right; match it so both columns line up.
    padding: `12px calc(${PAGE_GUTTER} + 10px) 12px ${PAGE_GUTTER}`,
  },
  standalone: {
    padding: "12px 20px",
    borderRadius: tokens.borderRadiusXLarge,
    backgroundColor: tokens.colorNeutralCardBackground,
    border: `1px solid ${tokens.colorNeutralStroke3}`,
  },
  status: { flexGrow: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: "6px" },
  line: { display: "flex", justifyContent: "space-between", gap: "12px", minWidth: 0 },
  message: { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
  percent: { color: tokens.colorNeutralForeground3, fontVariantNumeric: "tabular-nums" },
  idle: { color: tokens.colorNeutralForeground3 },
  result: { display: "flex", flexDirection: "column", gap: "2px", minWidth: 0 },
  resultTitle: { display: "flex", alignItems: "center", gap: "6px", minWidth: 0 },
  okIcon: { color: tokens.colorPaletteGreenForeground1, flexShrink: 0 },
  resultDetail: { color: tokens.colorNeutralForeground3, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
  actions: { display: "flex", gap: "8px", flexShrink: 0, flexWrap: "wrap" },
});

/** What the last run wrote; the bar shows it with "Show in folder" and "Send to" while nothing runs. */
export interface ActionBarResult {
  title: string;
  /** Output file, or the output folder when `folder` is set. */
  path: string;
  folder?: boolean;
  /** Files offered to "Send to"; defaults to `path` for a file result. */
  files?: string[];
  sourceToolId: string;
  detail?: string;
}

interface ActionBarProps {
  /** Its status and progress are shown while it runs; how it ended is reported by the page and a toast. */
  job?: JobState;
  /** Shown when no job is running and there is no result (e.g. "12 files ready"). */
  idleText: ReactNode;
  result?: ActionBarResult | null | false;
  /** Extra stats on the right of the status line (e.g. speed, ETA). */
  detail?: ReactNode;
  onCancel?: () => void;
  children?: ReactNode;
}

export function ActionBar({ job, idleText, result, detail, onCancel, children }: ActionBarProps) {
  const styles = useStyles();
  const { t } = useTranslation();
  const { openPath, reveal } = useOpenPath();
  const running = job?.status === "running";
  const footer = usePageFooter();
  useToolShortcuts({ cancel: running && onCancel });

  const shown = !running && result ? result : null;
  const sendable = shown ? (shown.files ?? (shown.folder ? [] : [shown.path])) : [];
  const resultDetail = shown && [shown.detail, shown.path].filter(Boolean).join(" · ");

  const bar = (
    <div className={mergeClasses(styles.bar, footer ? styles.docked : styles.standalone)}>
      <div className={styles.status} aria-live="polite">
        {job && running ? (
          <>
            <div className={styles.line}>
              <Text className={styles.message}>{jobMessage(t, job) || t("common.status.working")}</Text>
              <Caption1 className={styles.percent}>
                {detail}
                {job.percent != null && `  ${Math.round(job.percent)}%`}
              </Caption1>
            </div>
            <ProgressBar value={job.percent == null ? undefined : job.percent / 100} thickness="large" shape="rounded" />
          </>
        ) : shown ? (
          <div className={styles.result}>
            <div className={styles.resultTitle}>
              <CheckmarkCircle16Filled className={styles.okIcon} />
              <Text weight="semibold" className={styles.message}>
                {shown.title}
              </Text>
            </div>
            <Caption1 className={styles.resultDetail} title={resultDetail || undefined}>
              {resultDetail}
            </Caption1>
          </div>
        ) : (
          <Text className={styles.idle}>{idleText}</Text>
        )}
      </div>
      <div className={styles.actions}>
        {running && onCancel && (
          <Button icon={<Dismiss16Regular />} onClick={onCancel}>
            {t("common.cancel")}
          </Button>
        )}
        {shown && (
          <Button icon={<FolderOpen16Regular />} onClick={() => (shown.folder ? openPath(shown.path) : reveal(shown.path))}>
            {t("common.showInFolder")}
          </Button>
        )}
        {sendable.length > 0 && shown && (
          <Button icon={<ArrowRight16Regular />} onClick={() => useTransferStore.getState().openModal(sendable, shown.sourceToolId)}>
            {t("transfer.sendTo")}
          </Button>
        )}
        {children}
      </div>
    </div>
  );
  return footer ? createPortal(bar, footer) : bar;
}
