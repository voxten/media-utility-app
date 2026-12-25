// Prompt to download an optional AI model or dependency, with in-place install progress.

import { useTranslation } from "react-i18next";
import { UiButton, UiProgress } from "../design/controls";
import { jobMessage } from "../lib/jobMessage";
import { useInstallJob } from "../lib/useInstallJob";
import { Notice } from "./Notice";
import { useNotify } from "./notify";

interface ModelBannerProps {
  /** Dependency id passed to `system.install_dependency`. */
  depId: string;
  title: string;
  description: string;
  installLabel: string;
  readyMessage: string;
  onInstalled: () => void;
}

/** Offer to download what a chosen setting needs, as one line inside the settings. */
export function ModelInstall({
  depId,
  label,
  installLabel,
  readyMessage,
  onInstalled,
}: Omit<ModelBannerProps, "title" | "description"> & { label?: string }) {
  const { t } = useTranslation();
  const { job, install, cancel } = useInstall(depId, readyMessage, onInstalled);
  if (job) {
    return (
      <div className="ui-install">
        <span className="ui-truncate">
          {jobMessage(t, job) || t("settings.deps.installing")}
          {job.percent != null && ` ${Math.round(job.percent)}%`}
        </span>
        <UiButton size="sm" variant="subtle" onClick={cancel}>
          {t("common.cancel")}
        </UiButton>
      </div>
    );
  }
  return (
    <div className="ui-install">
      <span>{label ?? t("common.needsDownload")}</span>
      <UiButton size="sm" variant="primary" onClick={install}>
        {installLabel}
      </UiButton>
    </div>
  );
}

function useInstall(depId: string, readyMessage: string, onInstalled: () => void) {
  const { t } = useTranslation();
  const notify = useNotify();
  return useInstallJob(depId, {
    onInstalled: () => {
      notify.success(readyMessage);
      onInstalled();
    },
    onFailed: (message) => notify.error(t("settings.deps.failed"), { body: message }),
  });
}

export function ModelBanner({ depId, title, description, installLabel, readyMessage, onInstalled }: ModelBannerProps) {
  const { t } = useTranslation();
  const { job, install, cancel } = useInstall(depId, readyMessage, onInstalled);
  const status = job && (jobMessage(t, job) || t("settings.deps.installing"));

  return (
    <Notice
      title={title}
      action={
        job ? (
          <UiButton size="sm" onClick={cancel}>
            {t("common.cancel")}
          </UiButton>
        ) : (
          <UiButton size="sm" variant="primary" onClick={install}>
            {installLabel}
          </UiButton>
        )
      }
    >
      {status ?? description}
      {job && <UiProgress percent={job.percent ?? null} label={status ?? undefined} />}
    </Notice>
  );
}
