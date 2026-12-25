import { MenuDivider, MenuItem } from "@fluentui/react-components";
import {
  ArrowClockwise16Regular,
  ArrowRepeatAll16Regular,
  ArrowRight16Regular,
  Copy16Regular,
  Delete16Regular,
  Edit16Regular,
  Link16Regular,
} from "@fluentui/react-icons";
import { useTranslation } from "react-i18next";
import { openWithSettings, replayTool } from "../../app/replay";
import { api } from "../../lib/bridge";
import { errorMessage } from "../../lib/errors";
import { navigate } from "../../lib/router";
import type { HistoryEntry } from "../../lib/types";
import { retryFailedLinks, useJobs } from "../../stores/jobs";
import { useTransferStore } from "../../stores/transfer";
import { useNotify } from "../notify";
import { MoreMenu } from "./MoreMenu";
import type { JobView } from "./view";

interface JobMenuProps {
  jobId: string;
  view: JobView;
  /** The saved entry of the job, whose call may run again. */
  entry?: Pick<HistoryEntry, "replay">;
  /** The row already offers "Retry", which runs the job again too. */
  retryShown: boolean;
  /** Failed links of a finished queue that can be downloaded again. */
  failedLinks: number;
  onNavigate?: () => void;
}

/** What else can be done with a finished job, each item only when it applies. */
export function JobMenu({ jobId, view, entry, retryShown, failedLinks, onNavigate }: JobMenuProps) {
  const { t } = useTranslation();
  const notify = useNotify();
  const { tool, Icon, sendPaths, links, error } = view;
  const replay = entry?.replay;
  const path = view.openPath ?? view.revealPath;

  const copy = (text: string) =>
    navigator.clipboard
      ?.writeText(text)
      .then(() => notify.success(t("jobs.copied")))
      .catch(() => undefined);

  const rerunFailed = (err: unknown) => notify.error(t("jobs.rerunFailed"), { body: errorMessage(t, err) });
  const started = (run: Promise<unknown>) =>
    run.then(() => notify.success(t("jobs.rerunStarted"))).catch(rerunFailed);

  return (
    <MoreMenu>
      {sendPaths.length > 0 && (
        <MenuItem
          icon={<ArrowRight16Regular />}
          onClick={() => {
            useTransferStore.getState().openModal(sendPaths, tool?.id);
            onNavigate?.();
          }}
        >
          {t("transfer.sendTo")}
        </MenuItem>
      )}
      {path && (
        <MenuItem icon={<Copy16Regular />} onClick={() => copy(path)}>
          {t("jobs.copyPath")}
        </MenuItem>
      )}
      {links.length > 0 && (
        <MenuItem icon={<Link16Regular />} onClick={() => copy(links.join("\n"))}>
          {links.length === 1 ? t("jobs.copyLink") : t("jobs.copyLinks")}
        </MenuItem>
      )}
      {error && (
        <MenuItem icon={<Copy16Regular />} onClick={() => copy(error)}>
          {t("jobs.copyError")}
        </MenuItem>
      )}
      {tool && (
        <MenuItem
          icon={Icon && <Icon />}
          onClick={() => {
            navigate(tool.id);
            onNavigate?.();
          }}
        >
          {t("jobs.openTool")}
        </MenuItem>
      )}
      {replay && replayTool(replay) && (
        <MenuItem
          icon={<Edit16Regular />}
          onClick={() =>
            openWithSettings(replay)
              .then(() => onNavigate?.())
              .catch(rerunFailed)
          }
        >
          {t("jobs.openWithSettings")}
        </MenuItem>
      )}
      {failedLinks > 0 && (
        <MenuItem icon={<ArrowClockwise16Regular />} onClick={() => started(retryFailedLinks(jobId))}>
          {t("download.retryFailed", { count: failedLinks })}
        </MenuItem>
      )}
      {replay && !retryShown && (
        <MenuItem icon={<ArrowRepeatAll16Regular />} onClick={() => started(api.jobs.rerun(jobId))}>
          {t("jobs.rerun")}
        </MenuItem>
      )}
      <MenuDivider />
      <MenuItem
        icon={<Delete16Regular />}
        onClick={() =>
          useJobs
            .getState()
            .removeJob(jobId)
            .catch((err) => notify.error(errorMessage(t, err)))
        }
      >
        {t("jobs.remove")}
      </MenuItem>
    </MoreMenu>
  );
}
