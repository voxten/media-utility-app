// What a row of the jobs panel shows about its job.

import type { TFunction } from "i18next";
import type { FluentIcon } from "@fluentui/react-icons";
import { jobTimeLeft } from "../../app/jobsProgress";
import { toolForJob, type ToolDefinition } from "../../app/tools";
import { hasPicture } from "../../lib/fileTypes";
import { formatBytes, formatDuration, formatTime } from "../../lib/format";
import { jobMessage, translateMessage } from "../../lib/jobMessage";
import { jobSummary } from "../../lib/jobSummary";
import type { HistoryEntry } from "../../lib/types";
import type { JobState } from "../../stores/jobs";
import { extractSubtasks, jobLinks, openTarget, revealTarget, transferTargets, type SubtaskAction } from "./targets";

export type JobPhase = "queued" | JobState["status"];

export interface JobView {
  phase: JobPhase;
  name: string;
  tool: ToolDefinition | undefined;
  toolName: string;
  Icon: FluentIcon | undefined;
  thumb: string | undefined;
  /** The first file the job made that can be shown as a picture. */
  picturePath: string | undefined;
  /** Rounded percent of a running job, or null while it is not known. */
  percent: number | null;
  timeLeft: string;
  /** Hour the job ended, or "" while it runs. */
  time: string;
  /** The line under the name: the current step, or what the job produced. */
  facts: string;
  error: string;
  subtasks: SubtaskAction[];
  openPath: string | null;
  revealPath: string | null;
  sendPaths: string[];
  links: string[];
}

export const isQueued = (job: Pick<JobState, "status" | "message">) =>
  job.status === "running" && job.message === "jobs.pending";

export function jobToolName(t: TFunction, kind: string): string {
  const tool = toolForJob(kind);
  return tool ? t(`tools.${tool.id}.name`) : kind;
}

/** The file, video or batch the job works on; its tool when the job has no title of its own. */
export function jobName(t: TFunction, job: Pick<JobState, "kind" | "title">): string {
  const title = translateMessage(t, job.title);
  const toolName = jobToolName(t, job.kind);
  // The image converter names its jobs after the output format only.
  if (job.kind === "converter" && title) return `${toolName}: ${title}`;
  return title || toolName;
}

function stageText(t: TFunction, job: JobState): string {
  const message = jobMessage(t, job).replace(/[….]+$/u, "");
  // Which of a video's streams (picture, sound) is downloading says nothing about how far the job is.
  return job.params?.streams ? message.replace(/ \(\d+\/\d+\)$/, "") : message;
}

const joined = (parts: string[]) => parts.filter(Boolean).join(" · ");

function jobFacts(t: TFunction, job: JobState, subtasks: SubtaskAction[], missing: boolean): string {
  if (isQueued(job)) return t("jobs.pending");
  if (job.status === "running") {
    const { speed } = job.extra;
    const done = subtasks.filter((item) => item.status === "done").length;
    return joined([
      subtasks.length > 0 ? t("jobs.summary.itemsOf", { done, total: subtasks.length }) : stageText(t, job),
      typeof speed === "number" && speed > 0 ? `${formatBytes(speed)}/s` : "",
    ]);
  }
  if (job.status === "cancelled") return t("common.jobStatus.cancelled");
  return missing ? t("jobs.outputMissing") : joined(jobSummary(t, job.kind, job.result));
}

/** `saved` is the history entry of a job from an earlier run, which knows whether its files still exist. */
export function jobView(t: TFunction, language: string, job: JobState, saved?: HistoryEntry): JobView {
  const tool = toolForJob(job.kind);
  const running = job.status === "running";
  const done = job.status === "done";
  const missing = done && !!saved && saved.outputs.length > 0 && !saved.available;
  const result = done && !missing ? job.result : null;
  const subtasks = extractSubtasks(job);
  const sendPaths = transferTargets(result);
  const left = running ? jobTimeLeft(job, Date.now() / 1000) : null;

  return {
    phase: isQueued(job) ? "queued" : job.status,
    name: jobName(t, job),
    tool,
    toolName: jobToolName(t, job.kind),
    Icon: tool?.icon,
    thumb: job.meta?.thumb,
    picturePath: sendPaths.find(hasPicture),
    percent: running && job.percent != null ? Math.round(job.percent) : null,
    timeLeft: left != null ? t("common.eta", { time: formatDuration(left) }) : "",
    time: !running && job.finishedAt != null ? formatTime(job.finishedAt, language) : "",
    facts: jobFacts(t, job, subtasks, missing),
    error: job.status === "error" ? jobMessage(t, job) : "",
    subtasks,
    openPath: openTarget(result),
    revealPath: revealTarget(result),
    sendPaths,
    links: jobLinks(job, subtasks),
  };
}
