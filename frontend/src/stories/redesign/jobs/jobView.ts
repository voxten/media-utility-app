// What the panel proposals show about a job, worked out with the same helpers the app's panel uses.

import { useMemo, useState } from "react";
import type { TFunction } from "i18next";
import type { FluentIcon } from "@fluentui/react-icons";
import { useTranslation } from "react-i18next";
import { action } from "storybook/actions";
import { groupByDay } from "../../../app/jobsList";
import { jobTimeLeft } from "../../../app/jobsProgress";
import { toolForJob } from "../../../app/tools";
import {
  extractSubtasks,
  jobLinks,
  openTarget,
  revealTarget,
  transferTargets,
  type SubtaskAction,
} from "../../../components/jobRow/targets";
import { formatBytes, formatDuration, formatTime } from "../../../lib/format";
import { jobMessage, translateMessage } from "../../../lib/jobMessage";
import { jobSummary } from "../../../lib/jobSummary";
import type { HistoryEntry } from "../../../lib/types";
import { historyJob, type JobState } from "../../../stores/jobs";

export type JobPhase = "queued" | JobState["status"];

export interface JobView {
  id: string;
  phase: JobPhase;
  name: string;
  toolName: string;
  Icon: FluentIcon | undefined;
  thumb: string | undefined;
  source: string | undefined;
  percent: number | null;
  timeLeft: string;
  stage: string;
  bytes: string;
  speed: string;
  summary: string[];
  error: string;
  startedAt: number;
  finishedAt: number | null;
  /** Hour the job ended, or "" while it is not over. */
  time: string;
  subtasks: SubtaskAction[];
  subtasksDone: number;
  subtasksFailed: number;
  openPath: string | null;
  revealPath: string | null;
  sendPaths: string[];
  links: string[];
  missing: boolean;
  canRetry: boolean;
  /** A saved job that can start again, as it was or with changed settings. */
  canRerun: boolean;
}

export const isActive = (view: JobView) => view.phase === "running" || view.phase === "queued";

const num = (value: unknown) => (typeof value === "number" && Number.isFinite(value) && value > 0 ? value : null);

function jobView(t: TFunction, language: string, job: JobState, entry?: HistoryEntry): JobView {
  const tool = toolForJob(job.kind);
  const toolName = tool ? t(`tools.${tool.id}.name`) : job.kind;
  const title = translateMessage(t, job.title);
  const running = job.status === "running";
  const done = job.status === "done";
  const queued = running && job.message === "jobs.pending";
  const missing = done && !!entry && !entry.available;
  const subtasks = extractSubtasks(job);
  const left = running ? jobTimeLeft(job, Date.now() / 1000) : null;
  const downloaded = num(job.extra.downloaded);
  const total = num(job.extra.total);
  const speed = num(job.extra.speed);

  return {
    id: job.id,
    phase: queued ? "queued" : job.status,
    // The image converter names its jobs after the output format only.
    name: job.kind === "converter" ? `${toolName}: ${title}` : title || toolName,
    toolName,
    Icon: tool?.icon,
    thumb: job.meta?.thumb,
    source: job.meta?.uploader,
    percent: running && job.percent != null ? Math.round(job.percent) : null,
    timeLeft: left != null ? t("common.eta", { time: formatDuration(left) }) : "",
    stage: running
      ? jobMessage(t, job)
          .replace(/[….]+$/u, "")
          .replace(/ \(\d+\/\d+\)$/, "")
      : "",
    bytes:
      downloaded && total
        ? t("jobs.progressBytes", { done: formatBytes(downloaded), total: formatBytes(total) })
        : "",
    speed: speed ? `${formatBytes(speed)}/s` : "",
    summary: done ? jobSummary(t, job.kind, job.result) : [],
    error: job.status === "error" ? jobMessage(t, job) : "",
    startedAt: job.startedAt,
    finishedAt: job.finishedAt,
    time: job.finishedAt != null ? formatTime(job.finishedAt, language) : "",
    subtasks,
    subtasksDone: subtasks.filter((item) => item.status === "done").length,
    subtasksFailed: subtasks.filter((item) => item.status === "error").length,
    openPath: done && !missing ? openTarget(job.result) : null,
    revealPath: done && !missing ? revealTarget(job.result) : null,
    sendPaths: done && !missing ? transferTargets(job.result) : [],
    links: jobLinks(job, subtasks),
    missing,
    canRetry: job.status === "error" || job.status === "cancelled",
    canRerun: !!entry?.replay,
  };
}

