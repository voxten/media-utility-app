// Bottom bar of a tool page: live job status + progress on the left, actions on the right.
// Inside a Page it docks to the page's bottom edge, below the scroll area.

import { useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { makeStyles, mergeClasses } from "@fluentui/react-components";
import { ArrowRight16Regular, CheckmarkCircle16Filled, Dismiss16Regular, FolderOpen16Regular } from "@fluentui/react-icons";
import { useTranslation } from "react-i18next";
import { UiButton, UiProgress } from "../design/controls";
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
    maxWidth: `var(--page-max-width, ${PAGE_MAX_WIDTH})`,
    margin: "0 auto",
    // The scroll area of a Page keeps a 10px scrollbar gutter on the right; match it so both columns line up.
    padding: `12px calc(${PAGE_GUTTER} + var(--page-scrollbar, 10px)) 12px ${PAGE_GUTTER}`,
  },
  standalone: {
    padding: "12px 18px",
    borderRadius: "14px",
    backgroundColor: "var(--ui-surface)",
    border: "1px solid var(--ui-border)",
    boxShadow: "var(--ui-shadow-card)",
  },
  status: { flexGrow: 1, flexBasis: "240px", minWidth: 0, display: "flex", flexDirection: "column", gap: "6px", fontSize: "13px" },
  line: { display: "flex", justifyContent: "space-between", gap: "12px", minWidth: 0 },
  percent: { flexShrink: 0, color: "var(--ui-ink-2)", fontVariantNumeric: "tabular-nums" },
  idle: { color: "var(--ui-ink-2)" },
  result: { display: "flex", flexDirection: "column", gap: "2px", minWidth: 0 },
  resultTitle: { display: "flex", alignItems: "center", gap: "6px", minWidth: 0, fontWeight: 600 },
  okIcon: { color: "var(--ui-sage)", flexShrink: 0 },
  resultDetail: { fontSize: "12px", color: "var(--ui-ink-2)" },
  actions: { display: "flex", alignItems: "center", gap: "8px", flexShrink: 0, flexWrap: "wrap" },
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
  idleText?: ReactNode;
  /** Output settings shown in place of `idleText`. */
  fields?: ReactNode;
  result?: ActionBarResult | null | false;
  /** Lets the result be closed to get back to `fields`; on by default when there are any. */
  dismissible?: boolean;
  /** Extra stats on the right of the status line (e.g. speed, ETA). */
  detail?: ReactNode;
  onCancel?: () => void;
  children?: ReactNode;
}

export function ActionBar({ job, idleText, fields, result, dismissible = !!fields, detail, onCancel, children }: ActionBarProps) {
  const styles = useStyles();
  const { t } = useTranslation();
  const { openPath, reveal } = useOpenPath();
  const running = job?.status === "running";
  const footer = usePageFooter();
  useToolShortcuts({ cancel: running && onCancel });

  const [dismissed, setDismissed] = useState(false);
  if (dismissed && !result) setDismissed(false);
  const shown = !running && result && !(dismissible && dismissed) ? result : null;
  const sendable = shown ? (shown.files ?? (shown.folder ? [] : [shown.path])) : [];
  const resultDetail = shown && [shown.detail, shown.path].filter(Boolean).join(" · ");

  const bar = (
    <div className={mergeClasses(styles.bar, footer ? styles.docked : styles.standalone)}>
      <div className={styles.status} aria-live="polite">
        {job && running ? (
          <>
            <div className={styles.line}>
              <span className="ui-truncate">{jobMessage(t, job) || t("common.status.working")}</span>
              <span className={styles.percent}>
                {detail}
                {job.percent != null && `${detail ? " · " : ""}${Math.round(job.percent)}%`}
              </span>
            </div>
            <UiProgress percent={job.percent} label={jobMessage(t, job) || t("common.status.working")} />
          </>
        ) : shown ? (
          <div className={styles.result}>
            <div className={styles.resultTitle}>
              <CheckmarkCircle16Filled className={styles.okIcon} />
              <span className="ui-truncate">{shown.title}</span>
            </div>
            <span className={mergeClasses(styles.resultDetail, "ui-truncate")} title={resultDetail || undefined}>
              {resultDetail}
            </span>
          </div>
        ) : (
          (fields ?? <span className={styles.idle}>{idleText}</span>)
        )}
      </div>
      <div className={styles.actions}>
        {running && onCancel && (
          <UiButton onClick={onCancel}>
            <Dismiss16Regular />
            {t("common.cancel")}
          </UiButton>
        )}
        {shown && (
          <UiButton onClick={() => (shown.folder ? openPath(shown.path) : reveal(shown.path))}>
            <FolderOpen16Regular />
            {t("common.showInFolder")}
          </UiButton>
        )}
        {sendable.length > 0 && shown && (
          <UiButton onClick={() => useTransferStore.getState().openModal(sendable, shown.sourceToolId)}>
            <ArrowRight16Regular />
            {t("transfer.sendTo")}
          </UiButton>
        )}
        {shown && dismissible && (
          <UiButton variant="subtle" iconOnly aria-label={t("common.close")} title={t("common.close")} onClick={() => setDismissed(true)}>
            <Dismiss16Regular />
          </UiButton>
        )}
        {children}
      </div>
    </div>
  );
  return footer ? createPortal(bar, footer) : bar;
}
