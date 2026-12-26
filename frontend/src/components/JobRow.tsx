// One job in the jobs panel: its name, progress or result, and its actions.

import { memo, useMemo, useState } from "react";
import {
  ArrowClockwise16Regular,
  ChevronDown16Regular,
  Dismiss16Regular,
  FolderOpen16Regular,
  Open16Regular,
} from "@fluentui/react-icons";
import { useTranslation } from "react-i18next";
import { UiButton, UiProgress } from "../design/controls";
import { api } from "../lib/bridge";
import { errorMessage } from "../lib/errors";
import type { HistoryEntry } from "../lib/types";
import { useOpenPath } from "../lib/useOpenPath";
import { historyJob, rerunCancelled, retryJob, useJobs, type JobState } from "../stores/jobs";
import { FileThumbnail } from "./FileThumbnail";
import { BatchFiles } from "./jobRow/BatchFiles";
import { IconButton } from "./jobRow/IconButton";
import { JobMenu } from "./jobRow/JobMenu";
import { jobView } from "./jobRow/view";
import { useNotify } from "./notify";

interface JobRowProps {
  job: JobState;
  /** The job's saved entry, once it is in the history. */
  entry?: HistoryEntry;
  /** The job is known only from the history, so its files may be gone by now. */
  saved?: boolean;
  /** Runs after an action that leads to another page. */
  onNavigate?: () => void;
  /** Shows the files of a batch from the start. */
  startOpen?: boolean;
}

/** Memoised: a progress event re-renders only the row of the job it belongs to. */
export const JobRow = memo(function JobRow({ job, entry, saved = false, onNavigate, startOpen = false }: JobRowProps) {
  const { t, i18n } = useTranslation();
  const notify = useNotify();
  const files = useOpenPath();
  const [open, setOpen] = useState(startOpen);
  const retried = useJobs((state) => !!state.retried[job.id]);
  const view = useMemo(
    () => jobView(t, i18n.language, job, saved ? entry : undefined),
    [t, i18n.language, job, saved, entry],
  );
  const { phase, name, Icon, thumb, picturePath, percent, openPath, revealPath, subtasks } = view;

  const icon = Icon && <Icon />;
  const active = phase === "running" || phase === "queued";
  const failed = phase === "error";
  const batch = subtasks.length > 0;
  const replayable = !!entry?.replay;
  const canRetry =
    !retried && ((failed && (saved ? replayable : !!job.retryable)) || (phase === "cancelled" && replayable));
  const failedLinks =
    phase === "done" && job.kind === "download.batch" && !retried && (!saved || replayable)
      ? subtasks.filter((item) => item.status === "error").length
      : 0;

  const retry = () =>
    (failed ? retryJob(job.id) : rerunCancelled(job.id)).catch((err) =>
      notify.error(t("jobs.rerunFailed"), { body: errorMessage(t, err) }),
    );
  const onRowClick = batch ? () => setOpen((value) => !value) : openPath ? () => files.openPath(openPath) : null;

  return (
    <li className={`app-job is-${phase}`}>
      <div className="app-job-head">
        <span className="app-job-picture" title={view.toolName}>
          {thumb ? <img src={thumb} alt="" /> : picturePath ? <FileThumbnail path={picturePath} fallback={icon} /> : icon}
        </span>
        <div className="app-job-main">
          <div className="app-job-line">
            {onRowClick ? (
              <button
                type="button"
                className="app-job-name app-job-target"
                title={name}
                aria-expanded={batch ? open : undefined}
                onClick={onRowClick}
              >
                <span className="ui-truncate">{name}</span>
                {batch && <ChevronDown16Regular className={`app-job-chevron${open ? " is-open" : ""}`} />}
              </button>
            ) : (
              <span className="app-job-name ui-truncate" title={name}>
                {name}
              </span>
            )}
            <span className="app-job-side">{active ? percent != null && `${percent}%` : view.time}</span>
          </div>
          {phase === "running" && (
            <UiProgress percent={percent} label={name} />
          )}
          {failed ? (
            <>
              <p className="app-job-error" title={view.error}>
                {view.error}
              </p>
              {canRetry && (
                <UiButton size="sm" className="app-job-retry" onClick={retry}>
                  {t("jobs.retry")}
                </UiButton>
              )}
            </>
          ) : (
            (view.facts || view.timeLeft) && (
              <div className="app-job-line app-job-facts">
                <span className="ui-truncate" title={view.facts}>
                  {view.facts}
                </span>
                {view.timeLeft && <span className="app-job-left">{view.timeLeft}</span>}
              </div>
            )
          )}
        </div>
        {active ? (
          <IconButton label={t("common.cancel")} icon={<Dismiss16Regular />} onClick={() => api.jobs.cancel(job.id)} />
        ) : (
          <div className="app-job-actions">
            {canRetry && !failed && (
              <IconButton label={t("jobs.retry")} icon={<ArrowClockwise16Regular />} onClick={retry} />
            )}
            {openPath && (
              <IconButton label={t("jobs.openFile")} icon={<Open16Regular />} onClick={() => files.openPath(openPath)} />
            )}
            {revealPath && (
              <IconButton
                label={t("common.showInFolder")}
                icon={<FolderOpen16Regular />}
                onClick={() => files.reveal(revealPath)}
              />
            )}
            <JobMenu
              jobId={job.id}
              view={view}
              entry={entry}
              retryShown={canRetry}
              failedLinks={failedLinks}
              onNavigate={onNavigate}
            />
          </div>
        )}
      </div>
      {batch && open && <BatchFiles items={subtasks} />}
    </li>
  );
});

/** A job from the saved history that this session no longer holds. */
export const SavedJobRow = memo(function SavedJobRow({ entry, onNavigate }: Pick<JobRowProps, "onNavigate"> & { entry: HistoryEntry }) {
  const job = useMemo(() => historyJob(entry), [entry]);
  return <JobRow job={job} entry={entry} saved onNavigate={onNavigate} />;
});