export function useJobView(job: JobState): JobView {
  const { t, i18n } = useTranslation();
  return useMemo(() => jobView(t, i18n.language, job), [t, i18n.language, job]);
}

export interface JobActions {
  open: (view: JobView) => void;
  reveal: (view: JobView) => void;
  send: (view: JobView) => void;
  copyPath: (view: JobView) => void;
  copyLinks: (view: JobView) => void;
  copyError: (view: JobView) => void;
  openTool: (view: JobView) => void;
  retry: (view: JobView) => void;
  retryFailed: (view: JobView) => void;
  rerun: (view: JobView) => void;
  openWithSettings: (view: JobView) => void;
  cancel: (view: JobView) => void;
  remove: (view: JobView) => void;
}

const report = (name: string) => {
  const log = action(name);
  return (view: JobView) => log(view.name);
};

/** Actions of a list item shown on its own: they are only reported in the Actions panel. */
export const REPORTED_ACTIONS: JobActions = {
  open: report("open"),
  reveal: report("reveal"),
  send: report("send"),
  copyPath: report("copyPath"),
  copyLinks: report("copyLinks"),
  copyError: report("copyError"),
  openTool: report("openTool"),
  retry: report("retry"),
  retryFailed: report("retryFailed"),
  rerun: report("rerun"),
  openWithSettings: report("openWithSettings"),
  cancel: report("cancel"),
  remove: report("remove"),
};

const normalize = (text: string) =>
  text.toLocaleLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "").replace(/ł/g, "l");

export interface JobDay {
  label: string;
  jobs: JobView[];
}

/** One list instead of two tabs: what runs now, then everything finished, by day. */
export function useJobPanel(session: JobState[], history: HistoryEntry[]) {
  const { t, i18n } = useTranslation();
  const [live, setLive] = useState(session);
  const [entries, setEntries] = useState(history);
  const [query, setQuery] = useState("");

  const views = useMemo(
    () => [
      ...live.map((job) => jobView(t, i18n.language, job)),
      ...entries.map((entry) => jobView(t, i18n.language, historyJob(entry), entry)),
    ],
    [live, entries, t, i18n.language],
  );

  const shown = useMemo(() => {
    const words = normalize(query).split(/\s+/).filter(Boolean);
    return views.filter((view) => {
      const state = view.phase === "queued" ? t("jobs.pending") : t(`common.jobStatus.${view.phase}`);
      const files = view.subtasks.map((item) => item.title);
      const text = normalize([view.name, view.toolName, state, view.source, ...view.summary, ...files].join(" "));
      return words.every((word) => text.includes(word));
    });
  }, [views, query, t]);

  const days = useMemo<JobDay[]>(() => {
    const dayFormat = new Intl.DateTimeFormat(i18n.language, { day: "numeric", month: "long" });
    return groupByDay(shown.filter((view) => !isActive(view))).map(({ day, date, entries: jobs }) => ({
      label: day === "today" || day === "yesterday" ? t(`jobs.${day}`) : dayFormat.format(date),
      jobs,
    }));
  }, [shown, t, i18n.language]);

  const patchLive = (id: string, fields: Partial<JobState>) =>
    setLive((list) => list.map((job) => (job.id === id ? { ...job, ...fields } : job)));

  const actions: JobActions = {
    ...REPORTED_ACTIONS,
    retry: (view) => {
      const restarted: Partial<JobState> = {
        status: "running",
        percent: null,
        message: "jobs.pending",
        startedAt: Date.now() / 1000,
        finishedAt: null,
        error: null,
      };
      const entry = entries.find((item) => item.id === view.id);
      if (entry) {
        setEntries((list) => list.filter((item) => item.id !== view.id));
        setLive((list) => [...list, { ...historyJob(entry), ...restarted }]);
      } else patchLive(view.id, restarted);
    },
    cancel: (view) => patchLive(view.id, { status: "cancelled", finishedAt: Date.now() / 1000 }),
    remove: (view) => {
      setLive((list) => list.filter((job) => job.id !== view.id));
      setEntries((list) => list.filter((entry) => entry.id !== view.id));
    },
  };

  const clear = () => {
    setLive((list) => list.filter((job) => job.status === "running"));
    setEntries([]);
  };

  return {
    active: shown.filter(isActive),
    days,
    empty: views.length === 0,
    noMatches: views.length > 0 && shown.length === 0,
    canClear: views.some((view) => !isActive(view)),
    query,
    setQuery,
    actions,
    clear,
  };
}

export type JobPanelState = ReturnType<typeof useJobPanel>;
