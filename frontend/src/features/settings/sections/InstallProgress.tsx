import { Dismiss16Regular } from "@fluentui/react-icons";
import { useTranslation } from "react-i18next";
import { UiButton, UiProgress } from "../../../design/controls";
import { jobMessage } from "../../../lib/jobMessage";
import type { JobState } from "../../../stores/jobs";
import { useSettingsStyles } from "./styles";

export function InstallProgress({ job, onCancel }: { job: JobState; onCancel: () => void }) {
  const { t } = useTranslation();
  const styles = useSettingsStyles();
  const status = jobMessage(t, job) || t("settings.deps.installing");
  return (
    <div className={styles.depProgress}>
      <div className={styles.depProgressHeader}>
        <span className={styles.progressStatus}>{status}</span>
        <UiButton size="sm" variant="subtle" iconOnly title={t("common.cancel")} aria-label={t("common.cancel")} onClick={onCancel}>
          <Dismiss16Regular />
        </UiButton>
      </div>
      <UiProgress percent={job.percent ?? null} label={status} />
    </div>
  );
}
