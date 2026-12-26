// Opens the jobs popup from the navigation; while something runs it shows what, how far it is and the time left.

import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useShallow } from "zustand/react/shallow";
import { UiProgress } from "../design/controls";
import { JobsListIcon } from "../design/icons";
import { ProgressRing } from "../design/ProgressRing";
import { formatDuration } from "../lib/format";
import { jobMessage, translateMessage } from "../lib/jobMessage";
import { listedJobs, useJobs } from "../stores/jobs";
import { useUi } from "../stores/ui";
import { jobsProgress } from "./jobsProgress";

export function JobsButton({ compact = false }: { compact?: boolean }) {
  const { t } = useTranslation();
  const open = useUi((s) => s.jobsPopupOpen);
  const toggle = useUi((s) => s.toggleJobsPopup);
  const jobs = useJobs(useShallow(listedJobs));
  const running = useMemo(() => jobs.filter((job) => job.status === "running"), [jobs]);

  const { percent, timeLeft } = jobsProgress(running, Date.now() / 1000);
  const busy = running.length > 0;
  const title =
    running.length > 1
      ? t("nav.runningJobs", { count: running.length })
      : (busy && translateMessage(t, running[0].title)) || t("jobs.title");
  const status =
    timeLeft != null
      ? t("common.eta", { time: formatDuration(timeLeft) })
      : (running.length === 1 && jobMessage(t, running[0])) || t("common.status.working");
  const percentText = percent != null ? `${percent}%` : "";
  const label = busy ? [title, percentText, status].filter(Boolean).join(", ") : title;

  if (compact) {
    return (
      <button
        type="button"
        data-jobs-trigger="true"
        className={`app-rail-btn${open ? " is-active" : ""}`}
        title={label}
        aria-label={label}
        aria-expanded={open}
        onClick={toggle}
      >
        {busy ? (
          <ProgressRing size={20} percent={percent ?? 0} indeterminate={percent == null} tone="sage" />
        ) : (
          <JobsListIcon size={18} />
        )}
      </button>
    );
  }

  if (!busy) {
    return (
      <button
        type="button"
        data-jobs-trigger="true"
        className={`app-sub-item${open ? " is-active" : ""}`}
        aria-expanded={open}
        onClick={toggle}
      >
        <span className="app-sub-item-icon" aria-hidden="true">
          <JobsListIcon size={18} />
        </span>
        <span className="app-sub-item-text">{title}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      data-jobs-trigger="true"
      className={`app-sub-jobs${open ? " is-active" : ""}`}
      aria-label={label}
      aria-expanded={open}
      onClick={toggle}
    >
      <span className="app-sub-jobs-line">
        <span className="app-sub-jobs-title">{title}</span>
        {percentText && <span className="app-sub-jobs-percent">{percentText}</span>}
      </span>
      <UiProgress percent={percent} label={title} />
      <span className="app-sub-jobs-status">{status}</span>
    </button>
  );
}
